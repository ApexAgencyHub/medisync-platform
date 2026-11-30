"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import {
  PHONE_NUMBER_REGEX,
  type AuthResponse,
  type LocaleCode,
  type PatientEasyRole,
} from "@medisync/contracts";
import { ACTIVE_COUNTRY_CODE } from "@/shared/config/deployment";
import { useLocale } from "@/shared/i18n/locale-store";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Phone,
  User,
} from "lucide-react";
import {
  authenticateWithGoogle,
  loginUser,
  registerUser,
} from "../api-client";
import { PORTAL_COPY } from "../portal-i18n";
import { GoogleSignInButton } from "./GoogleSignInButton";
import { PrivacyConsentCheckbox } from "./PrivacyConsentCheckbox";

export interface PatientAuthPanelProps {
  apiBaseUrl: string;
  busy: boolean;
  setBusy: (value: boolean) => void;
  onAuthenticated: (auth: AuthResponse, message: string) => Promise<void> | void;
  onStatusMessage: (status: {
    tone: "info" | "success" | "error";
    text: string;
  }) => void;
  onSwitchToRecovery: () => void;
}

const AUTH_COPY: Record<
  LocaleCode,
  {
    signInTab: string;
    createTab: string;
    accountTypeLabel: string;
    patientOption: string;
    caregiverOption: string;
    identifierLabel: string;
    identifierPlaceholder: string;
    fullNameLabel: string;
    fullNamePlaceholder: string;
    emailLabel: string;
    emailPlaceholder: string;
    phoneLabel: string;
    phoneOptional: string;
    phonePlaceholder: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    passwordHint: string;
    forgotPassword: string;
    signInCta: string;
    signingInCta: string;
    createCta: string;
    creatingCta: string;
    orDivider: string;
    errMissingCreds: string;
    errShortName: string;
    errContactRequired: string;
    errInvalidPhone: string;
    errShortPassword: string;
    errAcceptTerms: string;
    errInvalidCreds: string;
    errUseStaffPortal: string;
    openStaffPortalCta: string;
    errLocked: string;
    errEmailExists: string;
    errPhoneExists: string;
    showPasswordAria: string;
    hidePasswordAria: string;
  }
> = {
  en: {
    signInTab: "Sign In",
    createTab: "Create Account",
    accountTypeLabel: "Account type",
    patientOption: "Patient",
    caregiverOption: "Family Caregiver",
    identifierLabel: "Email or Mobile Phone",
    identifierPlaceholder: "name@example.com or +212 6 12 34 56 78",
    fullNameLabel: "Full Name",
    fullNamePlaceholder: "e.g. Salma El Fassi",
    emailLabel: "Email Address",
    emailPlaceholder: "you@example.com",
    phoneLabel: "Mobile Phone",
    phoneOptional: "(optional)",
    phonePlaceholder: "+212 6 12 34 56 78",
    passwordLabel: "Password",
    passwordPlaceholder: "Enter your password",
    passwordHint: "At least 8 characters.",
    forgotPassword: "Forgot password?",
    signInCta: "Sign In",
    signingInCta: "Signing in...",
    createCta: "Create Account",
    creatingCta: "Creating account...",
    orDivider: "or continue with",
    errMissingCreds: "Enter your email or phone number and password.",
    errShortName: "Enter your full name (at least 2 characters).",
    errContactRequired: "Enter an email address or a valid mobile phone number.",
    errInvalidPhone: "Enter a valid phone number (e.g. +212 6 12 34 56 78).",
    errShortPassword: "Password must be at least 8 characters.",
    errAcceptTerms: "Please accept the Privacy Policy (CNDP Law 09-08) to continue.",
    errInvalidCreds: "Incorrect email/phone or password. Please check and try again.",
    errUseStaffPortal:
      "This is a medical staff account. Please sign in on MediSync Pro.",
    openStaffPortalCta: "Open MediSync Pro",
    errLocked: "Too many failed attempts. Wait 15 minutes or reset your password.",
    errEmailExists: "An account with this email already exists. Try signing in instead.",
    errPhoneExists: "An account with this phone number already exists. Try signing in.",
    showPasswordAria: "Show password",
    hidePasswordAria: "Hide password",
  },
  fr: {
    signInTab: "Connexion",
    createTab: "Créer un compte",
    accountTypeLabel: "Type de compte",
    patientOption: "Patient",
    caregiverOption: "Proche / Aidant",
    identifierLabel: "E-mail ou téléphone",
    identifierPlaceholder: "nom@exemple.com ou +212 6 12 34 56 78",
    fullNameLabel: "Nom complet",
    fullNamePlaceholder: "ex : Salma El Fassi",
    emailLabel: "Adresse e-mail",
    emailPlaceholder: "vous@exemple.com",
    phoneLabel: "Téléphone mobile",
    phoneOptional: "(facultatif)",
    phonePlaceholder: "+212 6 12 34 56 78",
    passwordLabel: "Mot de passe",
    passwordPlaceholder: "Votre mot de passe",
    passwordHint: "Au moins 8 caractères.",
    forgotPassword: "Mot de passe oublié ?",
    signInCta: "Se connecter",
    signingInCta: "Connexion...",
    createCta: "Créer mon compte",
    creatingCta: "Création...",
    orDivider: "ou continuer avec",
    errMissingCreds: "Saisissez votre e-mail ou téléphone ainsi que votre mot de passe.",
    errShortName: "Saisissez votre nom complet (au moins 2 caractères).",
    errContactRequired: "Saisissez une adresse e-mail ou un numéro de téléphone.",
    errInvalidPhone: "Numéro invalide (ex : +212 6 12 34 56 78).",
    errShortPassword: "Le mot de passe doit contenir au moins 8 caractères.",
    errAcceptTerms: "Veuillez accepter la politique CNDP Loi 09-08 pour continuer.",
    errInvalidCreds: "Identifiant ou mot de passe incorrect. Veuillez réessayer.",
    errUseStaffPortal:
      "Ce compte est un compte professionnel. Connectez-vous sur MediSync Pro.",
    openStaffPortalCta: "Ouvrir MediSync Pro",
    errLocked: "Trop de tentatives. Patientez 15 minutes ou réinitialisez le mot de passe.",
    errEmailExists: "Cet e-mail est déjà enregistré. Essayez de vous connecter.",
    errPhoneExists: "Ce numéro est déjà enregistré. Essayez de vous connecter.",
    showPasswordAria: "Afficher le mot de passe",
    hidePasswordAria: "Masquer le mot de passe",
  },
  ar: {
    signInTab: "تسجيل الدخول",
    createTab: "إنشاء حساب",
    accountTypeLabel: "نوع الحساب",
    patientOption: "مريض",
    caregiverOption: "مرافق عائلي",
    identifierLabel: "البريد الإلكتروني أو الهاتف",
    identifierPlaceholder: "name@example.com أو 67 45 23 61 6 212+",
    fullNameLabel: "الاسم الكامل",
    fullNamePlaceholder: "مثال: سلمى الفاسي",
    emailLabel: "البريد الإلكتروني",
    emailPlaceholder: "you@example.com",
    phoneLabel: "رقم الهاتف المحمول",
    phoneOptional: "(اختياري)",
    phonePlaceholder: "+212 6 12 34 56 78",
    passwordLabel: "كلمة المرور",
    passwordPlaceholder: "أدخل كلمة المرور",
    passwordHint: "8 أحرف على الأقل.",
    forgotPassword: "نسيت كلمة المرور؟",
    signInCta: "تسجيل الدخول",
    signingInCta: "جاري الدخول...",
    createCta: "إنشاء الحساب",
    creatingCta: "جاري الإنشاء...",
    orDivider: "أو المتابعة عبر",
    errMissingCreds: "يرجى إدخال البريد الإلكتروني أو الهاتف وكلمة المرور.",
    errShortName: "يرجى إدخال الاسم الكامل (حرفان على الأقل).",
    errContactRequired: "أدخل البريد الإلكتروني أو رقم هاتف صحيح.",
    errInvalidPhone: "أدخل رقم هاتف صحيح (مثال: +212 6 12 34 56 78).",
    errShortPassword: "يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.",
    errAcceptTerms: "يرجى الموافقة على سياسة الخصوصية (قانون CNDP 09-08).",
    errInvalidCreds: "البريد/الهاتف أو كلمة المرور غير صحيحة. حاول مرة أخرى.",
    errUseStaffPortal:
      "هذا حساب مهني صحي. يرجى تسجيل الدخول عبر بوابة MediSync Pro.",
    openStaffPortalCta: "فتح MediSync Pro",
    errLocked: "محاولات كثيرة فاشلة. انتظر 15 دقيقة أو استعد كلمة المرور.",
    errEmailExists: "هذا البريد الإلكتروني مسجل بالفعل. جرّب تسجيل الدخول.",
    errPhoneExists: "رقم الهاتف مسجل بالفعل. جرّب تسجيل الدخول.",
    showPasswordAria: "إظهار كلمة المرور",
    hidePasswordAria: "إخفاء كلمة المرور",
  },
};

export function PatientAuthPanel({
  apiBaseUrl,
  busy,
  setBusy,
  onAuthenticated,
  onStatusMessage,
  onSwitchToRecovery,
}: PatientAuthPanelProps) {
  const { locale, isRtl } = useLocale();
  const copy = PORTAL_COPY[locale];
  const msg = copy.messages;
  const ui = AUTH_COPY[locale] ?? AUTH_COPY.en;

  const [mode, setMode] = useState<"signin" | "register">("signin");
  const [patientRole, setPatientRole] = useState<PatientEasyRole>("PATIENT");
  const [identifier, setIdentifier] = useState("");
  const [fullName, setFullName] = useState("");
  const [emailAddress, setEmailAddress] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [suggestProLink, setSuggestProLink] = useState(false);

  const countryCode = ACTIVE_COUNTRY_CODE;
  const hasGoogleOAuth = Boolean(
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim(),
  );

  function clearError() {
    if (formError) setFormError(null);
    if (suggestProLink) setSuggestProLink(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearError();

    if (mode === "signin") {
      const trimmedId = identifier.trim();
      if (!trimmedId || !password) {
        setFormError(ui.errMissingCreds);
        return;
      }

      setBusy(true);
      const res = await loginUser(apiBaseUrl, {
        identifier: trimmedId,
        password,
        portalTrack: "PATIENT",
      });
      setBusy(false);

      if (!res.ok) {
        if (res.error === "USE_STAFF_PORTAL") {
          setFormError(ui.errUseStaffPortal);
          setSuggestProLink(true);
        } else if (res.status === 429 || res.error === "LOGIN_LOCKED_TEMPORARILY") {
          setFormError(ui.errLocked);
        } else if (res.status === 401 || res.error === "INVALID_CREDENTIALS") {
          setFormError(ui.errInvalidCreds);
        } else {
          setFormError(msg.signInRejected(res.error));
        }
        return;
      }

      await onAuthenticated(
        res.data,
        msg.signedInPatientMsg(res.data.user.fullName),
      );
      return;
    }

    // Registration validation
    const trimmedName = fullName.trim();
    const trimmedEmail = emailAddress.trim();
    const trimmedPhone = phoneNumber.trim();

    if (trimmedName.length < 2) {
      setFormError(ui.errShortName);
      return;
    }
    if (!trimmedEmail && !trimmedPhone) {
      setFormError(ui.errContactRequired);
      return;
    }
    if (trimmedPhone && !PHONE_NUMBER_REGEX.test(trimmedPhone)) {
      setFormError(ui.errInvalidPhone);
      return;
    }
    if (password.length < 8) {
      setFormError(ui.errShortPassword);
      return;
    }
    if (!acceptedTerms) {
      setFormError(ui.errAcceptTerms);
      return;
    }

    setBusy(true);
    const res = await registerUser(apiBaseUrl, {
      ...(trimmedEmail ? { email: trimmedEmail } : {}),
      ...(trimmedPhone ? { phone: trimmedPhone } : {}),
      password,
      fullName: trimmedName,
      role: patientRole,
      countryCode,
      acceptedTerms: true,
      consentVersion: "2026-11",
    });
    setBusy(false);

    if (!res.ok) {
      if (res.error === "EMAIL_ALREADY_REGISTERED") {
        setFormError(ui.errEmailExists);
      } else if (res.error === "PHONE_ALREADY_REGISTERED") {
        setFormError(ui.errPhoneExists);
      } else {
        setFormError(msg.patientRegisterFailed(res.error));
      }
      return;
    }

    await onAuthenticated(
      res.data,
      msg.patientReadyMsg(res.data.user.fullName, res.data.user.countryCode),
    );
  }

  async function handleGoogleCredential(idToken: string) {
    clearError();
    if (mode === "register" && !acceptedTerms) {
      setFormError(ui.errAcceptTerms);
      return;
    }
    setBusy(true);
    const res = await authenticateWithGoogle(apiBaseUrl, {
      idToken,
      countryCode,
      role: patientRole,
    });
    setBusy(false);

    if (!res.ok) {
      const errText = msg.googleFailed(res.error);
      setFormError(errText);
      onStatusMessage({ tone: "error", text: errText });
      return;
    }

    await onAuthenticated(
      res.data,
      msg.signedInGoogleMsg(res.data.user.fullName),
    );
  }

  return (
    <div dir={isRtl ? "rtl" : "ltr"} className="space-y-5">
      {/* Clean 2-Mode Segmented Switcher: Sign In | Create Account */}
      <div
        role="tablist"
        aria-label={ui.signInTab}
        className="grid grid-cols-2 rounded-full bg-slate-100/90 p-1 ring-1 ring-slate-900/[0.05]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "signin"}
          aria-controls="patient-auth-form"
          onClick={() => {
            setMode("signin");
            clearError();
          }}
          className={`h-9 rounded-full text-xs font-semibold transition ${
            mode === "signin"
              ? "bg-[#0B192C] text-white shadow-2xs"
              : "text-slate-600 hover:text-[#0B192C]"
          }`}
        >
          {ui.signInTab}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "register"}
          aria-controls="patient-auth-form"
          onClick={() => {
            setMode("register");
            clearError();
          }}
          className={`h-9 rounded-full text-xs font-semibold transition ${
            mode === "register"
              ? "bg-[#0B192C] text-white shadow-2xs"
              : "text-slate-600 hover:text-[#0B192C]"
          }`}
        >
          {ui.createTab}
        </button>
      </div>

      {/* Inline Form Error Alert */}
      {formError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50/90 px-3.5 py-2.5 text-xs font-medium text-rose-800"
        >
          <span className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{formError}</span>
          </span>
          {suggestProLink ? (
            <Link
              href="/pro"
              className="inline-flex items-center gap-1 rounded-full bg-[#0B192C] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#172A45]"
            >
              <span>{ui.openStaffPortalCta}</span>
              <ArrowRight className="h-3 w-3 rtl:rotate-180" aria-hidden="true" />
            </Link>
          ) : null}
        </div>
      ) : null}

      <form id="patient-auth-form" onSubmit={handleSubmit} noValidate className="space-y-4">
        {mode === "register" ? (
          <>
            {/* Role Toggle: Patient | Family Caregiver */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-600">
                {ui.accountTypeLabel}
              </span>
              <div className="inline-flex rounded-full bg-slate-100/90 p-0.5 ring-1 ring-slate-900/[0.05]">
                {(
                  [
                    { value: "PATIENT" as const, label: ui.patientOption },
                    { value: "CAREGIVER" as const, label: ui.caregiverOption },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={patientRole === opt.value}
                    onClick={() => setPatientRole(opt.value)}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                      patientRole === opt.value
                        ? "bg-[#0B192C] text-white shadow-2xs"
                        : "text-slate-600 hover:text-[#0B192C]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="auth-full-name"
                className="block text-xs font-semibold text-[#0B192C]"
              >
                {ui.fullNameLabel}
              </label>
              <div className="relative mt-1.5">
                <User
                  className="pointer-events-none absolute start-3.5 top-3 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="auth-full-name"
                  type="text"
                  required
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    clearError();
                  }}
                  placeholder={ui.fullNamePlaceholder}
                  className="h-11 w-full rounded-xl border border-slate-200/85 bg-[#FAFBFD] ps-10 pe-3.5 text-sm text-[#0B192C] placeholder:text-slate-400 transition hover:border-slate-300 focus:border-[#0B192C]/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/[0.06]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="auth-register-email"
                  className="block text-xs font-semibold text-[#0B192C]"
                >
                  {ui.emailLabel}
                </label>
                <div className="relative mt-1.5">
                  <Mail
                    className="pointer-events-none absolute start-3.5 top-3 h-4 w-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-register-email"
                    type="email"
                    dir="ltr"
                    autoComplete="email"
                    value={emailAddress}
                    onChange={(e) => {
                      setEmailAddress(e.target.value);
                      clearError();
                    }}
                    placeholder={ui.emailPlaceholder}
                    className="h-11 w-full rounded-xl border border-slate-200/85 bg-[#FAFBFD] ps-10 pe-3.5 text-sm text-[#0B192C] placeholder:text-slate-400 transition hover:border-slate-300 focus:border-[#0B192C]/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/[0.06]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="auth-register-phone"
                  className="block text-xs font-semibold text-[#0B192C]"
                >
                  {ui.phoneLabel}{" "}
                  <span className="font-normal text-slate-400">
                    {ui.phoneOptional}
                  </span>
                </label>
                <div className="relative mt-1.5">
                  <Phone
                    className="pointer-events-none absolute start-3.5 top-3 h-4 w-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-register-phone"
                    type="tel"
                    dir="ltr"
                    autoComplete="tel"
                    value={phoneNumber}
                    onChange={(e) => {
                      setPhoneNumber(e.target.value);
                      clearError();
                    }}
                    placeholder={ui.phonePlaceholder}
                    className="h-11 w-full rounded-xl border border-slate-200/85 bg-[#FAFBFD] ps-10 pe-3.5 font-mono-tabular text-sm text-[#0B192C] placeholder:text-slate-400 transition hover:border-slate-300 focus:border-[#0B192C]/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/[0.06]"
                  />
                </div>
              </div>
            </div>
          </>
        ) : (
          <div>
            <label
              htmlFor="auth-identifier"
              className="block text-xs font-semibold text-[#0B192C]"
            >
              {ui.identifierLabel}
            </label>
            <div className="relative mt-1.5">
              <Mail
                className="pointer-events-none absolute start-3.5 top-3 h-4 w-4 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="auth-identifier"
                type="text"
                dir="ltr"
                required
                autoComplete="username"
                value={identifier}
                onChange={(e) => {
                  setIdentifier(e.target.value);
                  clearError();
                }}
                placeholder={ui.identifierPlaceholder}
                className="h-11 w-full rounded-xl border border-slate-200/85 bg-[#FAFBFD] ps-10 pe-3.5 text-sm text-[#0B192C] placeholder:text-slate-400 transition hover:border-slate-300 focus:border-[#0B192C]/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/[0.06]"
              />
            </div>
          </div>
        )}

        <div>
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="auth-password"
              className="block text-xs font-semibold text-[#0B192C]"
            >
              {ui.passwordLabel}
            </label>
            {mode === "signin" ? (
              <button
                type="button"
                onClick={onSwitchToRecovery}
                className="text-xs font-medium text-slate-500 transition hover:text-[#0B192C] hover:underline"
              >
                {ui.forgotPassword}
              </button>
            ) : (
              <span className="text-[11px] text-slate-400">
                {ui.passwordHint}
              </span>
            )}
          </div>
          <div className="relative mt-1.5">
            <Lock
              className="pointer-events-none absolute start-3.5 top-3 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="auth-password"
              type={showPassword ? "text" : "password"}
              required
              autoComplete={
                mode === "signin" ? "current-password" : "new-password"
              }
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                clearError();
              }}
              placeholder={ui.passwordPlaceholder}
              className="h-11 w-full rounded-xl border border-slate-200/85 bg-[#FAFBFD] ps-10 pe-11 text-sm text-[#0B192C] placeholder:text-slate-400 transition hover:border-slate-300 focus:border-[#0B192C]/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/[0.06]"
            />
            <button
              type="button"
              aria-label={
                showPassword ? ui.hidePasswordAria : ui.showPasswordAria
              }
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute end-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-[#0B192C]"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {mode === "register" ? (
          <PrivacyConsentCheckbox
            id="patient-register-consent"
            checked={acceptedTerms}
            onChange={(checked) => {
              setAcceptedTerms(checked);
              clearError();
            }}
          />
        ) : null}

        <button
          type="submit"
          disabled={busy}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#0B192C] px-5 text-sm font-semibold text-white shadow-[0_10px_24px_-12px_rgba(11,25,44,0.45)] transition hover:bg-[#172A45] active:scale-[0.99] disabled:opacity-50"
        >
          <span>
            {busy
              ? mode === "signin"
                ? ui.signingInCta
                : ui.creatingCta
              : mode === "signin"
                ? ui.signInCta
                : ui.createCta}
          </span>
          <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
        </button>
      </form>

      {hasGoogleOAuth ? (
        <div className="space-y-3 pt-1">
          <div className="flex items-center gap-3">
            <span className="h-px flex-1 bg-slate-200/80" aria-hidden="true" />
            <span className="text-[11px] font-medium text-slate-400">
              {ui.orDivider}
            </span>
            <span className="h-px flex-1 bg-slate-200/80" aria-hidden="true" />
          </div>
          <GoogleSignInButton
            disabled={busy}
            onCredential={handleGoogleCredential}
          />
        </div>
      ) : null}
    </div>
  );
}
