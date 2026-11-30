"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import type { AuthenticatedUser } from "@medisync/contracts";
import { UserCheck } from "lucide-react";
import { useLocale } from "../i18n/locale-store";

export interface WorkspaceHeaderProps {
  title: string;
  countryCode: string;
  countryName: string;
  currencyCode: string;
  emergencyHotline?: string;
  prefixMeta?: ReactNode;
  extraMeta?: ReactNode;
  user?: AuthenticatedUser | null;
  guestLabel?: string;
  hideGuestSignIn?: boolean;
  portalHref?: string;
  onSignOut?: () => void;
  actions?: ReactNode;
}

/**
 * Clean, metadata-free ceramic page header.
 * Strips region/currency/hotline strings in favor of a calm status indicator, crisp title, and actions.
 */
export function WorkspaceHeader({
  title,
  user,
  guestLabel,
  hideGuestSignIn = false,
  portalHref,
  actions,
}: WorkspaceHeaderProps) {
  const { locale, isRtl } = useLocale();
  const isStaff =
    user !== null &&
    user !== undefined &&
    user.role !== "PATIENT" &&
    user.role !== "CAREGIVER";
  const resolvedPortalHref = portalHref ?? (isStaff ? "/pro" : "/portal");
  const isPending =
    Boolean(user) &&
    (user!.accountStatus === "PENDING_APPROVAL" ||
      (isStaff && user!.role !== "OPS_ADMIN" && !user!.credentialVerified));

  const labels =
    locale === "ar"
      ? { signIn: "دخول", pending: "قيد المراجعة" }
      : locale === "fr"
        ? { signIn: "Connexion", pending: "Validation en cours" }
        : { signIn: "Sign In", pending: "Pending Review" };

  const hasRightCluster =
    Boolean(actions) ||
    isPending ||
    (!user && !hideGuestSignIn);

  return (
    <section
      dir={isRtl ? "rtl" : "ltr"}
      aria-label={title}
      className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-3"
    >
      <div className="flex min-w-[200px] flex-1 items-center gap-2.5">
        <span
          aria-hidden="true"
          className={`h-2 w-2 shrink-0 rounded-full ${
            isPending ? "bg-amber-500" : "bg-emerald-500"
          }`}
        />
        <h1
          title={title}
          className="font-editorial text-lg font-bold leading-snug tracking-[-0.02em] text-[#0B192C] sm:text-xl"
        >
          {title}
        </h1>
      </div>

      {hasRightCluster ? (
        <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
          {actions}

          {isPending ? (
            <Link
              href={resolvedPortalHref}
              title={labels.pending}
              aria-label={labels.pending}
              className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full border border-amber-200 bg-amber-50 px-2.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden="true" />
              <span>{labels.pending}</span>
            </Link>
          ) : null}

          {!user && !hideGuestSignIn ? (
            <Link
              href={resolvedPortalHref}
              title={guestLabel ?? labels.signIn}
              aria-label={guestLabel ?? labels.signIn}
              className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#0B192C] px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-[#172A45] active:scale-[0.98]"
            >
              <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{guestLabel ?? labels.signIn}</span>
            </Link>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
