"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ALLOWED_AVATAR_MIME_TYPES,
  isStaffWorkerRole,
  type AuthResponse,
  type AuthenticatedUser,
  type CountryPack,
} from "@medisync/contracts";
import {
  ArrowRight,
  Building2,
  Camera,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { getPrimaryWorkspaceForUser } from "@/shared/auth/role-capabilities";
import {
  clearStoredSession,
  readStoredSession,
  revokeClientSession,
  writeStoredSession,
} from "@/shared/auth/session-storage";
import { checkBackendOnline } from "@/shared/api/directory-client";
import {
  resolveActivePack,
  resolveEffectiveCountryCode,
} from "@/shared/config/deployment";
import {
  formatCountryDisplayName,
  formatRoleLabel,
} from "@/shared/i18n/human-labels";
import { useLocale } from "@/shared/i18n/locale-store";
import { EntityAvatar } from "@/shared/ui/EntityAvatar";
import {
  UiLinkButton,
  WorkspaceHeader,
  useToastSetter,
} from "@/shared/ui/primitives";
import { fetchMe } from "../api-client";
import { PORTAL_COPY } from "../portal-i18n";
import { AccountProfileSecurityCard } from "./AccountProfileSecurityCard";
import { AccountRecoveryPanel } from "./AccountRecoveryPanel";
import { PatientAuthPanel } from "./PatientAuthPanel";
import { uploadAvatarPhotoFile } from "./ProfileCredentialsPanel";

interface PatientPortalWorkspaceProps {
  packs: readonly CountryPack[];
  apiBaseUrl: string;
}

const CONSUMER_PORTAL_COPY = {
  en: {
    eyebrow: "Patient Access",
    title: "Sign In to MediSync Care",
    subtitle:
      "Book verified clinicians, access QR prescriptions, and manage your health file.",
    recoveryTitle: "Verify Contact & Reset Password",
    backToSignIn: "Back to Patient Sign In",
    staffNoticeTitle: "Medical staff or partner?",
    staffNoticeCta: "Go to MediSync Pro",
    signedInStaffNotice:
      "Signed in with a staff account. Manage credentials on MediSync Pro.",
    careCardTitle: "Quick Access",
    openProfileCta: "Open My Profile",
    shortcutPatient: "Health Folder & Safety",
    shortcutBooking: "Doctor Appointments",
    shortcutMap: "Live Care Map",
    shortcutPharmacy: "24/7 Duty Pharmacy & Parapharmacy",
    photoAlt: "Moroccan physician warmly welcoming a patient in a sunlit clinic",
    photoCaption: "Licensed clinics, QR prescriptions, and live dispatch.",
    photoBadge: "CNDP 09-08 Protected",
  },
  fr: {
    eyebrow: "Espace Patient",
    title: "Connexion à MediSync Soins",
    subtitle:
      "Prenez rendez-vous, accédez à vos ordonnances QR et suivez votre dossier santé.",
    recoveryTitle: "Vérifier un contact ou réinitialiser",
    backToSignIn: "Retour à la connexion",
    staffNoticeTitle: "Professionnel de santé ou partenaire ?",
    staffNoticeCta: "Accéder à MediSync Pro",
    signedInStaffNotice:
      "Connecté en compte professionnel. Gérez vos pièces sur MediSync Pro.",
    careCardTitle: "Accès rapides",
    openProfileCta: "Ouvrir Mon Profil",
    shortcutPatient: "Dossier Santé & Sécurité",
    shortcutBooking: "Rendez-vous Médecin",
    shortcutMap: "Carte Médicale Live",
    shortcutPharmacy: "Pharmacies de Garde & Parapharmacie",
    photoAlt: "Médecin accueillant une patiente dans une clinique lumineuse",
    photoCaption: "Cliniques agréées, ordonnances QR et urgences en direct.",
    photoBadge: "Protégé CNDP 09-08",
  },
  ar: {
    eyebrow: "دخول المرضى",
    title: "تسجيل الدخول إلى رعاية ميديسينك",
    subtitle:
      "احجز مواعيد الأطباء، اطّلع على وصفات QR، وتابع ملفك الصحي بأمان.",
    recoveryTitle: "تأكيد الحساب واستعادة كلمة المرور",
    backToSignIn: "العودة لتسجيل الدخول",
    staffNoticeTitle: "طبيب أو مهني صحي أو سائق؟",
    staffNoticeCta: "الانتقال إلى MediSync Pro",
    signedInStaffNotice:
      "أنت مسجل بحساب مهني. أدر وثائقك عبر MediSync Pro.",
    careCardTitle: "روابط سريعة",
    openProfileCta: "فتح ملفي الشخصي",
    shortcutPatient: "ملف الطوارئ والسجل الطبي",
    shortcutBooking: "حجوزات الأطباء",
    shortcutMap: "الخريطة المباشرة",
    shortcutPharmacy: "صيدليات الحراسة وشبه الصيدلية",
    photoAlt: "طبيبة تستقبل مريضة في عيادة طبية مشرقة",
    photoCaption: "عيادات مرخصة، وصفات QR وإسعاف مباشر.",
    photoBadge: "محمي وفق CNDP 09-08",
  },
} as const;

/**
 * Consumer-exclusive authentication & account portal (`/portal`).
 * Strictly isolates Patient/Caregiver authentication from Staff/Partner flows.
 */
export function PatientPortalWorkspace({
  packs,
  apiBaseUrl,
}: PatientPortalWorkspaceProps) {
  const router = useRouter();
  const { locale, isRtl, t } = useLocale();
  const copy = PORTAL_COPY[locale];
  const consumer = CONSUMER_PORTAL_COPY[locale] ?? CONSUMER_PORTAL_COPY.en;
  const msg = copy.messages;
  const setStatusMessage = useToastSetter();

  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<AuthenticatedUser | null>(null);
  const [busy, setBusy] = useState(false);
  const [avatarProgress, setAvatarProgress] = useState<number | null>(null);
  const [showRecovery, setShowRecovery] = useState(false);
  const [showSwitchAuth, setShowSwitchAuth] = useState(false);

  const activePack = resolveActivePack(packs);
  const activeCountryCode = resolveEffectiveCountryCode(
    currentUser?.countryCode ?? activePack?.code,
  );
  const resolvedCountryPack =
    packs.find((item) => item.code === activeCountryCode) ?? activePack;

  useEffect(() => {
    const stored = readStoredSession();
    if (stored) {
      setSessionToken(stored.token);
      setCurrentUser(stored.user);
    }

    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("tab") === "recovery") {
        setShowRecovery(true);
        setShowSwitchAuth(true);
      }
    }

    let cancelled = false;
    checkBackendOnline().then(async (online) => {
      if (!online || cancelled || !stored) return;
      const meRes = await fetchMe(apiBaseUrl, stored.token);
      if (cancelled) return;

      if (!meRes.ok && meRes.status === 401) {
        clearStoredSession();
        setSessionToken(null);
        setCurrentUser(null);
        return;
      }

      if (meRes.ok) {
        setCurrentUser(meRes.data.user);
        writeStoredSession({ token: stored.token, user: meRes.data.user });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [apiBaseUrl]);

  async function handleAuthenticatedConsumer(
    auth: AuthResponse,
    message: string,
  ) {
    writeStoredSession(auth);
    setSessionToken(auth.token);
    setCurrentUser(auth.user);
    setShowSwitchAuth(false);
    setStatusMessage({ tone: "success", text: message });
    router.push(getPrimaryWorkspaceForUser(auth.user, locale).href);
  }

  async function handleAvatarFileChange(file: File | null) {
    if (!file || !sessionToken || !currentUser) return;
    setBusy(true);
    const result = await uploadAvatarPhotoFile({
      apiBaseUrl,
      token: sessionToken,
      user: currentUser,
      file,
      invalidMimeMessage: msg.invalidAvatarMime,
      uploadFailedMessage: msg.avatarUploadFailed,
      onProgress: setAvatarProgress,
    });
    setBusy(false);

    if (!result.ok) {
      setStatusMessage({ tone: "error", text: result.errorText });
      return;
    }

    setCurrentUser(result.user);
    writeStoredSession({ token: sessionToken, user: result.user });
    setStatusMessage({ tone: "success", text: msg.avatarUploaded });
  }

  function handleSignOut() {
    revokeClientSession(apiBaseUrl);
    setSessionToken(null);
    setCurrentUser(null);
    setShowSwitchAuth(false);
    setStatusMessage({ tone: "info", text: msg.signedOutRevoked });
  }

  // Signed-out focused Patient / Caregiver Ceramic split gate (no dark/black background)
  if (!currentUser || !sessionToken || showSwitchAuth) {
    return (
      <div dir={isRtl ? "rtl" : "ltr"} className="mx-auto max-w-5xl py-2 sm:py-5">
        <div className="grid overflow-hidden rounded-3xl bg-white shadow-[0_20px_50px_-18px_rgba(11,25,44,0.12)] ring-1 ring-slate-900/[0.06] md:grid-cols-12">
          {/* Sunlit Editorial Photo Panel with Transparent Frosted Glass Overlay */}
          <aside className="relative flex min-h-[240px] flex-col justify-end overflow-hidden bg-transparent sm:min-h-[280px] md:col-span-5 md:min-h-[560px]">
            <img
              src="/media/scenes/auth-care-hero.jpg"
              alt={consumer.photoAlt}
              width={900}
              height={1200}
              className="absolute inset-0 h-full w-full object-cover object-top"
            />
            <div className="relative z-10 m-3.5 rounded-2xl bg-white/76 p-4 shadow-[0_12px_32px_-12px_rgba(11,25,44,0.16)] ring-1 ring-white/80 backdrop-blur-xl sm:m-5 sm:p-5">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/85 px-2.5 py-0.5 text-[10.5px] font-semibold text-[#0B192C] ring-1 ring-slate-900/[0.06]">
                <span
                  className="h-1.5 w-1.5 rounded-full bg-emerald-500"
                  aria-hidden="true"
                />
                <span>{consumer.photoBadge}</span>
              </div>
              <p className="font-editorial mt-2 text-base font-semibold leading-snug text-[#0B192C] sm:text-lg">
                {consumer.photoCaption}
              </p>
            </div>
          </aside>

          {/* Ceramic Consumer Auth Surface */}
          <div className="flex flex-col justify-between bg-white p-6 sm:p-8 md:col-span-7">
            <div>
              {currentUser ? (
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/85 bg-[#FAFBFD] px-3.5 py-2 text-xs">
                  <span className="font-medium text-slate-600">
                    {copy.signedInAs()}{" "}
                    <strong className="text-[#0B192C]">
                      {currentUser.fullName}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setShowSwitchAuth(false);
                      setShowRecovery(false);
                    }}
                    className="inline-flex items-center gap-1 font-semibold text-[#0B192C] hover:underline"
                  >
                    <span
                      aria-hidden="true"
                      className="inline-block rtl:rotate-180"
                    >
                      ←
                    </span>
                    <span>{copy.backToProfile}</span>
                  </button>
                </div>
              ) : null}

              <div className="mb-5 space-y-1">
                <h1 className="font-editorial text-2xl font-bold leading-tight tracking-[-0.02em] text-[#0B192C] sm:text-[28px]">
                  {showRecovery ? consumer.recoveryTitle : consumer.title}
                </h1>
                {!showRecovery ? (
                  <p className="text-xs leading-relaxed text-slate-500 sm:text-[13px]">
                    {consumer.subtitle}
                  </p>
                ) : null}
              </div>

              {showRecovery ? (
                <AccountRecoveryPanel
                  apiBaseUrl={apiBaseUrl}
                  defaultPurpose="RESET_PASSWORD"
                  placeholderEmail="patient.ma@medisync.global"
                  busy={busy}
                  onBusyChange={setBusy}
                  onFeedback={(status) => setStatusMessage(status)}
                  onPasswordResetComplete={() => setShowRecovery(false)}
                  onContactVerified={(updated) => {
                    if (sessionToken && currentUser?.id === updated.id) {
                      setCurrentUser(updated);
                      writeStoredSession({ token: sessionToken, user: updated });
                    }
                  }}
                  backLabel={consumer.backToSignIn}
                  onBack={() => setShowRecovery(false)}
                />
              ) : (
                <PatientAuthPanel
                  apiBaseUrl={apiBaseUrl}
                  busy={busy}
                  setBusy={setBusy}
                  onAuthenticated={handleAuthenticatedConsumer}
                  onStatusMessage={(status) => setStatusMessage(status)}
                  onSwitchToRecovery={() => setShowRecovery(true)}
                />
              )}
            </div>

            {/* Clean MediSync Pro Switcher */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <span className="text-xs font-medium text-slate-500">
                {consumer.staffNoticeTitle}
              </span>
              <UiLinkButton
                href="/pro"
                variant="outline"
                size="sm"
                pill
                className="shrink-0"
              >
                <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{consumer.staffNoticeCta}</span>
                <ArrowRight
                  className="h-3.5 w-3.5 rtl:rotate-180"
                  aria-hidden="true"
                />
              </UiLinkButton>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const staffSignedIn = isStaffWorkerRole(currentUser.role);

  return (
    <div dir={isRtl ? "rtl" : "ltr"} className="space-y-4">
      <WorkspaceHeader
        title={t("portal.heading")}
        prefixMeta={<span>{copy.careRegionPrefix}</span>}
        countryCode={activeCountryCode}
        countryName={formatCountryDisplayName(
          activeCountryCode,
          resolvedCountryPack?.name ?? activeCountryCode,
          locale,
        )}
        currencyCode={resolvedCountryPack?.currencyCode ?? activeCountryCode}
        emergencyHotline={
          resolvedCountryPack?.emergencyHotlines.ambulance ?? ""
        }
        user={currentUser}
        hideGuestSignIn
        portalHref={staffSignedIn ? "/pro" : "/portal"}
        onSignOut={handleSignOut}
      />

      {staffSignedIn ? (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/75 px-5 py-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <ShieldCheck
              className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700"
              aria-hidden="true"
            />
            <p className="text-xs font-medium text-emerald-950 sm:text-sm">
              {consumer.signedInStaffNotice}
            </p>
          </div>
          <UiLinkButton href="/pro" variant="primary" size="sm" pill className="shrink-0">
            <span>{consumer.staffNoticeCta}</span>
            <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
          </UiLinkButton>
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-12">
        <section className="min-w-0 rounded-2xl bg-white p-5 shadow-[0_2px_16px_-8px_rgba(11,25,44,0.06)] ring-1 ring-slate-900/[0.06] sm:p-6 lg:col-span-7">
          <AccountProfileSecurityCard
            apiBaseUrl={apiBaseUrl}
            token={sessionToken}
            user={currentUser}
            facilities={[]}
            onSessionUpdated={(auth, msgText) => {
              writeStoredSession(auth);
              setSessionToken(auth.token);
              setCurrentUser(auth.user);
              if (msgText) setStatusMessage({ tone: "success", text: msgText });
            }}
            onUserUpdated={(updatedUser, msgText) => {
              writeStoredSession({ token: sessionToken, user: updatedUser });
              setCurrentUser(updatedUser);
              if (msgText) setStatusMessage({ tone: "success", text: msgText });
            }}
            onOpenSwitchAccount={() => {
              if (staffSignedIn) {
                router.push("/pro");
              } else {
                setShowSwitchAuth(true);
              }
            }}
            onSignOut={handleSignOut}
          />
        </section>

        <aside className="min-w-0 space-y-4 lg:col-span-5">
          <section className="rounded-2xl bg-white p-5 shadow-[0_2px_16px_-8px_rgba(11,25,44,0.06)] ring-1 ring-slate-900/[0.06] sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-3">
                <EntityAvatar
                  name={currentUser.fullName}
                  role={currentUser.role}
                  avatarUrl={currentUser.avatarUrl}
                  size="lg"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[#0B192C]">
                    <bdi dir="auto">{currentUser.fullName}</bdi>
                  </p>
                  <p className="text-xs font-medium text-slate-500">
                    {formatRoleLabel(currentUser.role, locale)} · {currentUser.countryCode}
                  </p>
                </div>
              </div>

              <label className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-slate-200/85 bg-[#FAFBFD] px-3 py-1 text-xs font-semibold text-[#0B192C] hover:border-slate-300 hover:bg-white">
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {avatarProgress !== null ? `${avatarProgress}%` : copy.aside.photoBtn}
                </span>
                <input
                  type="file"
                  accept={ALLOWED_AVATAR_MIME_TYPES.join(",")}
                  disabled={busy}
                  className="sr-only"
                  onChange={(e) =>
                    void handleAvatarFileChange(e.target.files?.[0] ?? null)
                  }
                />
              </label>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <UiLinkButton href="/profile" variant="primary" size="sm" pill>
                <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{consumer.openProfileCta}</span>
              </UiLinkButton>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
