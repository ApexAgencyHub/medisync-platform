"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { AuthenticatedUser } from "@medisync/contracts";
import {
  getAllowedMenuRoutes,
  isConsumerUserOrGuest,
} from "../auth/role-capabilities";
import {
  readStoredSession,
  SESSION_CHANGE_EVENT,
} from "../auth/session-storage";
import { formatRoleLabel } from "../i18n/human-labels";
import { useLocale } from "../i18n/locale-store";
import { ATLAS_NAV_ITEMS, type AppRouteKey } from "./AppHeader";
import { isPendingStaffVerification } from "./VerificationGateNotice";

/**
 * Pure Ceramic Permanent 64px Icon-Only Medical Navigation Rail.
 * Zero label bloat on desktop — clean tooltips & screen-reader labels only.
 */
export function ClinicalOsRail({
  activeRoute,
}: {
  activeRoute: AppRouteKey;
}) {
  const { locale, t } = useLocale();
  const [sessionUser, setSessionUser] = useState<AuthenticatedUser | null>(
    null,
  );

  useEffect(() => {
    const sync = () => setSessionUser(readStoredSession()?.user ?? null);
    sync();
    window.addEventListener(SESSION_CHANGE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(SESSION_CHANGE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const allowedRoutes = getAllowedMenuRoutes(sessionUser);
  const railItems = ATLAS_NAV_ITEMS.filter((item) =>
    allowedRoutes.has(item.href),
  );
  const isConsumerOrGuest = isConsumerUserOrGuest(sessionUser);
  const pendingStaff = isPendingStaffVerification(sessionUser);

  const railTitle = isConsumerOrGuest
    ? locale === "fr"
      ? "Services"
      : locale === "ar"
        ? "الخدمات"
        : "Care"
    : sessionUser
      ? formatRoleLabel(sessionUser.role, locale)
      : "Workspace";

  return (
    <aside
      aria-label="Medical Navigation Sidebar"
      className="hidden lg:sticky lg:top-14 lg:flex lg:h-[calc(100dvh-3.5rem)] lg:w-16 lg:shrink-0 lg:flex-col border-e border-slate-200/80 bg-white/95 text-[#0B192C]"
    >
      <div className="min-h-0 flex-1 overflow-y-auto px-2 py-3 [scrollbar-width:none]">
        <div className="mb-3 flex items-center justify-center">
          <span
            aria-hidden="true"
            title={railTitle}
            className={`h-2 w-2 rounded-full ${
              pendingStaff ? "bg-amber-500" : "bg-[#0F9D88]"
            }`}
          />
        </div>

        <ul className="space-y-1.5">
          {railItems.map((item) => {
            const Icon = item.icon;
            const active = item.href === activeRoute;
            const label = t(item.labelKey);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  title={label}
                  aria-label={label}
                  aria-current={active ? "page" : undefined}
                  className={`group flex h-10 w-10 mx-auto items-center justify-center rounded-xl transition-all active:scale-95 ${
                    active
                      ? "bg-[#0066CC] text-white shadow-[0_6px_16px_-6px_rgba(0,102,204,0.55)]"
                      : "text-slate-500 hover:bg-slate-100 hover:text-[#0066CC]"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="sr-only">{label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </aside>
  );
}
