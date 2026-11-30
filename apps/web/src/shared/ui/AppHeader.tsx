"use client";

import { useEffect, useRef, useState } from "react";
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
import { useFocusTrap } from "./useFocusTrap";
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

const PRIMARY_CONSUMER_HEADER_ROUTES: ReadonlySet<AppRouteKey> = new Set([
  "/booking",
  "/pharmacy",
  "/map",
  "/patient",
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
      className={`group flex min-h-[46px] items-center gap-3 rounded-2xl px-3 py-2 text-start transition-colors active:scale-[0.99] ${
        isActive
          ? "bg-slate-100/95 ring-1 ring-slate-900/[0.06]"
          : "hover:bg-slate-50"
      }`}
    >
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors ${
          isActive
            ? "bg-[#0B192C] text-white shadow-xs"
            : "bg-[#FAFBFD] text-slate-600 ring-1 ring-slate-200/85 group-hover:bg-white group-hover:text-[#0B192C]"
        }`}
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <span
        className={`min-w-0 flex-1 truncate text-sm ${
          isActive
            ? "font-semibold text-[#0B192C]"
            : "font-medium text-slate-700 group-hover:text-[#0B192C]"
        }`}
      >
        {label}
      </span>
      <ChevronRight
        className={`h-4 w-4 shrink-0 transition-transform rtl:rotate-180 ${
          isActive
            ? "text-[#0B192C]"
            : "text-slate-300 group-hover:text-slate-500"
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
  const [menuOpen, setMenuOpen] = useState(false);
  const mobileDrawerRef = useRef<HTMLElement | null>(null);
  useFocusTrap(mobileDrawerRef, menuOpen);
  const [sessionUser, setSessionUser] = useState<AuthenticatedUser | null>(
    null,
  );

  useEffect(() => {
    setMenuOpen(false);
  }, [activeRoute]);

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
    if (!menuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  const allowedRoutes = getAllowedMenuRoutes(sessionUser);
  const visibleNavItems = ATLAS_NAV_ITEMS.filter((item) =>
    allowedRoutes.has(item.href),
  );
  const dockItems = visibleNavItems.filter(
    (item) => item.href !== "/portal" && item.href !== "/pro",
  );
  const showConsumerRecruitment = isConsumerUserOrGuest(sessionUser);
  const headerNavItems = showConsumerRecruitment
    ? visibleNavItems.filter((item) =>
        PRIMARY_CONSUMER_HEADER_ROUTES.has(item.href),
      )
    : dockItems;
  const denseStaffNav = !showConsumerRecruitment && headerNavItems.length > 5;
  const brandHomeHref = showConsumerRecruitment
    ? "/"
    : getPrimaryWorkspaceForUser(sessionUser).href;
  const consumerCareItems = visibleNavItems.filter((item) =>
    CONSUMER_CARE_ROUTES.has(item.href),
  );
  const consumerAccountItems = visibleNavItems.filter(
    (item) =>
      !CONSUMER_CARE_ROUTES.has(item.href) &&
      item.href !== "/pro" &&
      item.href !== "/portal",
  );
  const staffDrawerItems = visibleNavItems.filter(
    (item) => item.href !== "/portal" && item.href !== "/pro",
  );

  const proLabel =
    locale === "ar"
      ? "بوابة المهنيين"
      : locale === "fr"
        ? "Espace Pro"
        : "MediSync Pro";
  const signInLabel =
    locale === "ar"
      ? "تسجيل الدخول"
      : locale === "fr"
        ? "Connexion"
        : "Sign In";
  const signOutLabel =
    locale === "ar"
      ? "تسجيل الخروج"
      : locale === "fr"
        ? "Déconnexion"
        : "Sign Out";
  const drawerCopy =
    locale === "ar"
      ? {
          servicesHeading: "الخدمات الصحية",
          accountHeading: "الحساب",
          workspaceHeading: "مساحة العمل",
          languageHeading: "اللغة",
          profileSub: "عرض الملف الشخصي والإعدادات",
        }
      : locale === "fr"
        ? {
            servicesHeading: "Services de soins",
            accountHeading: "Compte",
            workspaceHeading: "Espace de travail",
            languageHeading: "Langue",
            profileSub: "Voir le profil et les paramètres",
          }
        : {
            servicesHeading: "Care Services",
            accountHeading: "Account",
            workspaceHeading: "Workspace",
            languageHeading: "Language",
            profileSub: "View profile & settings",
          };

  return (
    <>
      <header
        dir={isRtl ? "rtl" : "ltr"}
        className="sticky top-0 z-[45] w-full shrink-0 border-b border-slate-200/70 bg-[#FAFBFD]/88 text-[#0B192C] backdrop-blur-xl"
      >
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-3.5 sm:h-16 sm:px-5 xl:px-7">
          <Link href={brandHomeHref} className="min-w-0 shrink-0">
            <BrandMark />
          </Link>

          <nav
            aria-label="Primary navigation"
            className={
              denseStaffNav
                ? "hidden items-center gap-4 lg:flex xl:gap-6"
                : "hidden items-center gap-4 md:flex lg:gap-7"
            }
          >
            {headerNavItems.map((item) => {
              const active = item.href === activeRoute;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`whitespace-nowrap text-sm transition-colors ${
                    active
                      ? "font-semibold text-[#0B192C]"
                      : "font-medium text-slate-500 hover:text-[#0B192C]"
                  }`}
                >
                  {t(item.labelKey)}
                </Link>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3.5">
            <div className="hidden sm:block">
              <LocaleTogglePill compact />
            </div>

            <span
              aria-hidden="true"
              className="hidden h-4 w-px bg-slate-200/90 sm:block"
            />

            {showConsumerRecruitment ? (
              <Link
                href="/pro"
                className="hidden whitespace-nowrap text-xs font-medium text-slate-600 transition-colors hover:text-[#0B192C] md:inline-flex lg:text-sm"
              >
                {proLabel}
              </Link>
            ) : null}

            {sessionUser ? (
              <div className="inline-flex items-center gap-1.5">
                <Link
                  href="/profile"
                  title={sessionUser.fullName}
                  aria-label={sessionUser.fullName}
                  className="relative inline-flex h-8 w-8 items-center justify-center rounded-full ring-1 ring-slate-200/90 transition hover:ring-[#0B192C]/40"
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
                        : "bg-emerald-600"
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
                  className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-rose-50 hover:text-[#DC2626] sm:inline-flex"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <Link
                href="/portal"
                className="inline-flex h-8 items-center justify-center whitespace-nowrap rounded-full bg-[#0B192C] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#172A45] sm:h-9 sm:px-4"
              >
                {signInLabel}
              </Link>
            )}

            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label={t("menu.open")}
              title={t("menu.open")}
              aria-expanded={menuOpen}
              aria-controls="mobile-navigation-drawer"
              className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200/85 bg-white text-[#0B192C] shadow-2xs transition-colors hover:border-slate-300 hover:bg-slate-50 active:scale-95 ${
                denseStaffNav ? "lg:hidden" : "md:hidden"
              }`}
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Refactored Swiss-Medical Ceramic Mobile Navigation Drawer */}
      {menuOpen ? (
        <div
          id="mobile-navigation-drawer"
          role="dialog"
          aria-modal="true"
          aria-label={t("menu.title")}
          dir={isRtl ? "rtl" : "ltr"}
          className="ms-backdrop-in fixed inset-0 z-[75] flex justify-end bg-slate-950/40 backdrop-blur-xs"
          onClick={() => setMenuOpen(false)}
        >
          <aside
            ref={mobileDrawerRef}
            className="ms-drawer-in flex h-dvh w-[328px] max-w-[88vw] flex-col bg-white text-[#0B192C] shadow-2xl ring-1 ring-slate-900/[0.08]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-100 bg-[#FAFBFD] px-4 py-3.5">
              <Link
                href={brandHomeHref}
                onClick={() => setMenuOpen(false)}
                className="min-w-0 shrink-0"
              >
                <BrandMark />
              </Link>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label={t("menu.close")}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200/85 bg-white text-slate-500 transition hover:border-slate-300 hover:text-[#0B192C] active:scale-95"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {statusPill ? (
              <div className="px-4 pt-3">
                <p className="rounded-full bg-slate-100/90 px-3 py-1 text-center text-[11px] font-semibold text-[#0B192C] ring-1 ring-slate-900/[0.05]">
                  {t(statusPill)}
                </p>
              </div>
            ) : null}

            {/* Signed-In User Summary Card */}
            {sessionUser ? (
              <div className="px-4 pt-3.5">
                <Link
                  href="/profile"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-3 rounded-2xl border border-slate-200/85 bg-[#FAFBFD] p-3 transition hover:border-slate-300 hover:bg-white"
                >
                  <EntityAvatar
                    name={sessionUser.fullName}
                    role={sessionUser.role}
                    avatarUrl={sessionUser.avatarUrl}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-[#0B192C]">
                      <bdi dir="auto">{sessionUser.fullName}</bdi>
                    </p>
                    <p className="truncate text-[11px] text-slate-500">
                      {drawerCopy.profileSub}
                    </p>
                  </div>
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-slate-400 rtl:rotate-180"
                    aria-hidden="true"
                  />
                </Link>
              </div>
            ) : null}

            {/* Scrollable Navigation Groups */}
            <nav
              aria-label="Mobile Navigation"
              className="min-h-0 flex-1 space-y-4 overflow-y-auto px-3 py-3.5 [scrollbar-width:thin]"
            >
              {showConsumerRecruitment ? (
                <>
                  <div className="space-y-1">
                    <p className="px-3 pb-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                      {drawerCopy.servicesHeading}
                    </p>
                    {consumerCareItems.map((item) => (
                      <DrawerNavRow
                        key={item.href}
                        item={item}
                        isActive={item.href === activeRoute}
                        onNavigate={() => setMenuOpen(false)}
                      />
                    ))}
                  </div>

                  {consumerAccountItems.length > 0 ? (
                    <div className="space-y-1 border-t border-slate-100 pt-3">
                      <p className="px-3 pb-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                        {drawerCopy.accountHeading}
                      </p>
                      {consumerAccountItems.map((item) => (
                        <DrawerNavRow
                          key={item.href}
                          item={item}
                          isActive={item.href === activeRoute}
                          onNavigate={() => setMenuOpen(false)}
                        />
                      ))}
                    </div>
                  ) : null}
                </>
              ) : (
                <div className="space-y-1">
                  <p className="px-3 pb-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                    {drawerCopy.workspaceHeading}
                  </p>
                  {staffDrawerItems.map((item) => (
                    <DrawerNavRow
                      key={item.href}
                      item={item}
                      isActive={item.href === activeRoute}
                      onNavigate={() => setMenuOpen(false)}
                    />
                  ))}
                </div>
              )}
            </nav>

            {/* Drawer Footer: Language Switcher + Primary Account Action */}
            <div className="shrink-0 space-y-3 border-t border-slate-100 bg-[#FAFBFD] px-4 pt-3.5 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <div className="space-y-1.5">
                <p className="px-0.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                  {drawerCopy.languageHeading}
                </p>
                <LocaleTogglePill />
              </div>

              {showConsumerRecruitment ? (
                <div className="space-y-2">
                  <Link
                    href="/pro"
                    onClick={() => setMenuOpen(false)}
                    className="group flex h-11 items-center justify-between gap-2.5 rounded-full bg-[#0B192C] px-4 text-white shadow-xs transition-colors hover:bg-[#172A45] active:scale-[0.99]"
                  >
                    <span className="inline-flex items-center gap-2 text-xs font-semibold">
                      <UserPlus
                        className="h-4 w-4 text-emerald-400"
                        aria-hidden="true"
                      />
                      <span>{proLabel}</span>
                    </span>
                    <ChevronRight
                      className="h-4 w-4 shrink-0 text-white/60 rtl:rotate-180"
                      aria-hidden="true"
                    />
                  </Link>

                  {sessionUser ? (
                    <button
                      type="button"
                      onClick={() => {
                        revokeClientSession();
                        setSessionUser(null);
                        setMenuOpen(false);
                      }}
                      className="flex h-10 w-full items-center justify-center gap-2 rounded-full border border-rose-200 bg-white px-4 text-xs font-semibold text-[#DC2626] transition hover:bg-rose-50"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{signOutLabel}</span>
                    </button>
                  ) : (
                    <Link
                      href="/portal"
                      onClick={() => setMenuOpen(false)}
                      className="flex h-10 w-full items-center justify-center gap-2 rounded-full border border-slate-200/85 bg-white px-4 text-xs font-semibold text-[#0B192C] transition hover:border-slate-300"
                    >
                      <span>{signInLabel}</span>
                    </Link>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    revokeClientSession();
                    setSessionUser(null);
                    setMenuOpen(false);
                  }}
                  className="flex h-10 w-full items-center justify-center gap-2 rounded-full border border-rose-200 bg-white px-4 text-xs font-semibold text-[#DC2626] transition hover:bg-rose-50"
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
