"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  AppointmentSummary,
  AuthResponse,
  ClinicalMediaObjectSummary,
  CountryPack,
  DispatchRequestSummary,
  LabOrderSummary,
  PatientInsurancePolicy,
  PatientMedicalProfile,
  PharmacyOrderSummary,
  PrescriptionSummary,
  VisitNoteSummary,
} from "@medisync/contracts";
import {
  fetchAppointments,
  transitionAppointmentStatus,
} from "@/features/booking";
import {
  fetchClinicalMedia,
  fetchLabOrders,
  fetchMyPatientProfile,
  fetchPrescriptions,
  fetchVisitNotes,
  listMyPatientInsurances,
} from "@/features/clinical-workspace";
import { listDispatchRequests } from "@/features/maps-dispatch";
import { listPharmacyOrders } from "@/features/pharmacy-commerce";
import { checkBackendOnline } from "@/shared/api/directory-client";
import { ConsumerWorkspaceGuard } from "@/shared/auth/ConsumerWorkspaceGuard";
import {
  canReadAppointments,
  canReadClinicalEhr,
  canReadDispatchFeed,
  canReadLabOrders,
  canReadPharmacyOrders,
  canReadPrescriptions,
  canReadVisitNotes,
  isConsumerUserOrGuest,
  syncPendingSessionStatus,
} from "@/shared/auth/role-capabilities";
import {
  SESSION_CHANGE_EVENT,
  clearStoredSession,
  readStoredSession,
  revokeClientSession,
} from "@/shared/auth/session-storage";
import {
  ACTIVE_COUNTRY_CODE,
  resolveActivePack,
  resolveEffectiveCountryCode,
} from "@/shared/config/deployment";
import { useLocale } from "@/shared/i18n/locale-store";
import { useBookmarkedProviders } from "@/shared/patient/patient-local-store";
import {
  VerificationGateNotice,
  isPendingStaffVerification,
} from "@/shared/ui/VerificationGateNotice";
import { UiLinkButton, useToastSetter } from "@/shared/ui/primitives";
import {
  CalendarClock,
  FileText,
  HeartPulse,
  LayoutGrid,
  Lock,
  RefreshCw,
} from "lucide-react";
import { getCareDashboardCopy } from "../care-dashboard-copy";
import { getPatientUiCopy } from "../patient-copy";
import { PatientCareTimeline } from "./PatientCareTimeline";
import { PatientHealthFolderSection } from "./PatientHealthFolderSection";
import { PatientOverviewTab, type MyCareTab } from "./PatientOverviewTab";
import { PatientSafetySection } from "./PatientSafetySection";

interface PatientHubWorkspaceProps {
  packs: readonly CountryPack[];
  apiBaseUrl: string;
}

/**
 * Swiss-Medical Ceramic Personal Health Command Center ("My Care"):
 * live upcoming visits, pharmacy orders, QR prescriptions, lab reports,
 * emergency medical ID, insurance coverage & saved care team.
 */
export function PatientHubWorkspace({
  packs,
  apiBaseUrl,
}: PatientHubWorkspaceProps) {
  const { locale, t, isRtl } = useLocale();
  const legacyCopy = useMemo(() => getPatientUiCopy(locale), [locale]);
  const copy = useMemo(() => getCareDashboardCopy(locale), [locale]);

  const defaultCountry = resolveActivePack(packs)?.code ?? ACTIVE_COUNTRY_CODE;
  const [selectedCountry, setSelectedCountry] = useState<string>(defaultCountry);
  const [activeTab, setActiveTab] = useState<MyCareTab>("overview");
  const [session, setSession] = useState<AuthResponse | null>(null);
  const [sessionHydrated, setSessionHydrated] = useState(false);
  const [apiOnline, setApiOnline] = useState(false);
  const [loading, setLoading] = useState(false);
  const [cancellingAppointmentId, setCancellingAppointmentId] = useState<
    string | null
  >(null);
  const actionLockRef = useRef(false);
  const setBanner = useToastSetter();

  const [appointments, setAppointments] = useState<AppointmentSummary[]>([]);
  const [pharmacyOrders, setPharmacyOrders] = useState<PharmacyOrderSummary[]>(
    [],
  );
  const [dispatches, setDispatches] = useState<DispatchRequestSummary[]>([]);
  const [visitNotes, setVisitNotes] = useState<VisitNoteSummary[]>([]);
  const [prescriptions, setPrescriptions] = useState<PrescriptionSummary[]>([]);
  const [labOrders, setLabOrders] = useState<LabOrderSummary[]>([]);
  const [mediaFiles, setMediaFiles] = useState<ClinicalMediaObjectSummary[]>(
    [],
  );
  const [medicalProfile, setMedicalProfile] =
    useState<PatientMedicalProfile | null>(null);
  const [insurancePolicies, setInsurancePolicies] = useState<
    PatientInsurancePolicy[]
  >([]);

  const bookmarks = useBookmarkedProviders(selectedCountry);

  const activePack = useMemo(
    () => packs.find((pack) => pack.code === selectedCountry) ?? packs[0] ?? null,
    [packs, selectedCountry],
  );
  const hotline = activePack?.emergencyHotlines.ambulance ?? "141";

  const isStaffVisitor = Boolean(
    session?.user && !isConsumerUserOrGuest(session.user),
  );

  const loadPersonalCareData = useCallback(
    async (
      activeSession: AuthResponse | null,
      countryCode: string,
      online: boolean,
    ) => {
      if (
        !online ||
        !activeSession?.token ||
        !isConsumerUserOrGuest(activeSession.user)
      ) {
        setAppointments([]);
        setPharmacyOrders([]);
        setDispatches([]);
        setVisitNotes([]);
        setPrescriptions([]);
        setLabOrders([]);
        setMediaFiles([]);
        setMedicalProfile(null);
        setInsurancePolicies([]);
        setLoading(false);
        return;
      }

      const token = activeSession.token;
      const user = activeSession.user;
      setLoading(true);
      try {
        const [
          apptRes,
          ordRes,
          dispRes,
          notesRes,
          rxRes,
          labsRes,
          mediaRes,
          profileRes,
          insRes,
        ] = await Promise.all([
          canReadAppointments(user)
            ? fetchAppointments(apiBaseUrl, token, countryCode)
            : Promise.resolve(null),
          canReadPharmacyOrders(user)
            ? listPharmacyOrders(apiBaseUrl, token, countryCode)
            : Promise.resolve(null),
          canReadDispatchFeed(user)
            ? listDispatchRequests(apiBaseUrl, token, countryCode)
            : Promise.resolve(null),
          canReadVisitNotes(user)
            ? fetchVisitNotes(apiBaseUrl, token, countryCode)
            : Promise.resolve(null),
          canReadPrescriptions(user)
            ? fetchPrescriptions(apiBaseUrl, token, countryCode)
            : Promise.resolve(null),
          canReadLabOrders(user)
            ? fetchLabOrders(apiBaseUrl, token, countryCode)
            : Promise.resolve(null),
          canReadClinicalEhr(user)
            ? fetchClinicalMedia(apiBaseUrl, token, countryCode)
            : Promise.resolve(null),
          canReadClinicalEhr(user)
            ? fetchMyPatientProfile(apiBaseUrl, token)
            : Promise.resolve(null),
          canReadClinicalEhr(user)
            ? listMyPatientInsurances(apiBaseUrl, token)
            : Promise.resolve(null),
        ]);

        const unauthorized = [
          apptRes,
          ordRes,
          dispRes,
          notesRes,
          rxRes,
          labsRes,
          mediaRes,
          profileRes,
          insRes,
        ].some((res) => res !== null && !res.ok && res.status === 401);

        if (unauthorized) {
          clearStoredSession();
          setSession(null);
          setAppointments([]);
          setPharmacyOrders([]);
          setDispatches([]);
          setVisitNotes([]);
          setPrescriptions([]);
          setLabOrders([]);
          setMediaFiles([]);
          setMedicalProfile(null);
          setInsurancePolicies([]);
          return;
        }

        setAppointments(apptRes && apptRes.ok ? apptRes.data.appointments : []);
        setPharmacyOrders(ordRes && ordRes.ok ? ordRes.data.orders : []);
        setDispatches(dispRes && dispRes.ok ? dispRes.data.dispatches : []);
        setVisitNotes(notesRes && notesRes.ok ? notesRes.data.visitNotes : []);
        setPrescriptions(rxRes && rxRes.ok ? rxRes.data.prescriptions : []);
        setLabOrders(labsRes && labsRes.ok ? labsRes.data.labOrders : []);
        setMediaFiles(
          mediaRes && mediaRes.ok ? mediaRes.data.mediaObjects : [],
        );
        setMedicalProfile(
          profileRes && profileRes.ok ? profileRes.data.profile : null,
        );
        setInsurancePolicies(insRes && insRes.ok ? insRes.data.policies : []);
      } finally {
        setLoading(false);
      }
    },
    [apiBaseUrl],
  );

  useEffect(() => {
    const stored = readStoredSession();
    const initialCountry = stored
      ? resolveEffectiveCountryCode(stored.user.countryCode)
      : defaultCountry;
    if (stored) {
      setSession(stored);
      setSelectedCountry(initialCountry);
    }
    setSessionHydrated(true);

    if (typeof window !== "undefined") {
      const qsTab = new URLSearchParams(window.location.search).get("tab");
      if (
        qsTab === "overview" ||
        qsTab === "activity" ||
        qsTab === "records" ||
        qsTab === "safety"
      ) {
        setActiveTab(qsTab);
      }
    }

    let cancelled = false;
    void checkBackendOnline().then(async (online) => {
      if (cancelled) return;
      setApiOnline(online);
      let activeSession = stored;
      if (online && activeSession && isPendingStaffVerification(activeSession.user)) {
        const syncRes = await syncPendingSessionStatus(apiBaseUrl, activeSession);
        if (cancelled) return;
        if (syncRes.status === "expired") {
          activeSession = null;
          setSession(null);
        } else if (syncRes.status === "updated" && syncRes.session) {
          activeSession = syncRes.session;
          setSession(syncRes.session);
        }
      }
      if (!cancelled) {
        await loadPersonalCareData(activeSession, initialCountry, online);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [apiBaseUrl, defaultCountry, loadPersonalCareData]);

  useEffect(() => {
    const syncStoredSession = () => {
      const latest = readStoredSession();
      setSession((prev) => {
        if (!latest) {
          setAppointments([]);
          setPharmacyOrders([]);
          setDispatches([]);
          setVisitNotes([]);
          setPrescriptions([]);
          setLabOrders([]);
          setMediaFiles([]);
          setMedicalProfile(null);
          setInsurancePolicies([]);
          return null;
        }
        if (prev?.token === latest.token && prev?.user.id === latest.user.id) {
          return prev;
        }
        const nextCountry = resolveEffectiveCountryCode(latest.user.countryCode);
        setSelectedCountry(nextCountry);
        void loadPersonalCareData(latest, nextCountry, apiOnline);
        return latest;
      });
    };
    window.addEventListener(SESSION_CHANGE_EVENT, syncStoredSession);
    window.addEventListener("storage", syncStoredSession);
    return () => {
      window.removeEventListener(SESSION_CHANGE_EVENT, syncStoredSession);
      window.removeEventListener("storage", syncStoredSession);
    };
  }, [apiOnline, loadPersonalCareData]);

  async function handleCancelAppointment(appointmentId: string) {
    if (!session?.token || actionLockRef.current) return;
    actionLockRef.current = true;
    setCancellingAppointmentId(appointmentId);
    try {
      const res = await transitionAppointmentStatus(
        apiBaseUrl,
        session.token,
        appointmentId,
        { status: "CANCELLED" },
      );
      if (!res.ok) {
        setBanner({
          tone: "error",
          text: `${copy.visitCancelErrorPrefix} ${res.error}`,
        });
        return;
      }
      setBanner({
        tone: "success",
        text: copy.visitCancelledToast,
      });
      await loadPersonalCareData(session, selectedCountry, apiOnline);
    } finally {
      setCancellingAppointmentId(null);
      actionLockRef.current = false;
    }
  }

  function handleSignOut() {
    revokeClientSession(apiBaseUrl);
    setSession(null);
    setAppointments([]);
    setPharmacyOrders([]);
    setDispatches([]);
    setVisitNotes([]);
    setPrescriptions([]);
    setLabOrders([]);
    setMediaFiles([]);
    setMedicalProfile(null);
    setInsurancePolicies([]);
    setBanner({
      tone: "info",
      text: legacyCopy.signedOutNotice,
    });
  }

  const activeAppointments = useMemo(() => {
    const nowMs = Date.now();
    return appointments
      .filter((a) => {
        if (a.status === "CHECKED_IN") return true;
        if (a.status !== "CONFIRMED") return false;
        const endMs = new Date(a.slotEndIso).getTime();
        return Number.isNaN(endMs) || endMs >= nowMs;
      })
      .sort(
        (a, b) =>
          new Date(a.slotStartIso).getTime() -
          new Date(b.slotStartIso).getTime(),
      );
  }, [appointments]);

  const activeDispatches = useMemo(
    () =>
      dispatches.filter(
        (d) => d.status !== "COMPLETED" && d.status !== "CANCELLED",
      ),
    [dispatches],
  );

  const activityBadgeCount =
    appointments.length + pharmacyOrders.length + dispatches.length;
  const recordsBadgeCount =
    prescriptions.length +
    labOrders.length +
    visitNotes.length +
    mediaFiles.length;

  return (
    <div dir={isRtl ? "rtl" : "ltr"} className="space-y-4">
      {/* Quiet Editorial Header with Integrated Tab Bar & Refresh */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/75 pb-3.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            aria-hidden="true"
            className={`h-2 w-2 shrink-0 rounded-full ${
              session?.user && isPendingStaffVerification(session.user)
                ? "bg-amber-500"
                : "bg-emerald-500"
            }`}
          />
          <h1 className="font-editorial truncate text-lg font-bold tracking-[-0.02em] text-[#0B192C] sm:text-xl">
            {t("patient.heading")}
          </h1>
          {session?.user && !isStaffVisitor ? (
            <span className="hidden rounded-full bg-white px-2.5 py-0.5 text-xs font-medium text-slate-500 ring-1 ring-slate-900/[0.06] md:inline-flex">
              <bdi dir="auto">{session.user.fullName}</bdi>
            </span>
          ) : null}
        </div>

        {!isStaffVisitor ? (
          <div className="flex max-w-full flex-wrap items-center gap-2">
            <div
              role="tablist"
              aria-label={copy.viewsAria}
              className="atlas-no-scrollbar inline-flex h-9 max-w-full items-center gap-0.5 overflow-x-auto rounded-full bg-slate-100/90 p-1 ring-1 ring-slate-900/[0.05]"
            >
              {(
                [
                  {
                    id: "overview" as const,
                    label: copy.tabOverview,
                    icon: LayoutGrid,
                    count: 0,
                  },
                  {
                    id: "activity" as const,
                    label: copy.tabActivity,
                    icon: CalendarClock,
                    count: activityBadgeCount,
                  },
                  {
                    id: "records" as const,
                    label: copy.tabRecords,
                    icon: FileText,
                    count: recordsBadgeCount,
                  },
                  {
                    id: "safety" as const,
                    label: copy.tabSafety,
                    icon: HeartPulse,
                    count: 0,
                  },
                ] as const
              ).map((tab) => {
                const active = activeTab === tab.id;
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    id={`my-care-tab-${tab.id}`}
                    aria-selected={active}
                    aria-controls="my-care-tabpanel"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex h-7 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs font-semibold transition ${
                      active
                        ? "bg-[#0B192C] text-white shadow-2xs"
                        : "text-slate-600 hover:text-[#0B192C]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{tab.label}</span>
                    {tab.count > 0 ? (
                      <span
                        className={`font-mono-tabular text-[10px] ${
                          active ? "text-white/75" : "text-slate-400"
                        }`}
                      >
                        ({tab.count})
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            {session ? (
              <button
                type="button"
                disabled={loading}
                onClick={() =>
                  void loadPersonalCareData(session, selectedCountry, apiOnline)
                }
                aria-label={copy.refreshAria}
                title={copy.refreshLabel}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200/85 bg-white text-slate-600 shadow-2xs transition hover:border-slate-300 hover:text-[#0B192C] disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
              </button>
            ) : null}
          </div>
        ) : null}
      </header>

      <ConsumerWorkspaceGuard
        user={session?.user ?? null}
        hydrated={sessionHydrated}
        surfaceTitle={t("patient.heading")}
        onSignOut={handleSignOut}
      >
        <VerificationGateNotice user={session?.user} compact />

        <div
          id="my-care-tabpanel"
          role="tabpanel"
          aria-labelledby={`my-care-tab-${activeTab}`}
        >
        {activeTab === "overview" ? (
          <PatientOverviewTab
            copy={copy}
            locale={locale}
            session={session}
            hotline={hotline}
            activeAppointments={activeAppointments}
            activeDispatches={activeDispatches}
            pharmacyOrders={pharmacyOrders}
            prescriptions={prescriptions}
            labOrders={labOrders}
            medicalProfile={medicalProfile}
            insurancePolicies={insurancePolicies}
            bookmarks={bookmarks}
            cancellingAppointmentId={cancellingAppointmentId}
            onCancelAppointment={(id) => void handleCancelAppointment(id)}
            onSelectTab={setActiveTab}
          />
        ) : null}

        {activeTab === "activity" ? (
          <PatientCareTimeline
            copy={copy}
            locale={locale}
            appointments={appointments}
            pharmacyOrders={pharmacyOrders}
            dispatches={dispatches}
            cancellingAppointmentId={cancellingAppointmentId}
            onCancelAppointment={(id) => void handleCancelAppointment(id)}
          />
        ) : null}

        {activeTab === "records" ? (
          <PatientHealthFolderSection
            copy={legacyCopy}
            locale={locale}
            session={session}
            apiOnline={apiOnline}
            loading={loading}
            prescriptions={prescriptions}
            mediaFiles={mediaFiles}
            visitNotes={visitNotes}
            labOrders={labOrders}
          />
        ) : null}

        {activeTab === "safety" ? (
          session && apiOnline && canReadClinicalEhr(session.user) ? (
            <PatientSafetySection
              key={medicalProfile?.updatedAtIso ?? session.user.id}
              copy={legacyCopy}
              locale={locale}
              apiBaseUrl={apiBaseUrl}
              token={session.token}
              medicalProfile={medicalProfile}
              insurancePolicies={insurancePolicies}
              onProfileUpdated={setMedicalProfile}
              onPolicyAdded={(policy) =>
                setInsurancePolicies((prev) => [policy, ...prev])
              }
            />
          ) : (
            <section className="space-y-4 rounded-2xl bg-white p-6 text-center shadow-[0_2px_16px_-8px_rgba(11,25,44,0.06)] ring-1 ring-slate-900/[0.06]">
              <span className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#0B192C] text-white">
                <Lock className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="space-y-1">
                <h2 className="text-base font-bold text-[#0B192C]">
                  {copy.safetySignInTitle}
                </h2>
                <p className="mx-auto max-w-md text-xs leading-relaxed text-slate-500">
                  {copy.safetySignInBody}
                </p>
              </div>
              <UiLinkButton href="/portal" size="sm" pill>
                {copy.guestUnlockCta}
              </UiLinkButton>
            </section>
          )
        ) : null}
        </div>
      </ConsumerWorkspaceGuard>
    </div>
  );
}
