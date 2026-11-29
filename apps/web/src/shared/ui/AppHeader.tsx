"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { AuthenticatedUser } from "@medisync/contracts";
import {
  Ambulance,
  Building2,
  CalendarCheck2,
  ChevronRight,
  FlaskConical,
  HeartHandshake,
  HeartPulse,
  Home,
  Hospital,
  LogIn,
  LogOut,
  Map as MapIcon,
  Menu,
  Pill,
  ShieldCheck,
  Stethoscope,
  User,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { BrandMark } from "./BrandMark";
import { EntityAvatar } from "./EntityAvatar";
import { isPendingStaffVerification } from "./VerificationGateNotice";
import { LocaleTogglePill } from "../i18n/LocaleTogglePill";
import { useLocale } from "../i18n/locale-store";
import {
  getAllowedMenuRoutes,
  getPrimaryWorkspaceForUser,
  isConsumerUserOrGuest,
} from "../auth/role-capabilities";
import {
  readStoredSession,
  revokeClientSession,
  SESSION_CHANGE_EVENT,
} from "../auth/session-storage";

export type AppRouteKey =
  | "/"
  | "/patient"
  | "/profiles"
  | "/profile"
  | "/map"
  | "/driver"
  | "/hospital"
  | "/booking"
  | "/clinical"
  | "/nurse"
  | "/lab"
  | "/pharmacy"
  | "/admin"
  | "/portal"
  | "/pro";

export interface OsNavItem {
  href: AppRouteKey;
  code: string;
  labelKey: string;
  subtitleKey: string;
  icon: typeof Home;
}

export const ATLAS_NAV_ITEMS: readonly OsNavItem[] = [
  { href: "/", code: "00", labelKey: "nav.overview", subtitleKey: "navSub./", icon: Home },
  { href: "/map", code: "01", labelKey: "nav.map", subtitleKey: "navSub./map", icon: MapIcon },
  {
    href: "/booking",
    code: "02",
    labelKey: "nav.booking",
    subtitleKey: "navSub./booking",
    icon: CalendarCheck2,
  },
  {
    href: "/pharmacy",
    code: "03",
    labelKey: "nav.pharmacy",
    subtitleKey: "navSub./pharmacy",
    icon: Pill,
  },
  {
    href: "/patient",
    code: "04",
    labelKey: "nav.patient",
    subtitleKey: "navSub./patient",
    icon: HeartHandshake,
  },
  {
    href: "/profiles",
    code: "05",
    labelKey: "nav.profiles",
    subtitleKey: "navSub./profiles",
    icon: Users,
  },
  {
    href: "/driver",
    code: "D1",
    labelKey: "nav.driver",
    subtitleKey: "navSub./driver",
    icon: Ambulance,
  },
  {
    href: "/clinical",
    code: "M1",
    labelKey: "nav.clinical",
    subtitleKey: "navSub./clinical",
    icon: Stethoscope,
  },
  {
    href: "/nurse",
    code: "N1",
    labelKey: "nav.nurse",
    subtitleKey: "navSub./nurse",
    icon: HeartPulse,
  },
  {
    href: "/hospital",
    code: "H1",
    labelKey: "nav.hospital",
    subtitleKey: "navSub./hospital",
    icon: Hospital,
  },
  {
    href: "/lab",
    code: "L1",
    labelKey: "nav.lab",
    subtitleKey: "navSub./lab",
    icon: FlaskConical,
  },
  {
    href: "/admin",
    code: "A1",
    labelKey: "nav.admin",
    subtitleKey: "navSub./admin",
    icon: ShieldCheck,
  },
  {
    href: "/portal",
    code: "ID",
    labelKey: "nav.portal",
    subtitleKey: "navSub./portal",
    icon: Building2,
  },
  {
    href: "/pro",
    code: "PR",
    labelKey: "nav.pro",
    subtitleKey: "navSub./pro",
    icon: Stethoscope,
  },
  {
    href: "/profile",
    code: "AC",
    labelKey: "nav.profile",
    subtitleKey: "navSub./profile",
    icon: User,
  },
];

const CONSUMER_CARE_ROUTES: ReadonlySet<AppRouteKey> = new Set([
  "/",
  "/map",
  "/booking",
  "/pharmacy",
  "/patient",
  "/profiles",
]);

function DrawerNavRow({
  item,
  isActive,
  onNavigate,
}: {
  item: OsNavItem;
  isActive: boolean;
  onNavigate: () => void;
}) {
  const { t } = useLocale();
  const Icon = item.icon;
  const label = t(item.labelKey);

  return (
    <Link
      href={item.href}
      aria-label={label}
      onClick={onNavigate}
      aria-current={isActive ? "page" : undefined}
      className={
        isActive
          ? "group flex min-h-[44px] items-center gap-3 rounded-xl border border-sky-200 bg-sky-50/70 px-3 py-2 text-start"
          : "group flex min-h-[44px] items-center gap-3 rounded-xl border border-transparent px-3 py-2 text-start transition-colors hover:bg-slate-50"
      }
    >
      <span
        className={
          isActive
            ? "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0066CC] text-white shadow-xs"
            : "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 group-hover:text-[#0066CC]"
        }
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <span
        className={
          isActive
            ? "min-w-0 flex-1 truncate text-sm font-semibold text-[#0052A3]"
            : "min-w-0 flex-1 truncate text-sm font-medium text-[#0B192C]"
        }
      >
        {label}
      </span>
      <ChevronRight
        className={`h-4 w-4 shrink-0 rtl:rotate-180 ${
          isActive ? "text-[#0066CC]" : "text-slate-300 group-hover:text-[#0066CC]"
        }`}
        aria-hidden="true"
      />
    </Link>
  );
}

interface AppHeaderProps {
  activeRoute: AppRouteKey;
  statusPill?: string;
}

export function AppHeader({ activeRoute, statusPill }: AppHeaderProps) {
  const { locale, t, isRtl } = useLocale();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sessionUser, setSessionUser] = useState<AuthenticatedUser | null>(
    null,
  );

  useEffect(() => {
    if (typeof document === "undefined") return;
    const navKeyMap: Record<AppRouteKey, string> = {
      "/": "home.title",
      "/patient": "patient.heading",
      "/profiles": "profiles.heading",
      "/profile": "profile.heading",
      "/map": "map.heading",
      "/booking": "booking.heading",
      "/pharmacy": "pharma.heading",
      "/portal": "portal.heading",
      "/pro": "pro.heading",
      "/clinical": "clinical.heading",
      "/nurse": "nurse.heading",
      "/hospital": "hospital.heading",
      "/lab": "lab.heading",
      "/driver": "nav.driver",
      "/admin": "admin.heading",
    };
    const localized = t(navKeyMap[activeRoute]);
    if (localized && localized !== navKeyMap[activeRoute]) {
      document.title = `${localized} — MediSync`;
    }
  }, [activeRoute, locale, t]);

  useEffect(() => {
    const syncSession = () => {
      setSessionUser(readStoredSession()?.user ?? null);
    };
    syncSession();
    window.addEventListener(SESSION_CHANGE_EVENT, syncSession);
    window.addEventListener("storage", syncSession);
    return () => {
      window.removeEventListener(SESSION_CHANGE_EVENT, syncSession);
      window.removeEventListener("storage", syncSession);
    };
  }, []);

  useEffect(() => {
    if (!sidebarOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSidebarOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sidebarOpen]);

  const allowedRoutes = getAllowedMenuRoutes(sessionUser);
  const visibleNavItems = ATLAS_NAV_ITEMS.filter((item) =>
    allowedRoutes.has(item.href),
  );
  const dockItems = visibleNavItems.filter(
    (item) => item.href !== "/portal" && item.href !== "/pro",
  );
  const showConsumerRecruitment = isConsumerUserOrGuest(sessionUser);
  const brandHomeHref = showConsumerRecruitment
    ? "/"
    : getPrimaryWorkspaceForUser(sessionUser).href;
  const consumerCareItems = visibleNavItems.filter((item) =>
    CONSUMER_CARE_ROUTES.has(item.href),
  );
  const consumerAccountItems = visibleNavItems.filter(
    (item) => !CONSUMER_CARE_ROUTES.has(item.href),
  );

  const proLabel =
    locale === "ar" ? "بوابة المهنيين" : locale === "fr" ? "Espace Pro" : "MediSync Pro";
  const signInLabel =
    locale === "ar" ? "تسجيل الدخول" : locale === "fr" ? "Connexion" : "Sign In";
  const signOutLabel =
    locale === "ar" ? "تسجيل الخروج" : locale === "fr" ? "Déconnexion" : "Sign Out";

  return (
    <>
      <header
        dir={isRtl ? "rtl" : "ltr"}
        className="sticky top-0 z-[45] w-full shrink-0 border-b border-slate-200/80 bg-white/90 text-[#0B192C] backdrop-blur-md"
      >
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-3 sm:px-5 xl:px-6">
          <Link href={brandHomeHref} className="min-w-0 shrink-0">
            <BrandMark />
          </Link>

          {/* Center Icon-Only Floating Navigation Dock (desktop) */}
          <div
            role="navigation"
            aria-label="Primary icon navigation"
            className="hidden md:flex items-center gap-1 rounded-2xl border border-slate-200/85 bg-[#FAFBFD] p-1"
          >
            {dockItems.map((item) => {
              const Icon = item.icon;
              const active = item.href === activeRoute;
              const label = t(item.labelKey);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={label}
                  aria-label={label}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-xl transition-all active:scale-95 ${
                    active
                      ? "bg-[#0066CC] text-white shadow-xs"
                      : "text-slate-500 hover:bg-white hover:text-[#0066CC]"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="sr-only">{label}</span>
                </Link>
              );
            })}
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <div className="hidden sm:block">
              <LocaleTogglePill compact />
            </div>

            {showConsumerRecruitment ? (
              <Link
                href="/pro"
                title={proLabel}
                aria-label={proLabel}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-[#0B192C] text-white transition-colors hover:bg-[#172A45] active:scale-95"
              >
                <Stethoscope className="h-4 w-4" aria-hidden="true" />
                <span className="sr-only">{proLabel}</span>
              </Link>
            ) : null}

            {sessionUser ? (
              <div className="inline-flex items-center gap-1">
                <Link
                  href="/profile"
                  title={sessionUser.fullName}
                  aria-label={sessionUser.fullName}
                  className="relative inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white hover:border-[#0066CC]"
                >
                  <EntityAvatar
                    name={sessionUser.fullName}
                    role={sessionUser.role}
                    avatarUrl={sessionUser.avatarUrl}
                    size="xs"
                  />
                  <span
                    aria-hidden="true"
                    className={`absolute -bottom-0.5 -end-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-white ${
                      isPendingStaffVerification(sessionUser)
                        ? "bg-amber-500"
                        : "bg-[#0F9D88]"
                    }`}
                  />
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    revokeClientSession();
                    setSessionUser(null);
                  }}
                  aria-label={signOutLabel}
                  title={signOutLabel}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-[#DC2626] active:scale-95"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <Link
                href="/portal"
                title={signInLabel}
                aria-label={signInLabel}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-[#0066CC] transition-colors hover:border-[#0066CC] hover:bg-sky-50 active:scale-95"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                <span className="sr-only">{signInLabel}</span>
              </Link>
            )}

            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label={t("menu.open")}
              title={t("menu.open")}
              aria-expanded={sidebarOpen}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-[#0B192C] transition-colors hover:border-[#0066CC] hover:bg-slate-50 active:scale-95 md:hidden"
            >
              <Menu className="h-4 w-4 text-[#0066CC]" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {sidebarOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t("menu.title")}
          className="ms-backdrop-in fixed inset-0 z-[70] flex justify-end bg-[#0B192C]/25 backdrop-blur-[2px]"
          onClick={() => setSidebarOpen(false)}
        >
          <aside
            className="ms-drawer-in flex h-dvh w-[320px] max-w-[90vw] flex-col border-s border-slate-200 bg-white text-[#0B192C] shadow-[-16px_0_40px_-12px_rgba(11,25,44,0.18)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-100 px-4 py-3.5">
              <BrandMark />
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label={t("menu.close")}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-[#FAFBFD] text-slate-500 hover:border-[#0066CC] hover:text-[#0B192C]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {statusPill ? (
              <div className="px-4 pt-3">
                <p className="rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-center text-[11px] font-semibold text-[#0052A3]">
                  {t(statusPill)}
                </p>
              </div>
            ) : null}

            <nav
              aria-label="Sidebar Workspace Navigation"
              className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-3 [scrollbar-width:thin]"
            >
              {showConsumerRecruitment ? (
                <>
                  <div className="space-y-1">
                    {consumerCareItems.map((item) => (
                      <DrawerNavRow
                        key={item.href}
                        item={item}
                        isActive={item.href === activeRoute}
                        onNavigate={() => setSidebarOpen(false)}
                      />
                    ))}
                  </div>
                  <div className="space-y-1 border-t border-slate-100 pt-2.5">
                    {consumerAccountItems.map((item) => (
                      <DrawerNavRow
                        key={item.href}
                        item={item}
                        isActive={item.href === activeRoute}
                        onNavigate={() => setSidebarOpen(false)}
                      />
                    ))}
                  </div>
                </>
              ) : (
                <div className="space-y-1">
                  {visibleNavItems.map((item) => (
                    <DrawerNavRow
                      key={item.href}
                      item={item}
                      isActive={item.href === activeRoute}
                      onNavigate={() => setSidebarOpen(false)}
                    />
                  ))}
                </div>
              )}
            </nav>

            <div className="shrink-0 space-y-2.5 border-t border-slate-100 bg-[#FAFBFD] px-4 py-3.5">
              <LocaleTogglePill />

              {showConsumerRecruitment ? (
                <Link
                  href="/pro"
                  onClick={() => setSidebarOpen(false)}
                  className="group flex items-center justify-between gap-2.5 rounded-xl bg-[#0B192C] px-3 py-2.5 text-white transition-colors hover:bg-[#172A45]"
                >
                  <span className="inline-flex items-center gap-2 text-xs font-semibold">
                    <UserPlus className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                    <span>{proLabel}</span>
                  </span>
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-slate-400 rtl:rotate-180"
                    aria-hidden="true"
                  />
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    revokeClientSession();
                    setSessionUser(null);
                    setSidebarOpen(false);
                  }}
                  className="flex min-h-[38px] w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-[#DC2626] hover:bg-rose-50"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{signOutLabel}</span>
                </button>
              )}
            </div>
          </aside>
        </div>
      ) : null}
    </>
  );
}
