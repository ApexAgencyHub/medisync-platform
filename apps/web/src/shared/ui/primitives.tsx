"use client";

import Link from "next/link";
import type {
  ButtonHTMLAttributes,
  ComponentPropsWithoutRef,
  InputHTMLAttributes,
  ReactNode,
  TextareaHTMLAttributes,
} from "react";
import type { AuthResponse } from "@medisync/contracts";
import { LogOut, RefreshCw, UserCheck } from "lucide-react";
import { useLocale } from "../i18n/locale-store";
import { EntityAvatar } from "./EntityAvatar";

export { UiSelect, type UiSelectProps } from "./UiSelect";
export {
  ToastProvider,
  useToast,
  useToastSetter,
  type ToastInput,
  type ToastTone,
} from "./ToastProvider";
export { WorkspaceHeader, type WorkspaceHeaderProps } from "./WorkspaceHeader";

export type UiButtonVariant =
  | "primary"
  | "obsidian"
  | "phosphor"
  | "secondary"
  | "outline"
  | "chassis"
  | "danger"
  | "ghost"
  | "soft";
export type UiButtonSize = "sm" | "md" | "lg";

const BUTTON_VARIANTS: Record<UiButtonVariant, string> = {
  primary:
    "bg-[#0B192C] text-white border border-[#0B192C] shadow-[0_6px_16px_-8px_rgba(11,25,44,0.28)] hover:bg-[#172A45]",
  obsidian:
    "bg-[#0B192C] text-white border border-[#0B192C] hover:bg-[#172A45]",
  phosphor:
    "bg-[#0066CC] text-white border border-[#0058B0] shadow-[0_6px_16px_-6px_rgba(0,102,204,0.35)] hover:bg-[#0B192C]",
  secondary:
    "border border-slate-200/85 bg-slate-100 text-[#0B192C] hover:bg-slate-200/80",
  outline:
    "border border-slate-200/85 bg-white text-[#0B192C] hover:border-slate-300 hover:bg-slate-50",
  chassis:
    "border border-slate-200/85 bg-white text-[#0B192C] hover:border-slate-300 hover:bg-slate-50",
  danger:
    "bg-[#DC2626] text-white border border-[#B91C1C] hover:bg-[#B91C1C]",
  ghost:
    "text-slate-600 border border-transparent hover:bg-slate-100 hover:text-[#0B192C]",
  soft: "border border-slate-200/80 bg-[#FAFBFD] text-[#0B192C] hover:bg-slate-100",
};

const BUTTON_SIZES: Record<UiButtonSize, string> = {
  sm: "min-h-[34px] px-3 py-1.5 text-xs",
  md: "min-h-[38px] px-4 py-2 text-[13px]",
  lg: "min-h-[42px] px-5 py-2 text-sm",
};

function buttonClassNames({
  variant = "primary",
  size = "md",
  pill = false,
  className = "",
}: {
  variant?: UiButtonVariant | undefined;
  size?: UiButtonSize | undefined;
  pill?: boolean | undefined;
  className?: string | undefined;
}) {
  return `inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${pill ? "rounded-full" : "rounded-xl"} font-semibold tracking-[-0.01em] transition-[background-color,border-color,color,box-shadow,transform] duration-150 active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B192C]/20 disabled:pointer-events-none disabled:opacity-50 ${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]} ${className}`;
}

interface UiButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: UiButtonVariant;
  size?: UiButtonSize;
  pill?: boolean;
}

export function UiButton({
  variant = "primary",
  size = "md",
  pill = false,
  type = "button",
  className = "",
  ...rest
}: UiButtonProps) {
  return (
    <button
      type={type}
      className={buttonClassNames({ variant, size, pill, className })}
      {...rest}
    />
  );
}

interface UiLinkButtonProps extends ComponentPropsWithoutRef<typeof Link> {
  variant?: UiButtonVariant;
  size?: UiButtonSize;
  pill?: boolean;
}

export function UiLinkButton({
  variant = "primary",
  size = "md",
  pill = false,
  className = "",
  ...rest
}: UiLinkButtonProps) {
  return (
    <Link
      className={buttonClassNames({ variant, size, pill, className })}
      {...rest}
    />
  );
}

export function UiInput({
  className = "",
  ...rest
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`h-10 w-full rounded-xl border border-slate-200/85 bg-[#FAFBFD] px-3.5 text-sm text-[#0B192C] placeholder:text-slate-400 transition-colors hover:border-slate-300 focus:border-[#0B192C]/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/[0.06] disabled:bg-slate-100 disabled:text-slate-400 ${className}`}
      {...rest}
    />
  );
}

export function UiTextarea({
  className = "",
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={`min-h-[84px] w-full rounded-xl border border-slate-200/85 bg-[#FAFBFD] px-3.5 py-2.5 text-sm text-[#0B192C] placeholder:text-slate-400 transition-colors hover:border-slate-300 focus:border-[#0B192C]/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/[0.06] disabled:bg-slate-100 disabled:text-slate-400 ${className}`}
      {...rest}
    />
  );
}

interface UiSwitchProps {
  id?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  caption?: string;
  disabled?: boolean;
}

export function UiSwitch({
  id,
  checked,
  onChange,
  label,
  caption,
  disabled = false,
}: UiSwitchProps) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="inline-flex min-h-[38px] items-center gap-2.5 rounded-xl border border-slate-200/85 bg-white px-3 py-1.5 text-start transition-colors hover:border-slate-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B192C]/20 disabled:opacity-50"
    >
      <span
        aria-hidden="true"
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
          checked ? "bg-[#0B192C]" : "bg-slate-200"
        }`}
      >
        <span
          className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
            checked ? "translate-x-4 rtl:-translate-x-4" : "translate-x-0"
          }`}
        />
      </span>
      <span className="min-w-0">
        <span className="block whitespace-nowrap text-xs font-semibold text-[#0B192C]">
          {label}
        </span>
        {caption ? (
          <span className="block text-[11px] text-slate-500">{caption}</span>
        ) : null}
      </span>
    </button>
  );
}

export type UiBadgeTone = "teal" | "emerald" | "amber" | "red" | "slate";

const BADGE_TONES: Record<UiBadgeTone, string> = {
  teal: "border border-sky-200/80 bg-sky-50 text-[#0B192C]",
  emerald: "border border-emerald-200/80 bg-emerald-50 text-emerald-800",
  amber: "border border-amber-200/80 bg-amber-50 text-amber-800",
  red: "border border-rose-200/80 bg-rose-50 text-rose-700",
  slate: "border border-slate-200/80 bg-slate-50 text-slate-600",
};

export function UiBadge({
  tone = "slate",
  children,
  className = "",
}: {
  tone?: UiBadgeTone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex max-w-full items-center gap-1 truncate rounded-full px-2 py-0.5 text-[11px] font-medium ${BADGE_TONES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function SectionCard({
  title,
  actions,
  children,
  className = "",
}: {
  title?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-2xl bg-white p-4 ring-1 ring-slate-900/[0.06] shadow-[0_2px_16px_-8px_rgba(11,25,44,0.06)] sm:p-5 ${className}`}
    >
      {title || actions ? (
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          {title ? (
            <h2 className="font-editorial text-[15px] font-bold tracking-[-0.015em] text-[#0B192C]">
              {title}
            </h2>
          ) : (
            <span />
          )}
          {actions}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export interface StatStripItem {
  label: string;
  value: string;
  detail?: string | undefined;
  tone?: "neutral" | "emerald" | "amber" | "crimson" | undefined;
}

export function StatStrip({
  items,
  ariaLabel,
  columns = 4,
}: {
  items: readonly StatStripItem[];
  ariaLabel?: string;
  columns?: 2 | 3 | 4;
}) {
  const colClass =
    columns === 2
      ? "grid-cols-2"
      : columns === 3
        ? "grid-cols-1 sm:grid-cols-3"
        : "grid-cols-2 md:grid-cols-4";

  return (
    <section
      aria-label={ariaLabel}
      className={`grid gap-2.5 sm:gap-3 ${colClass}`}
    >
      {items.map((item) => {
        const valueColor =
          item.tone === "emerald"
            ? "text-emerald-700"
            : item.tone === "amber"
              ? "text-amber-700"
              : item.tone === "crimson"
                ? "text-[#DC2626]"
                : "text-[#0B192C]";
        const dotColor =
          item.tone === "emerald"
            ? "bg-emerald-500"
            : item.tone === "amber"
              ? "bg-amber-500"
              : item.tone === "crimson"
                ? "bg-[#DC2626]"
                : "bg-[#0B192C]";

        return (
          <article
            key={item.label}
            className="flex flex-col justify-between rounded-2xl bg-white px-4 py-3 ring-1 ring-slate-900/[0.06] shadow-[0_2px_12px_-6px_rgba(11,25,44,0.06)]"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-[11px] font-medium text-slate-500">
                {item.label}
              </p>
              <span
                aria-hidden="true"
                className={`h-2 w-2 shrink-0 rounded-full ${dotColor}`}
              />
            </div>
            <p
              dir="ltr"
              className={`mt-2 font-editorial font-mono-tabular text-xl font-bold leading-none tracking-tight sm:text-2xl ${valueColor}`}
            >
              {item.value}
            </p>
            {item.detail ? (
              <p className="mt-1 truncate text-[11px] text-slate-400">
                {item.detail}
              </p>
            ) : null}
          </article>
        );
      })}
    </section>
  );
}

export function KpiMetricTile({
  label,
  value,
  detail,
  tone = "neutral",
}: StatStripItem) {
  const valueColor =
    tone === "emerald"
      ? "text-emerald-700"
      : tone === "amber"
        ? "text-amber-700"
        : tone === "crimson"
          ? "text-[#DC2626]"
          : "text-[#0B192C]";

  return (
    <article className="rounded-2xl bg-white px-4 py-3 ring-1 ring-slate-900/[0.06] shadow-[0_2px_12px_-6px_rgba(11,25,44,0.06)]">
      <p className="truncate text-[11px] font-medium text-slate-500">
        {label}
      </p>
      <p
        dir="ltr"
        className={`mt-2 font-editorial font-mono-tabular text-xl font-bold leading-none tracking-tight sm:text-2xl ${valueColor}`}
      >
        {value}
      </p>
      {detail ? (
        <p className="mt-1 truncate text-[11px] text-slate-400">{detail}</p>
      ) : null}
    </article>
  );
}

export interface UiTabItem<T extends string = string> {
  id: T;
  label: string;
  icon?: ReactNode;
}

export function UiTabBar<T extends string>({
  tabs,
  activeTab,
  onSelect,
  ariaLabel,
  className = "",
}: {
  tabs: readonly UiTabItem<T>[];
  activeTab: T;
  onSelect: (id: T) => void;
  ariaLabel: string;
  className?: string;
}) {
  return (
    <div className={`relative max-w-full ${className}`}>
      <div
        role="tablist"
        aria-label={ariaLabel}
        className="atlas-no-scrollbar flex max-w-full snap-x snap-mandatory items-center gap-1 overflow-x-auto rounded-2xl border border-slate-200/85 bg-[#FAFBFD] p-1 pe-6 shadow-2xs lg:flex-wrap lg:overflow-visible lg:pe-1"
      >
        {tabs.map((tab) => {
          const selected = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              role="tab"
              type="button"
              aria-selected={selected}
              onClick={() => onSelect(tab.id)}
              className={
                selected
                  ? "inline-flex min-h-[34px] shrink-0 snap-start items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#0B192C] px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition-transform duration-100 hover:bg-[#172A45] active:scale-[0.97]"
                  : "inline-flex min-h-[34px] shrink-0 snap-start items-center gap-1.5 whitespace-nowrap rounded-xl bg-transparent px-3 py-1.5 text-xs font-medium text-slate-600 transition-transform duration-100 hover:bg-white hover:text-[#0B192C] active:scale-[0.97]"
              }
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function SessionAccountBar({
  session,
  onSignOut,
  portalHref,
  prompt,
}: {
  session: AuthResponse | null;
  onSignOut?: () => void;
  portalHref?: string;
  prompt?: string;
}) {
  const { locale, isRtl } = useLocale();
  const resolvedPortalHref =
    portalHref ??
    (session &&
    session.user.role !== "PATIENT" &&
    session.user.role !== "CAREGIVER"
      ? "/pro"
      : "/portal");
  const labels =
    locale === "ar"
      ? {
          defaultPrompt: "سجّل الدخول للمتابعة",
          signInPortal: "دخول",
          pendingVerify: "قيد المراجعة",
          switchAccount: "تبديل الحساب",
          signOut: "خروج",
        }
      : locale === "fr"
        ? {
            defaultPrompt: "Connectez-vous pour continuer",
            signInPortal: "Connexion",
            pendingVerify: "En attente",
            switchAccount: "Changer de compte",
            signOut: "Déconnexion",
          }
        : {
            defaultPrompt: "Sign in to continue",
            signInPortal: "Sign In",
            pendingVerify: "Pending",
            switchAccount: "Switch Account",
            signOut: "Sign Out",
          };
  const resolvedPrompt = prompt ?? labels.defaultPrompt;

  if (!session) {
    return (
      <div
        dir={isRtl ? "rtl" : "ltr"}
        className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl bg-white px-4 py-2.5 ring-1 ring-slate-900/[0.06]"
      >
        <div className="flex min-w-0 items-center gap-2 text-xs text-slate-600">
          <UserCheck className="h-4 w-4 shrink-0 text-[#0B192C]" aria-hidden="true" />
          <span className="truncate">{resolvedPrompt}</span>
        </div>
        <Link
          href={resolvedPortalHref}
          className="inline-flex h-8 shrink-0 items-center rounded-full bg-[#0B192C] px-4 text-xs font-semibold text-white transition hover:bg-[#172A45]"
        >
          {labels.signInPortal}
        </Link>
      </div>
    );
  }

  const isPendingStaff =
    session.user.accountStatus === "PENDING_APPROVAL" ||
    (session.user.role !== "PATIENT" &&
      session.user.role !== "CAREGIVER" &&
      session.user.role !== "OPS_ADMIN" &&
      !session.user.credentialVerified);

  return (
    <div
      dir={isRtl ? "rtl" : "ltr"}
      className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-2.5 ring-1 ${
        isPendingStaff
          ? "bg-amber-50/70 ring-amber-200"
          : "bg-white ring-slate-900/[0.06]"
      }`}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <EntityAvatar
          name={session.user.fullName}
          role={session.user.role}
          avatarUrl={session.user.avatarUrl}
          size="xs"
        />
        <div className="flex min-w-0 items-center gap-2">
          <p className="truncate text-xs font-bold text-[#0B192C]">
            <bdi dir="auto">{session.user.fullName}</bdi>
          </p>
          <span
            aria-hidden="true"
            className={`h-2 w-2 shrink-0 rounded-full ${
              isPendingStaff ? "bg-amber-500" : "bg-emerald-500"
            }`}
          />
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <Link
          href={resolvedPortalHref}
          aria-label={labels.switchAccount}
          title={labels.switchAccount}
          className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200/85 bg-[#FAFBFD] text-slate-600 hover:border-slate-300 hover:text-[#0B192C]"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
        {onSignOut ? (
          <button
            type="button"
            onClick={onSignOut}
            aria-label={labels.signOut}
            title={labels.signOut}
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200/85 bg-white text-slate-600 hover:border-rose-300 hover:bg-rose-50 hover:text-[#DC2626]"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function formatPractitionerDisplayName(
  name: string,
  specialty?: string,
): string {
  const clean = name.trim();
  if (!clean) {
    return "Practitioner";
  }
  if (specialty && /nursing|infirmier|nurse/i.test(specialty)) {
    return clean;
  }
  return /^dr\.?(?=\s|$)/i.test(clean) ? clean : `Dr. ${clean}`;
}
