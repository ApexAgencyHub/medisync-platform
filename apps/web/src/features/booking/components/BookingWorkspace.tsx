"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type {
  AppointmentStatus,
  AppointmentSummary,
  AuthResponse,
  AuthenticatedUser,
  AvailableSlot,
  CountryPack,
  DirectoryDoctorSummary,
  DirectoryFacilitySummary,
  DoctorProfileSummary,
  DoctorScheduleSummary,
  VisitMode,
} from "@medisync/contracts";
import {
  checkBackendOnline,
  fetchDirectoryDoctors,
  fetchDirectoryFacilities,
} from "@/shared/api/directory-client";
import { ensureGuestPatientSession } from "@/shared/auth/guest-session";
import {
  SESSION_CHANGE_EVENT,
  clearStoredSession,
  readStoredSession,
  revokeClientSession,
} from "@/shared/auth/session-storage";
import {
  canCreateAppointment,
  canReadAppointments,
  isConsumerUserOrGuest,
  syncPendingSessionStatus,
} from "@/shared/auth/role-capabilities";
import { ConsumerWorkspaceGuard } from "@/shared/auth/ConsumerWorkspaceGuard";
import { formatVisitMode } from "@/shared/i18n/human-labels";
import { useLocale } from "@/shared/i18n/locale-store";
import {
  buildSpecialtyFilterOptions,
  resolveCanonicalSpecialtyValue,
} from "@/shared/i18n/specialties";
import { BOOKING_COPY, getLocalizedAppointmentStatusLabel } from "../booking-i18n";
import {
  isPendingStaffVerification,
  VerificationGateNotice,
} from "@/shared/ui/VerificationGateNotice";
import {
  ACTIVE_COUNTRY_CODE,
  resolveActivePack,
  resolveEffectiveCountryCode,
} from "@/shared/config/deployment";
import { UiButton, useToastSetter } from "@/shared/ui/primitives";
import { CalendarClock, RefreshCw } from "lucide-react";
import {
  createAppointment,
  fetchAppointments,
  fetchAvailableSlots,
  fetchDoctorProfiles,
  fetchSchedules,
  rescheduleAppointment,
  transitionAppointmentStatus,
} from "../api-client";
import {
  buildActiveFilterChips,
  buildBookingSearchSuggestions,
  buildGroupedProviders,
  sortGroupedProviders,
  type BookingSearchSuggestion,
  type BookingSortBy,
} from "./booking-filters";
import {
  buildRollingClinicDates,
  findNextScheduledIsoDate,
  getInitialBookingIsoDate,
  getTodayIsoDate,
  getUtcDayOfWeek,
  getWeekdayLabel,
  shiftIsoDate,
  type BookingTab,
  type ProviderCategoryFilter,
} from "./booking-utils";
import { AppointmentsListPanel } from "./AppointmentsListPanel";
import { BookingToolbar } from "./BookingToolbar";
import {
  BookingScheduleModal,
  type SelectedPractitionerInfo,
} from "./BookingScheduleModal";
import { PractitionerSlotCard } from "./PractitionerSlotCard";

interface BookingWorkspaceProps {
  packs: readonly CountryPack[];
  apiBaseUrl: string;
}

/** Swiss-Medical Ceramic practitioner & nurse appointment scheduler with live search, 7-day calendar rail & direct slot booking. */
export function BookingWorkspace({
  packs,
  apiBaseUrl,
}: BookingWorkspaceProps) {
  const { locale, t, isRtl } = useLocale();
  const copy = BOOKING_COPY[locale];
  const defaultCode = resolveActivePack(packs)?.code ?? ACTIVE_COUNTRY_CODE;

  const [selectedCountry, setSelectedCountry] = useState<string>(defaultCode);
  const [selectedDate, setSelectedDate] = useState<string>(
    getInitialBookingIsoDate,
  );
  const [dateWindowStart, setDateWindowStart] = useState<string>(
    getTodayIsoDate,
  );
  const [providerFilter, setProviderFilter] =
    useState<ProviderCategoryFilter>("ALL");
  const [specialtyFilter, setSpecialtyFilter] = useState<string>("ALL");
  const [doctorIdFilter, setDoctorIdFilter] = useState<string>("");
  const [facilityFilterId, setFacilityFilterId] = useState<string>("");
  const [cityFilter, setCityFilter] = useState<string>("");
  const [insuranceFilter, setInsuranceFilter] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [visitModeFilter, setVisitModeFilter] = useState<VisitMode | "ALL">(
    "ALL",
  );
  const [availableOnly, setAvailableOnly] = useState(false);
  const [includeBooked, setIncludeBooked] = useState(true);
  const [sortBy, setSortBy] = useState<BookingSortBy>("SOONEST");
  const [activeTab, setActiveTab] = useState<BookingTab>("PRACTITIONERS");

  const [filtersOpen, setFiltersOpen] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement | null>(null);

  const [slots, setSlots] = useState<AvailableSlot[]>([]);
  const [directoryDoctors, setDirectoryDoctors] = useState<
    DirectoryDoctorSummary[]
  >([]);
  const [directoryFacilities, setDirectoryFacilities] = useState<
    DirectoryFacilitySummary[]
  >([]);
  const [doctorProfiles, setDoctorProfiles] = useState<DoctorProfileSummary[]>(
    [],
  );
  const [schedules, setSchedules] = useState<DoctorScheduleSummary[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(true);
  const [backendChecked, setBackendChecked] = useState(false);
  const [selectedPractitioner, setSelectedPractitioner] =
    useState<SelectedPractitionerInfo | null>(null);
  const [reschedulingAppointment, setReschedulingAppointment] =
    useState<AppointmentSummary | null>(null);
  const [appointments, setAppointments] = useState<AppointmentSummary[]>([]);
  const [apiOnline, setApiOnline] = useState(false);

  const [session, setSession] = useState<AuthResponse | null>(null);
  const [sessionHydrated, setSessionHydrated] = useState(false);
  const [busy, setBusy] = useState(false);
  const actionLockRef = useRef(false);
  const slotsFetchSeqRef = useRef(0);
  const pendingRescheduleIdRef = useRef<string | null>(null);
  const setBanner = useToastSetter();

  const activePack =
    packs.find((pack) => pack.code === selectedCountry) ?? packs[0];
  const currencyCode = activePack?.currencyCode ?? selectedCountry;
  const todayIso = getTodayIsoDate();
  const rollingDates = useMemo(
    () => buildRollingClinicDates(7, locale, dateWindowStart),
    [locale, dateWindowStart],
  );
  const localeRef = useRef(locale);
  localeRef.current = locale;

  useEffect(() => {
    function handlePointerDownOutside(event: PointerEvent) {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      if (
        target.closest('[data-ui-select-menu="true"]') ||
        target.closest('[aria-modal="true"]')
      ) {
        return;
      }
      if (!searchContainerRef.current?.contains(target)) {
        setFiltersOpen(false);
        setSearchOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setFiltersOpen(false);
        setSearchOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDownOutside, true);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener(
        "pointerdown",
        handlePointerDownOutside,
        true,
      );
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    const stored = readStoredSession();
    if (stored) {
      setSession(stored);
      setSelectedCountry(resolveEffectiveCountryCode(stored.user.countryCode));
    }
    setSessionHydrated(true);

    if (typeof window !== "undefined") {
      const qs = new URLSearchParams(window.location.search);
      const qCountry = qs.get("country");
      const qFacility = qs.get("facilityId");
      const qDoctor = qs.get("doctorId");
      const qProvider = qs.get("provider");
      const qMode = qs.get("mode");
      const qSpecialty = qs.get("specialty");
      const qCity = qs.get("city");
      const qReschedule = qs.get("reschedule");
      if (qReschedule) {
        pendingRescheduleIdRef.current = qReschedule;
        setActiveTab("APPOINTMENTS");
      }
      if (qCountry && packs.some((p) => p.code === qCountry.toUpperCase())) {
        setSelectedCountry(qCountry.toUpperCase());
      }
      if (qFacility) setFacilityFilterId(qFacility);
      if (qDoctor) setDoctorIdFilter(qDoctor);
      if (qCity) setCityFilter(qCity);
      if (qProvider === "nurse") setProviderFilter("NURSES");
      if (qProvider === "doctor") setProviderFilter("DOCTORS");
      if (
        qMode === "IN_PERSON" ||
        qMode === "TELEHEALTH" ||
        qMode === "HOME_VISIT"
      ) {
        setVisitModeFilter(qMode);
      }
      if (qSpecialty) {
        const canonical = resolveCanonicalSpecialtyValue(qSpecialty);
        if (canonical === "Nursing") {
          setProviderFilter("NURSES");
        } else if (canonical) {
          setProviderFilter("DOCTORS");
          setSpecialtyFilter(canonical);
        } else {
          setSearchQuery(qSpecialty);
        }
      }
    }

    let cancelled = false;
    checkBackendOnline().then((online) => {
      if (cancelled) return;
      setApiOnline(online);
      setBackendChecked(true);
      if (!online) setLoadingSlots(false);
      if (online && stored && isPendingStaffVerification(stored.user)) {
        void syncPendingSessionStatus(apiBaseUrl, stored).then((syncRes) => {
          if (cancelled) return;
          if (syncRes.status === "expired") {
            setSession(null);
            setAppointments([]);
          } else if (syncRes.status === "updated" && syncRes.session) {
            setSession(syncRes.session);
          }
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [apiBaseUrl, packs]);

  useEffect(() => {
    const syncStoredSession = () => {
      const latest = readStoredSession();
      setSession((prev) => {
        if (!latest) {
          setAppointments([]);
          setReschedulingAppointment(null);
          setSelectedPractitioner(null);
          return null;
        }
        if (prev?.token === latest.token && prev?.user.id === latest.user.id) {
          return prev;
        }
        setSelectedCountry(resolveEffectiveCountryCode(latest.user.countryCode));
        return latest;
      });
    };
    window.addEventListener(SESSION_CHANGE_EVENT, syncStoredSession);
    window.addEventListener("storage", syncStoredSession);
    return () => {
      window.removeEventListener(SESSION_CHANGE_EVENT, syncStoredSession);
      window.removeEventListener("storage", syncStoredSession);
    };
  }, []);

  const isStaffVisitor = Boolean(
    session?.user && !isConsumerUserOrGuest(session.user),
  );
  const sessionToken = session?.token ?? null;
  const sessionUserRole = session?.user.role ?? null;
  const sessionUserId = session?.user.id ?? null;

  useEffect(() => {
    if (!apiOnline || !sessionHydrated) return;
    if (isStaffVisitor) {
      setDirectoryDoctors([]);
      setDirectoryFacilities([]);
      setSchedules([]);
      setDoctorProfiles([]);
      return;
    }
    let active = true;

    Promise.all([
      fetchDirectoryDoctors(apiBaseUrl, { countryCode: selectedCountry, limit: 150 }),
      fetchDirectoryFacilities(apiBaseUrl, { countryCode: selectedCountry, limit: 150 }),
      fetchSchedules(apiBaseUrl, { countryCode: selectedCountry }),
      fetchDoctorProfiles(apiBaseUrl, selectedCountry),
    ]).then(([docsRes, facsRes, schedRes, profRes]) => {
      if (!active) return;
      if (docsRes.ok) setDirectoryDoctors(docsRes.doctors);
      if (facsRes.ok) setDirectoryFacilities(facsRes.facilities);
      if (schedRes.ok) setSchedules(schedRes.data.schedules);
      if (profRes.ok) setDoctorProfiles(profRes.data.profiles);
    });

    return () => {
      active = false;
    };
  }, [apiOnline, sessionHydrated, apiBaseUrl, selectedCountry, isStaffVisitor]);

  useEffect(() => {
    if (!apiOnline || !sessionHydrated) return;
    if (isStaffVisitor) {
      setSlots([]);
      setLoadingSlots(false);
      return;
    }
    let active = true;
    const reqSeq = ++slotsFetchSeqRef.current;
    setLoadingSlots(true);

    fetchAvailableSlots(apiBaseUrl, {
      date: selectedDate,
      countryCode: selectedCountry,
      ...(facilityFilterId ? { facilityId: facilityFilterId } : {}),
      ...(visitModeFilter !== "ALL" ? { visitMode: visitModeFilter } : {}),
      includeBooked,
    })
      .then((slotsRes) => {
        if (!active || reqSeq !== slotsFetchSeqRef.current) return;
        if (slotsRes.ok) setSlots(slotsRes.data.slots);
      })
      .finally(() => {
        if (active && reqSeq === slotsFetchSeqRef.current) {
          setLoadingSlots(false);
        }
      });

    return () => {
      active = false;
    };
  }, [
    apiOnline,
    sessionHydrated,
    apiBaseUrl,
    selectedCountry,
    selectedDate,
    facilityFilterId,
    visitModeFilter,
    includeBooked,
    isStaffVisitor,
  ]);

  useEffect(() => {
    if (!apiOnline || !sessionHydrated) return;
    if (isStaffVisitor || !sessionToken || !session?.user || !canReadAppointments(session.user)) {
      setAppointments([]);
      return;
    }
    let active = true;

    fetchAppointments(apiBaseUrl, sessionToken, selectedCountry).then((res) => {
      if (!active) return;
      if (res.ok) {
        setAppointments(res.data.appointments);
      } else if (res.status === 401) {
        clearStoredSession();
        setSession(null);
        setAppointments([]);
        setBanner({
          tone: "error",
          text: BOOKING_COPY[localeRef.current].sessionExpiredToast,
        });
      }
    });

    return () => {
      active = false;
    };
  }, [
    apiOnline,
    sessionHydrated,
    apiBaseUrl,
    selectedCountry,
    isStaffVisitor,
    sessionToken,
    sessionUserRole,
    sessionUserId,
    session,
    setBanner,
  ]);

  const doctorById = useMemo(() => {
    const map = new Map<string, DirectoryDoctorSummary>();
    for (const d of directoryDoctors) map.set(d.id, d);
    return map;
  }, [directoryDoctors]);

  const facilityById = useMemo(() => {
    const map = new Map<string, DirectoryFacilitySummary>();
    for (const f of directoryFacilities) map.set(f.id, f);
    return map;
  }, [directoryFacilities]);

  const profileByDoctorId = useMemo(() => {
    const map = new Map<string, DoctorProfileSummary>();
    for (const p of doctorProfiles) map.set(p.doctorUserId, p);
    return map;
  }, [doctorProfiles]);

  const availableInsurances = useMemo(() => {
    const set = new Set<string>();
    for (const d of directoryDoctors) {
      for (const ins of d.acceptedInsurances) set.add(ins);
    }
    return Array.from(set);
  }, [directoryDoctors]);

  const specialtyOptions = useMemo(
    () =>
      buildSpecialtyFilterOptions(
        [
          ...directoryDoctors.map((d) => d.specialty),
          ...slots.map((s) => s.specialty),
        ],
        locale,
        { includeNurse: false },
      ),
    [directoryDoctors, locale, slots],
  );

  const normalizedSearch = searchQuery.trim().toLowerCase();

  const groupedProviders = useMemo(() => {
    const raw = buildGroupedProviders({
      slots,
      directoryDoctors,
      schedules,
      doctorById,
      facilityById,
      profileByDoctorId,
      doctorIdFilter,
      facilityFilterId,
      providerFilter,
      specialtyFilter,
      visitModeFilter,
      cityFilter,
      insuranceFilter,
      normalizedSearch,
      availableOnly,
      locale,
    });
    return sortGroupedProviders(raw, sortBy);
  }, [
    slots,
    directoryDoctors,
    schedules,
    doctorById,
    facilityById,
    profileByDoctorId,
    doctorIdFilter,
    facilityFilterId,
    providerFilter,
    specialtyFilter,
    visitModeFilter,
    cityFilter,
    insuranceFilter,
    normalizedSearch,
    availableOnly,
    locale,
    sortBy,
  ]);

  const searchSuggestions = useMemo(
    () =>
      buildBookingSearchSuggestions({
        query: searchQuery,
        locale,
        copy,
        specialtyOptions,
        directoryDoctors,
        directoryFacilities,
      }),
    [
      searchQuery,
      locale,
      copy,
      specialtyOptions,
      directoryDoctors,
      directoryFacilities,
    ],
  );

  function handleSelectDateAndSyncWindow(isoDate: string) {
    const clamped = isoDate < todayIso ? todayIso : isoDate;
    setSelectedDate(clamped);
    const windowEnd = shiftIsoDate(dateWindowStart, 6);
    if (clamped < dateWindowStart || clamped > windowEnd) {
      setDateWindowStart(clamped);
    }
  }

  function handleShiftWeek(deltaDays: number) {
    const nextStart = shiftIsoDate(dateWindowStart, deltaDays);
    const clampedStart = nextStart < todayIso ? todayIso : nextStart;
    setDateWindowStart(clampedStart);
    setSelectedDate(clampedStart);
    setActiveTab("PRACTITIONERS");
  }

  function handleSelectSearchSuggestion(item: BookingSearchSuggestion) {
    setSearchOpen(false);
    setActiveTab("PRACTITIONERS");
    if (item.kind === "SPECIALTY" && item.specialtyValue) {
      setSpecialtyFilter(item.specialtyValue);
      setProviderFilter("DOCTORS");
      setDoctorIdFilter("");
      setSearchQuery("");
      return;
    }
    if (item.kind === "CITY" && item.cityMatch) {
      setCityFilter(item.cityMatch.cityName);
      setSearchQuery("");
      return;
    }
    if (item.kind === "DOCTOR" && item.doctorId) {
      setDoctorIdFilter(item.doctorId);
      setFacilityFilterId("");
      setProviderFilter(item.isNurse ? "NURSES" : "ALL");
      setSpecialtyFilter("ALL");
      setSearchQuery("");
      return;
    }
    if (item.kind === "FACILITY" && item.facilityId) {
      setFacilityFilterId(item.facilityId);
      setDoctorIdFilter("");
      setSearchQuery("");
    }
  }

  async function refreshSlotsAndAppointments(
    tokenOverride?: string | null,
    userOverride?: AuthenticatedUser | null,
  ) {
    const reqSeq = ++slotsFetchSeqRef.current;
    const activeToken =
      tokenOverride !== undefined ? tokenOverride : (session?.token ?? null);
    const activeUser =
      userOverride !== undefined ? userOverride : (session?.user ?? null);
    const allowAppointments =
      Boolean(activeToken) && canReadAppointments(activeUser);
    const [slotsRes, apptsRes] = await Promise.all([
      fetchAvailableSlots(apiBaseUrl, {
        date: selectedDate,
        countryCode: selectedCountry,
        ...(facilityFilterId ? { facilityId: facilityFilterId } : {}),
        ...(visitModeFilter !== "ALL" ? { visitMode: visitModeFilter } : {}),
        includeBooked,
      }),
      allowAppointments && activeToken
        ? fetchAppointments(apiBaseUrl, activeToken, selectedCountry)
        : Promise.resolve(null),
    ]);

    if (slotsRes.ok && reqSeq === slotsFetchSeqRef.current) {
      setSlots(slotsRes.data.slots);
    }
    if (apptsRes) {
      if (apptsRes.ok) {
        setAppointments(apptsRes.data.appointments);
      } else if (apptsRes.status === 401) {
        clearStoredSession();
        setSession(null);
        setAppointments([]);
      }
    } else {
      setAppointments([]);
    }
    return slotsRes;
  }

  async function handleConfirmReservation(
    slot: AvailableSlot,
    reason: string,
    guestContact?: { fullName: string; phone: string },
  ): Promise<string | null> {
    if (actionLockRef.current) return null;
    if (session?.user && !canCreateAppointment(session.user)) {
      setSelectedPractitioner(null);
      const errMsg = isPendingStaffVerification(session.user)
        ? copy.pendingApprovalError
        : copy.roleRestrictionError;
      setBanner({
        tone: "error",
        text: errMsg,
      });
      return errMsg;
    }

    actionLockRef.current = true;
    try {
      let activeToken = session?.token ?? null;
      let bookedByUser = session?.user ?? null;
      if (!activeToken) {
        if (!apiOnline) {
          const offlineMsg = copy.bookingOfflineError;
          setBanner({ tone: "error", text: offlineMsg });
          return offlineMsg;
        }
        setBusy(true);
        const guestResult = await ensureGuestPatientSession(
          apiBaseUrl,
          selectedCountry,
          guestContact,
        );
        if (!guestResult.ok) {
          setBanner({ tone: "error", text: guestResult.message });
          return guestResult.message;
        }
        setSession(guestResult.session);
        activeToken = guestResult.session.token;
        bookedByUser = guestResult.session.user;
      }

      setBusy(true);
      const trimmedReason = reason.trim();
      const res = reschedulingAppointment
        ? await rescheduleAppointment(
            apiBaseUrl,
            activeToken,
            reschedulingAppointment.id,
            {
              scheduleId: slot.scheduleId,
              slotStartIso: slot.slotStartIso,
              visitMode: slot.visitMode,
              ...(trimmedReason ? { note: trimmedReason } : {}),
            },
          )
        : await createAppointment(apiBaseUrl, activeToken, {
            scheduleId: slot.scheduleId,
            slotStartIso: slot.slotStartIso,
            visitMode: slot.visitMode,
            ...(trimmedReason ? { reason: trimmedReason } : {}),
          });

      if (!res.ok) {
        if (res.status === 401) {
          clearStoredSession();
          setSession(null);
          setAppointments([]);
        }
        const errorText =
          res.status === 409
            ? copy.conflictError
            : res.status === 401
              ? copy.bookingExpiredError
              : `${copy.bookingFailedPrefix} ${res.error}`;
        setBanner({ tone: "error", text: errorText });
        await refreshSlotsAndAppointments(
          res.status === 401 ? null : activeToken,
          res.status === 401 ? null : bookedByUser,
        );
        return errorText;
      }

      const wasReschedule = Boolean(reschedulingAppointment);
      setReschedulingAppointment(null);
      setSelectedPractitioner(null);
      setActiveTab("APPOINTMENTS");
      setBanner({
        tone: "success",
        text: wasReschedule
          ? `${copy.rescheduledToastPrefix} ${res.data.appointment.doctorName} (${res.data.appointment.facilityName}).`
          : `${copy.confirmedPrefix} ${formatVisitMode(res.data.appointment.visitMode, locale)} ${copy.confirmedWith} ${res.data.appointment.doctorName} ${copy.confirmedAt} ${res.data.appointment.facilityName}.`,
      });
      await refreshSlotsAndAppointments(activeToken, bookedByUser);
      return null;
    } finally {
      setBusy(false);
      actionLockRef.current = false;
    }
  }

  async function handleTransitionStatus(
    appointmentId: string,
    status: AppointmentStatus,
  ) {
    if (!session?.token || actionLockRef.current) return;
    actionLockRef.current = true;
    setBusy(true);
    try {
      const res = await transitionAppointmentStatus(
        apiBaseUrl,
        session.token,
        appointmentId,
        { status },
      );

      if (!res.ok) {
        setBanner({
          tone: "error",
          text: `${copy.statusUpdateFailedPrefix} ${res.error}`,
        });
        if (res.status === 409) {
          await refreshSlotsAndAppointments();
        }
        return;
      }

      setBanner({
        tone: "success",
        text: `${copy.statusUpdatedPrefix} ${getLocalizedAppointmentStatusLabel(res.data.appointment.status, locale)}.`,
      });
      await refreshSlotsAndAppointments();
    } finally {
      setBusy(false);
      actionLockRef.current = false;
    }
  }

  const currentUser = session?.user ?? null;
  const canManageStatus =
    currentUser !== null &&
    !isPendingStaffVerification(currentUser) &&
    ["DOCTOR", "NURSE", "CLINIC_STAFF", "HOSPITAL_ADMIN", "OPS_ADMIN"].includes(
      currentUser.role,
    );

  const defaultCountryForUser = resolveEffectiveCountryCode(
    currentUser?.countryCode ?? defaultCode,
  );
  const popoverFilterCount =
    (insuranceFilter ? 1 : 0) +
    (availableOnly ? 1 : 0) +
    (!includeBooked ? 1 : 0);

  const hasActiveFilter = Boolean(
    searchQuery.trim() ||
      cityFilter ||
      popoverFilterCount > 0 ||
      visitModeFilter !== "ALL" ||
      providerFilter !== "ALL" ||
      specialtyFilter !== "ALL" ||
      doctorIdFilter ||
      facilityFilterId ||
      selectedCountry !== defaultCountryForUser,
  );
  const totalSavedVisits = appointments.length;

  const activeFilterChips = buildActiveFilterChips({
    locale,
    copy,
    cityFilter,
    specialtyFilter,
    providerFilter,
    visitModeFilter,
    insuranceFilter,
    availableOnly,
    doctorNamePinned: doctorIdFilter
      ? (doctorById.get(doctorIdFilter)?.fullName ?? null)
      : null,
    facilityNamePinned: facilityFilterId
      ? (facilityById.get(facilityFilterId)?.name ?? null)
      : null,
    onClearCity: () => setCityFilter(""),
    onClearSpecialty: () => setSpecialtyFilter("ALL"),
    onClearProviderTrack: () => setProviderFilter("ALL"),
    onClearVisitMode: () => setVisitModeFilter("ALL"),
    onClearInsurance: () => setInsuranceFilter(""),
    onClearAvailableOnly: () => setAvailableOnly(false),
    onClearDoctorPin: () => setDoctorIdFilter(""),
    onClearFacilityPin: () => setFacilityFilterId(""),
  });

  function handleStartReschedule(appt: AppointmentSummary) {
    const docMeta = doctorById.get(appt.doctorUserId);
    const facMeta = facilityById.get(appt.facilityId);
    const profileMeta = profileByDoctorId.get(appt.doctorUserId);
    const parsedStart = new Date(appt.slotStartIso);
    const apptIsoDate = Number.isNaN(parsedStart.getTime())
      ? appt.slotStartIso.slice(0, 10)
      : [
          parsedStart.getFullYear(),
          String(parsedStart.getMonth() + 1).padStart(2, "0"),
          String(parsedStart.getDate()).padStart(2, "0"),
        ].join("-");
    if (facilityFilterId && facilityFilterId !== appt.facilityId) {
      setFacilityFilterId("");
    }
    if (visitModeFilter !== "ALL") {
      setVisitModeFilter("ALL");
    }
    handleSelectDateAndSyncWindow(
      apptIsoDate >= todayIso ? apptIsoDate : todayIso,
    );
    setReschedulingAppointment(appt);
    setSelectedPractitioner({
      key: `${appt.doctorUserId}::${appt.facilityId}`,
      doctorUserId: appt.doctorUserId,
      doctorName: appt.doctorName,
      specialty: appt.specialty,
      facilityId: appt.facilityId,
      facilityName: appt.facilityName,
      facilityAddress: facMeta?.address ?? null,
      avatarUrl:
        appt.doctorAvatarUrl ??
        docMeta?.avatarUrl ??
        profileMeta?.avatarUrl ??
        null,
      licenseNumber: profileMeta?.licenseNumber ?? null,
      bio: profileMeta?.bio ?? null,
      acceptedInsurances:
        docMeta?.acceptedInsurances ?? facMeta?.acceptedInsurances ?? [],
      languagesSpoken:
        docMeta?.languagesSpoken ?? facMeta?.languagesSpoken ?? [],
      credentialVerified: Boolean(docMeta?.credentialVerified),
      telehealthEnabled:
        docMeta?.telehealthEnabled ?? facMeta?.telehealthEnabled ?? false,
      consultationFeeMinor:
        docMeta?.consultationFeeMinor ?? profileMeta?.consultationFeeMinor ?? 0,
      countryCode: appt.countryCode,
      preferredVisitMode: appt.visitMode,
    });
  }

  useEffect(() => {
    const targetId = pendingRescheduleIdRef.current;
    if (!targetId || appointments.length === 0) return;
    const match = appointments.find((a) => a.id === targetId);
    if (!match) return;
    pendingRescheduleIdRef.current = null;
    handleStartReschedule(match);
  }, [appointments]);

  const selectedWeekdayLabel = getWeekdayLabel(
    getUtcDayOfWeek(selectedDate),
    locale,
  );

  function resetAllFilters() {
    setSearchQuery("");
    setSearchOpen(false);
    setVisitModeFilter("ALL");
    setProviderFilter("ALL");
    setSpecialtyFilter("ALL");
    setCityFilter("");
    setInsuranceFilter("");
    setAvailableOnly(false);
    setIncludeBooked(true);
    setSortBy("SOONEST");
    setDoctorIdFilter("");
    setFacilityFilterId("");
    setSelectedCountry(defaultCountryForUser);
    setSelectedDate(getInitialBookingIsoDate());
    setDateWindowStart(todayIso);
  }

  const nextDaySuggestionForModal = selectedPractitioner
    ? findNextScheduledIsoDate(
        selectedPractitioner.doctorUserId,
        selectedPractitioner.facilityId,
        schedules,
        selectedDate,
        locale,
      )
    : null;

  return (
    <div dir={isRtl ? "rtl" : "ltr"} className="space-y-4">
      {/* Quiet Editorial Header with Integrated View Switcher */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/75 pb-3.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            aria-hidden="true"
            className={`h-2 w-2 shrink-0 rounded-full ${
              currentUser && isPendingStaffVerification(currentUser)
                ? "bg-amber-500"
                : "bg-emerald-500"
            }`}
          />
          <h1 className="font-editorial truncate text-lg font-bold tracking-[-0.02em] text-[#0B192C] sm:text-xl">
            {t("booking.heading")}
          </h1>
        </div>

        {!isStaffVisitor ? (
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="tablist"
              aria-label={copy.viewsAria}
              className="atlas-no-scrollbar inline-flex h-9 max-w-full items-center overflow-x-auto rounded-full bg-slate-100/90 p-1 ring-1 ring-slate-900/[0.05]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "PRACTITIONERS"}
                aria-controls="booking-workspace-panel"
                onClick={() => setActiveTab("PRACTITIONERS")}
                className={`inline-flex h-7 items-center justify-center whitespace-nowrap rounded-full px-3.5 text-xs font-semibold transition ${
                  activeTab === "PRACTITIONERS"
                    ? "bg-[#0B192C] text-white shadow-2xs"
                    : "text-slate-600 hover:text-[#0B192C]"
                }`}
              >
                {copy.openSlotsTab} ({groupedProviders.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "APPOINTMENTS"}
                aria-controls="booking-workspace-panel"
                onClick={() => setActiveTab("APPOINTMENTS")}
                className={`inline-flex h-7 items-center justify-center whitespace-nowrap rounded-full px-3.5 text-xs font-semibold transition ${
                  activeTab === "APPOINTMENTS"
                    ? "bg-[#0B192C] text-white shadow-2xs"
                    : "text-slate-600 hover:text-[#0B192C]"
                }`}
              >
                {copy.myVisitsTab}
                {totalSavedVisits > 0 ? ` (${totalSavedVisits})` : ""}
              </button>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() => void refreshSlotsAndAppointments()}
              aria-label={copy.refreshAria}
              title={copy.refreshLabel}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200/85 bg-white text-slate-600 shadow-2xs transition hover:border-slate-300 hover:text-[#0B192C] disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingSlots ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
            </button>
          </div>
        ) : null}
      </header>

      <ConsumerWorkspaceGuard
        user={currentUser}
        hydrated={sessionHydrated}
        surfaceTitle={copy.surfaceTitle}
        onSignOut={() => {
          revokeClientSession(apiBaseUrl);
          setSession(null);
          setAppointments([]);
        }}
      >
        <VerificationGateNotice user={currentUser} />

        {backendChecked && !apiOnline ? (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
            <span>{copy.apiOfflineText}</span>
            <button
              type="button"
              onClick={() => {
                setBackendChecked(false);
                setLoadingSlots(true);
                void checkBackendOnline().then((online) => {
                  setApiOnline(online);
                  setBackendChecked(true);
                  if (!online) setLoadingSlots(false);
                });
              }}
              className="rounded-full border border-rose-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-rose-800 transition hover:bg-rose-100"
            >
              {copy.retryConnection}
            </button>
          </div>
        ) : null}

        <BookingToolbar
          selectedDate={selectedDate}
          searchQuery={searchQuery}
          searchOpen={searchOpen}
          searchSuggestions={searchSuggestions}
          providerFilter={providerFilter}
          specialtyFilter={specialtyFilter}
          specialtyOptions={specialtyOptions}
          visitModeFilter={visitModeFilter}
          cityFilter={cityFilter}
          insuranceFilter={insuranceFilter}
          availableInsurances={availableInsurances}
          availableOnly={availableOnly}
          includeBooked={includeBooked}
          sortBy={sortBy}
          rollingDates={rollingDates}
          canShiftPrevWeek={dateWindowStart > todayIso}
          filtersOpen={filtersOpen}
          popoverFilterCount={popoverFilterCount}
          hasActiveFilter={hasActiveFilter}
          activeFilterChips={activeFilterChips}
          searchContainerRef={searchContainerRef}
          onSearchChange={setSearchQuery}
          onSearchOpenChange={setSearchOpen}
          onSelectSuggestion={handleSelectSearchSuggestion}
          onToggleFilters={() => setFiltersOpen((prev) => !prev)}
          onCloseFilters={() => setFiltersOpen(false)}
          onVisitModeChange={setVisitModeFilter}
          onProviderFilterChange={setProviderFilter}
          onSpecialtyFilterChange={setSpecialtyFilter}
          onCityFilterChange={setCityFilter}
          onInsuranceFilterChange={setInsuranceFilter}
          onAvailableOnlyChange={setAvailableOnly}
          onIncludeBookedChange={setIncludeBooked}
          onSortByChange={setSortBy}
          onSelectDate={handleSelectDateAndSyncWindow}
          onShiftWeek={handleShiftWeek}
          onSelectTab={setActiveTab}
          onResetAllFilters={resetAllFilters}
        />

        <div id="booking-workspace-panel" role="tabpanel">
        {activeTab === "APPOINTMENTS" ? (
          <AppointmentsListPanel
            appointments={appointments}
            countryCode={selectedCountry}
            hasSession={Boolean(session)}
            canManageStatus={canManageStatus}
            busy={busy}
            onTransitionStatus={(id, status) =>
              void handleTransitionStatus(id, status)
            }
            onRescheduleAppointment={handleStartReschedule}
            onBrowseSlots={() => setActiveTab("PRACTITIONERS")}
          />
        ) : (
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
              <div className="flex flex-wrap items-baseline gap-2">
                <h2 className="text-sm font-bold text-[#0B192C] sm:text-[15px]">
                  {copy.availableHeading}
                </h2>
                <span className="font-mono-tabular text-xs text-slate-400">
                  {selectedWeekdayLabel} · {selectedDate}
                </span>
              </div>

              <span className="inline-flex items-center rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#0B192C] ring-1 ring-slate-900/[0.06]">
                {groupedProviders.length}{" "}
                {groupedProviders.length === 1
                  ? copy.providerSingular
                  : copy.providerPlural}
              </span>
            </div>

            {loadingSlots && groupedProviders.length === 0 ? (
              <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
                {[0, 1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className="h-48 animate-pulse rounded-2xl bg-white ring-1 ring-slate-900/[0.06]"
                  />
                ))}
              </div>
            ) : groupedProviders.length === 0 ? (
              <div className="rounded-2xl bg-white p-10 text-center ring-1 ring-slate-900/[0.06]">
                <CalendarClock
                  className="mx-auto h-7 w-7 text-slate-400"
                  aria-hidden="true"
                />
                <p className="mt-2.5 text-sm font-semibold text-[#0B192C]">
                  {copy.noSlotsMatchedPrefix} {selectedWeekdayLabel}.
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {copy.noSlotsMatchedHint}
                </p>
                {hasActiveFilter ? (
                  <div className="mt-4">
                    <UiButton
                      size="sm"
                      variant="outline"
                      pill
                      onClick={resetAllFilters}
                    >
                      {copy.clearFilters}
                    </UiButton>
                  </div>
                ) : null}
              </div>
            ) : (
              <ul className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
                {groupedProviders.map((group) => {
                  const hasOpen = group.slots.some((s) => s.isAvailable);
                  const nextOpenDay = hasOpen
                    ? null
                    : findNextScheduledIsoDate(
                        group.doctorUserId,
                        group.facilityId,
                        schedules,
                        selectedDate,
                        locale,
                      );
                  return (
                    <PractitionerSlotCard
                      key={group.key}
                      group={group}
                      currencyCode={currencyCode}
                      selectedWeekdayLabel={selectedWeekdayLabel}
                      nextOpenDay={nextOpenDay}
                      onJumpToDate={handleSelectDateAndSyncWindow}
                      onOpenSchedule={(initialSlotKey, preferredMode) => {
                        setReschedulingAppointment(null);
                        setSelectedPractitioner({
                          key: group.key,
                          doctorUserId: group.doctorUserId,
                          doctorName: group.doctorName,
                          specialty: group.specialty,
                          facilityId: group.facilityId,
                          facilityName: group.facilityName,
                          facilityAddress: group.facilityAddress,
                          acceptedInsurances: group.acceptedInsurances,
                          languagesSpoken: group.languagesSpoken,
                          credentialVerified: group.credentialVerified,
                          telehealthEnabled: group.telehealthEnabled,
                          consultationFeeMinor: group.consultationFeeMinor,
                          countryCode: group.countryCode,
                          avatarUrl: group.avatarUrl,
                          licenseNumber: group.licenseNumber,
                          bio: group.bio,
                          initialSlotKey,
                          preferredVisitMode:
                            preferredMode ??
                            (visitModeFilter !== "ALL"
                              ? visitModeFilter
                              : undefined),
                        });
                      }}
                    />
                  );
                })}
              </ul>
            )}
          </section>
        )}
        </div>

        {selectedPractitioner ? (
          <BookingScheduleModal
            practitioner={selectedPractitioner}
            slots={slots.filter(
              (s) =>
                s.doctorUserId === selectedPractitioner.doctorUserId &&
                s.facilityId === selectedPractitioner.facilityId,
            )}
            currencyCode={currencyCode}
            selectedDate={selectedDate}
            weekdayLabel={selectedWeekdayLabel}
            rollingDates={rollingDates}
            nextAvailableSuggestion={nextDaySuggestionForModal}
            signedInUserName={currentUser?.fullName ?? null}
            reschedulingAppointment={reschedulingAppointment}
            busy={busy}
            onSelectDate={handleSelectDateAndSyncWindow}
            onConfirm={(slot, reason, guestContact) =>
              handleConfirmReservation(slot, reason, guestContact)
            }
            onClose={() => {
              if (!busy) {
                setReschedulingAppointment(null);
                setSelectedPractitioner(null);
              }
            }}
          />
        ) : null}
      </ConsumerWorkspaceGuard>
    </div>
  );
}
