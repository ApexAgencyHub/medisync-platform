"use client";

import Link from "next/link";
import {
  computeVisitCountdown,
  type AppointmentSummary,
  type AuthResponse,
  type BookmarkItem,
  type DispatchRequestSummary,
  type LabOrderSummary,
  type LocaleCode,
  type PatientInsurancePolicy,
  type PatientMedicalProfile,
  type PharmacyOrderSummary,
  type PrescriptionSummary,
} from "@medisync/contracts";
import {
  Ambulance,
  ArrowRight,
  BookmarkCheck,
  CalendarClock,
  CalendarPlus,
  FlaskConical,
  HeartPulse,
  Lock,
  Map as MapIcon,
  MapPin,
  Package,
  PhoneCall,
  Pill,
  QrCode,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
  Truck,
  Users,
  Video,
} from "lucide-react";
import {
  downloadAppointmentIcs,
  formatLocalDateFromIso,
  formatSlotRangeLocal,
} from "@/features/booking";
import {
  formatDispatchStatus,
  formatVisitMode,
} from "@/shared/i18n/human-labels";
import { formatSpecialtyLabel } from "@/shared/i18n/specialties";
import { BookmarkButton } from "@/shared/ui/BookmarkButton";
import { EntityAvatar } from "@/shared/ui/EntityAvatar";
import { QrPrescriptionCard } from "@/shared/ui/QrPrescriptionCard";
import { UiBadge, UiButton, UiLinkButton } from "@/shared/ui/primitives";
import type { CareDashboardCopy } from "../care-dashboard-copy";
import { formatPlainBloodType } from "../patient-copy";

export type MyCareTab = "overview" | "activity" | "records" | "safety";

interface PatientOverviewTabProps {
  copy: CareDashboardCopy;
  locale: LocaleCode;
  session: AuthResponse | null;
  hotline: string;
  activeAppointments: readonly AppointmentSummary[];
  activeDispatches: readonly DispatchRequestSummary[];
  pharmacyOrders: readonly PharmacyOrderSummary[];
  prescriptions: readonly PrescriptionSummary[];
  labOrders: readonly LabOrderSummary[];
  medicalProfile: PatientMedicalProfile | null;
  insurancePolicies: readonly PatientInsurancePolicy[];
  bookmarks: readonly BookmarkItem[];
  cancellingAppointmentId: string | null;
  onCancelAppointment: (appointmentId: string) => void;
  onSelectTab: (tab: MyCareTab) => void;
}

function resolveBookmarkAvatarRole(
  kind: BookmarkItem["kind"],
): "DOCTOR" | "CLINIC_STAFF" | "PHARMACIST" | "LAB_TECH" {
  switch (kind) {
    case "PHARMACY":
      return "PHARMACIST";
    case "LAB":
      return "LAB_TECH";
    case "CLINIC":
    case "HOSPITAL":
      return "CLINIC_STAFF";
    default:
      return "DOCTOR";
  }
}

/**
 * Action-first Personal Care Overview:
 * live KPI strip, active courier/ambulance alert, next upcoming visit spotlight,
 * ready QR prescriptions, obsidian Emergency Medical ID card & saved care team.
 */
export function PatientOverviewTab({
  copy,
  locale,
  session,
  hotline,
  activeAppointments,
  activeDispatches,
  pharmacyOrders,
  prescriptions,
  labOrders,
  medicalProfile,
  insurancePolicies,
  bookmarks,
  cancellingAppointmentId,
  onCancelAppointment,
  onSelectTab,
}: PatientOverviewTabProps) {
  const nextVisit = activeAppointments[0] ?? null;
  const activeRxList = prescriptions.filter((rx) => rx.status === "ISSUED");
  const activeOrders = pharmacyOrders.filter(
    (ord) => ord.status !== "DELIVERED" && ord.status !== "CANCELLED",
  );
  const enRouteOrder =
    pharmacyOrders.find((ord) => ord.status === "OUT_FOR_DELIVERY") ?? null;
  const activeRide = activeDispatches[0] ?? null;
  const pendingLabs = labOrders.filter(
    (lab) => lab.status !== "COMPLETED" && lab.status !== "CANCELLED",
  );
  const primaryInsurance = insurancePolicies[0] ?? null;
  const allergies = medicalProfile?.allergies ?? [];
  const bloodTypeText = formatPlainBloodType(
    medicalProfile?.bloodType ?? "UNKNOWN",
    locale,
  );

  return (
    <div className="space-y-4">
      {/* Live Ambulance / Courier Alert Strip (only shown when active) */}
      {activeRide ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#0B192C] px-4 py-3 text-white shadow-md">
          <div className="flex min-w-0 items-center gap-3">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-rose-500/20 text-rose-300">
              <Ambulance className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold">
                {copy.liveBannerDispatchTitle}
              </p>
              <p className="truncate text-[11px] text-white/75">
                {formatDispatchStatus(activeRide.status, locale)}
              </p>
            </div>
          </div>
          <Link
            href="/map?layer=DRIVER"
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-white px-3.5 text-xs font-semibold text-[#0B192C] transition hover:bg-slate-100"
          >
            <span>{copy.trackOnMapCta}</span>
            <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
          </Link>
        </div>
      ) : enRouteOrder ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#0B192C] px-4 py-3 text-white shadow-md">
          <div className="flex min-w-0 items-center gap-3">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300">
              <Truck className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold">
                {copy.liveBannerCourierTitle} · {enRouteOrder.facilityName}
              </p>
              <p className="font-mono-tabular truncate text-[11px] text-white/75">
                {copy.orderReceiptPrefix}{" "}
                {enRouteOrder.receiptNumber ?? enRouteOrder.id.slice(0, 8)}
              </p>
            </div>
          </div>
          <Link
            href="/map?layer=DRIVER"
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-white px-3.5 text-xs font-semibold text-[#0B192C] transition hover:bg-slate-100"
          >
            <span>{copy.trackOnMapCta}</span>
            <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
          </Link>
        </div>
      ) : null}

      {/* 4 Interactive Care Status KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => onSelectTab("activity")}
          className="group flex flex-col justify-between rounded-2xl bg-white p-4 text-start shadow-[0_2px_16px_-8px_rgba(11,25,44,0.06)] ring-1 ring-slate-900/[0.06] transition hover:ring-slate-900/[0.12]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-500">
              {copy.kpiNextVisit}
            </span>
            <CalendarClock
              className="h-4 w-4 text-slate-400 transition-colors group-hover:text-[#0B192C]"
              aria-hidden="true"
            />
          </div>
          <div className="mt-2.5">
            {nextVisit ? (
              <>
                <p className="font-mono-tabular truncate text-sm font-bold text-[#0B192C]">
                  {formatLocalDateFromIso(nextVisit.slotStartIso, locale)}
                </p>
                <p className="truncate text-[11px] font-medium text-slate-500">
                  <bdi dir="auto">{nextVisit.doctorName}</bdi>
                </p>
              </>
            ) : (
              <>
                <p className="truncate text-sm font-bold text-[#0B192C]">
                  {copy.kpiNoVisit}
                </p>
                <p className="text-[11px] font-medium text-[#0066CC]">
                  {copy.kpiBookNow} →
                </p>
              </>
            )}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab("records")}
          className="group flex flex-col justify-between rounded-2xl bg-white p-4 text-start shadow-[0_2px_16px_-8px_rgba(11,25,44,0.06)] ring-1 ring-slate-900/[0.06] transition hover:ring-slate-900/[0.12]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-500">
              {copy.kpiActiveRx}
            </span>
            <QrCode
              className="h-4 w-4 text-slate-400 transition-colors group-hover:text-[#0B192C]"
              aria-hidden="true"
            />
          </div>
          <div className="mt-2.5">
            <p className="font-mono-tabular text-sm font-bold text-[#0B192C]">
              {activeRxList.length}
            </p>
            <p className="truncate text-[11px] font-medium text-slate-500">
              {activeRxList.length > 0
                ? copy.kpiRxReadySuffix
                : copy.kpiRxNone}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            onSelectTab(activeOrders.length > 0 ? "activity" : "records")
          }
          className="group flex flex-col justify-between rounded-2xl bg-white p-4 text-start shadow-[0_2px_16px_-8px_rgba(11,25,44,0.06)] ring-1 ring-slate-900/[0.06] transition hover:ring-slate-900/[0.12]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-500">
              {copy.kpiOrdersLabs}
            </span>
            <FlaskConical
              className="h-4 w-4 text-slate-400 transition-colors group-hover:text-[#0B192C]"
              aria-hidden="true"
            />
          </div>
          <div className="mt-2.5">
            <p className="font-mono-tabular text-sm font-bold text-[#0B192C]">
              {activeOrders.length + pendingLabs.length}
            </p>
            <p className="truncate text-[11px] font-medium text-slate-500">
              {activeOrders.length > 0 || pendingLabs.length > 0
                ? `${activeOrders.length} ${copy.kpiActiveOrdersSuffix} · ${pendingLabs.length} ${copy.kpiPendingLabsSuffix}`
                : copy.kpiAllClear}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab("safety")}
          className="group flex flex-col justify-between rounded-2xl bg-white p-4 text-start shadow-[0_2px_16px_-8px_rgba(11,25,44,0.06)] ring-1 ring-slate-900/[0.06] transition hover:ring-slate-900/[0.12]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-500">
              {copy.kpiMedicalId}
            </span>
            <HeartPulse
              className="h-4 w-4 text-slate-400 transition-colors group-hover:text-[#0B192C]"
              aria-hidden="true"
            />
          </div>
          <div className="mt-2.5">
            {session ? (
              <>
                <p className="font-mono-tabular truncate text-sm font-bold text-[#0B192C]">
                  {copy.kpiBloodLabel}: {bloodTypeText}
                </p>
                <p className="truncate text-[11px] font-medium text-slate-500">
                  {allergies.length > 0
                    ? `${allergies.length} ${copy.kpiAllergiesSuffix}`
                    : copy.kpiNoAllergies}
                </p>
              </>
            ) : (
              <>
                <p className="truncate text-sm font-bold text-[#0B192C]">
                  {hotline} · CNDP
                </p>
                <p className="truncate text-[11px] font-medium text-slate-500">
                  {copy.kpiSetUpId}
                </p>
              </>
            )}
          </div>
        </button>
      </div>

      {/* Main 2-Column Command Workspace */}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
        {/* Left Primary Column (8 cols) */}
        <div className="space-y-4 lg:col-span-8">
          {!session ? (
            <>
              {/* Clean Guest Unlock Card */}
              <section className="space-y-4 rounded-2xl bg-white p-5 shadow-[0_2px_16px_-8px_rgba(11,25,44,0.06)] ring-1 ring-slate-900/[0.06] sm:p-6">
                <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
                  <div className="flex items-start gap-3">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0B192C] text-white">
                      <Lock className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="space-y-1">
                      <h2 className="text-base font-bold tracking-[-0.01em] text-[#0B192C]">
                        {copy.guestUnlockTitle}
                      </h2>
                      <p className="max-w-xl text-xs leading-relaxed text-slate-500">
                        {copy.guestUnlockBody}
                      </p>
                    </div>
                  </div>
                  <UiLinkButton href="/portal" size="sm" pill className="shrink-0">
                    {copy.guestUnlockCta}
                  </UiLinkButton>
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3.5 text-[11px] font-semibold text-slate-600">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FAFBFD] px-3 py-1 ring-1 ring-slate-200/80">
                    <QrCode className="h-3.5 w-3.5 text-[#0B192C]" aria-hidden="true" />
                    <span>{copy.guestFeatureRx}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FAFBFD] px-3 py-1 ring-1 ring-slate-200/80">
                    <FlaskConical className="h-3.5 w-3.5 text-[#0B192C]" aria-hidden="true" />
                    <span>{copy.guestFeatureLabs}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FAFBFD] px-3 py-1 ring-1 ring-slate-200/80">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    <span>{copy.guestFeatureSafety}</span>
                  </span>
                </div>
              </section>

              {/* 4 Compact Quick Care Shortcuts */}
              <section className="space-y-2.5">
                <h2 className="px-0.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                  {copy.quickActionsHeading}
                </h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {[
                    {
                      href: "/booking",
                      title: copy.quickBookTitle,
                      sub: copy.quickBookSub,
                      icon: Stethoscope,
                    },
                    {
                      href: "/pharmacy",
                      title: copy.quickPharmacyTitle,
                      sub: copy.quickPharmacySub,
                      icon: Pill,
                    },
                    {
                      href: "/map",
                      title: copy.quickMapTitle,
                      sub: copy.quickMapSub,
                      icon: MapIcon,
                    },
                    {
                      href: "/profiles",
                      title: copy.quickDirectoryTitle,
                      sub: copy.quickDirectorySub,
                      icon: Users,
                    },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className="group flex items-center gap-3.5 rounded-2xl bg-white p-4 shadow-[0_2px_16px_-8px_rgba(11,25,44,0.06)] ring-1 ring-slate-900/[0.06] transition hover:shadow-[0_12px_28px_-14px_rgba(11,25,44,0.12)] hover:ring-slate-900/[0.12]"
                      >
                        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FAFBFD] text-[#0B192C] ring-1 ring-slate-200/85 transition group-hover:bg-[#0B192C] group-hover:text-white group-hover:ring-[#0B192C]">
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-[#0B192C]">
                            {item.title}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {item.sub}
                          </p>
                        </div>
                        <ArrowRight
                          className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:text-[#0B192C] rtl:rotate-180"
                          aria-hidden="true"
                        />
                      </Link>
                    );
                  })}
                </div>
              </section>
            </>
          ) : (
            <>
              {/* Upcoming Visit Spotlight */}
              <section className="space-y-3 rounded-2xl bg-white p-5 shadow-[0_2px_16px_-8px_rgba(11,25,44,0.06)] ring-1 ring-slate-900/[0.06]">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-[#0B192C]">
                    {copy.nextUpHeading}
                  </h2>
                  <button
                    type="button"
                    onClick={() => onSelectTab("activity")}
                    className="text-xs font-semibold text-slate-500 transition hover:text-[#0B192C]"
                  >
                    {copy.viewAllCta} →
                  </button>
                </div>

                {nextVisit ? (
                  (() => {
                    const countdown = computeVisitCountdown(
                      nextVisit.slotStartIso,
                      Date.now(),
                      locale,
                    );
                    const dateLabel = formatLocalDateFromIso(
                      nextVisit.slotStartIso,
                      locale,
                    );
                    const timeWindow = formatSlotRangeLocal(
                      nextVisit.slotStartIso,
                      nextVisit.slotEndIso,
                      locale,
                    );
                    const isFuture =
                      new Date(nextVisit.slotStartIso).getTime() > Date.now();
                    return (
                      <div className="space-y-3.5 rounded-2xl border border-slate-200/80 bg-[#FAFBFD] p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono-tabular text-xs font-bold text-[#0B192C]">
                            {dateLabel} · <span dir="ltr">{timeWindow}</span>
                          </span>
                          <UiBadge
                            tone={
                              countdown.tone === "urgent"
                                ? "red"
                                : countdown.tone === "upcoming"
                                  ? "amber"
                                  : countdown.tone === "past"
                                    ? "slate"
                                    : "teal"
                            }
                          >
                            {countdown.label}
                          </UiBadge>
                        </div>

                        <div className="flex items-center gap-3">
                          <EntityAvatar
                            name={nextVisit.doctorName}
                            role="DOCTOR"
                            specialty={nextVisit.specialty}
                            avatarUrl={nextVisit.doctorAvatarUrl ?? null}
                            size="sm"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-bold text-[#0B192C]">
                              <bdi dir="auto">{nextVisit.doctorName}</bdi>
                            </p>
                            <p className="truncate text-xs text-slate-500">
                              {formatSpecialtyLabel(nextVisit.specialty, locale)}{" "}
                              · <bdi dir="auto">{nextVisit.facilityName}</bdi>
                            </p>
                            <p className="mt-0.5 text-[11px] font-medium text-slate-400">
                              {formatVisitMode(nextVisit.visitMode, locale)}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-200/70 pt-3">
                          {nextVisit.visitMode === "TELEHEALTH" ? (
                            <Link
                              href={`/consultation/${encodeURIComponent(nextVisit.id)}`}
                              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#0B192C] px-3.5 text-[11px] font-semibold text-white transition hover:bg-[#172A45]"
                            >
                              <Video className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{formatVisitMode("TELEHEALTH", locale)}</span>
                            </Link>
                          ) : null}
                          <button
                            type="button"
                            onClick={() =>
                              downloadAppointmentIcs(nextVisit, locale)
                            }
                            className="inline-flex h-8 items-center gap-1 rounded-full border border-slate-200/85 bg-white px-3 text-[11px] font-semibold text-[#0B192C] transition hover:border-slate-300"
                          >
                            <CalendarPlus
                              className="h-3.5 w-3.5 text-slate-400"
                              aria-hidden="true"
                            />
                            <span>{copy.addToCalendar}</span>
                          </button>
                          <Link
                            href={`/map?facilityId=${encodeURIComponent(nextVisit.facilityId)}`}
                            className="inline-flex h-8 items-center gap-1 rounded-full border border-slate-200/85 bg-white px-3 text-[11px] font-semibold text-[#0B192C] transition hover:border-slate-300"
                          >
                            <MapPin
                              className="h-3.5 w-3.5 text-slate-400"
                              aria-hidden="true"
                            />
                            <span>{copy.viewMap}</span>
                          </Link>
                          {nextVisit.status === "CONFIRMED" && isFuture ? (
                            <UiButton
                              size="sm"
                              variant="ghost"
                              pill
                              disabled={cancellingAppointmentId === nextVisit.id}
                              onClick={() => onCancelAppointment(nextVisit.id)}
                              className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                            >
                              {cancellingAppointmentId === nextVisit.id
                                ? copy.cancellingLabel
                                : copy.cancelVisitCta}
                            </UiButton>
                          ) : null}
                        </div>
                      </div>
                    );
                  })()
                ) : (
                  <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-[#FAFBFD] p-4 sm:flex-row sm:items-center">
                    <div className="space-y-0.5">
                      <p className="text-xs font-bold text-[#0B192C]">
                        {copy.noUpcomingTitle}
                      </p>
                      <p className="text-xs text-slate-500">
                        {copy.noUpcomingBody}
                      </p>
                    </div>
                    <UiLinkButton href="/booking" size="sm" pill className="shrink-0">
                      {copy.bookSpecialistCta}
                    </UiLinkButton>
                  </div>
                )}
              </section>

              {/* Ready QR Prescriptions Preview */}
              {activeRxList.length > 0 ? (
                <section className="space-y-3 rounded-2xl bg-white p-5 shadow-[0_2px_16px_-8px_rgba(11,25,44,0.06)] ring-1 ring-slate-900/[0.06]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-[#0B192C]">
                      {copy.activeRxHeading} ({activeRxList.length})
                    </h2>
                    <div className="flex items-center gap-3">
                      <Link
                        href="/pharmacy"
                        className="text-xs font-semibold text-[#0066CC] hover:underline"
                      >
                        {copy.redeemAtPharmacyCta}
                      </Link>
                      <button
                        type="button"
                        onClick={() => onSelectTab("records")}
                        className="text-xs font-semibold text-slate-500 hover:text-[#0B192C]"
                      >
                        {copy.viewAllCta} →
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {activeRxList.slice(0, 2).map((rx) => (
                      <QrPrescriptionCard key={rx.id} prescription={rx} />
                    ))}
                  </div>
                </section>
              ) : null}

              {/* Recent Pharmacy Orders Preview */}
              {pharmacyOrders.length > 0 ? (
                <section className="space-y-3 rounded-2xl bg-white p-5 shadow-[0_2px_16px_-8px_rgba(11,25,44,0.06)] ring-1 ring-slate-900/[0.06]">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-[#0B192C]">
                      {copy.recentOrdersHeading}
                    </h2>
                    <button
                      type="button"
                      onClick={() => onSelectTab("activity")}
                      className="text-xs font-semibold text-slate-500 hover:text-[#0B192C]"
                    >
                      {copy.viewAllCta} →
                    </button>
                  </div>
                  <div className="space-y-2">
                    {pharmacyOrders.slice(0, 2).map((ord) => {
                      const statusMeta = copy.orderStatusLabels[ord.status];
                      return (
                        <div
                          key={ord.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-[#FAFBFD] px-3.5 py-2.5 text-xs"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <Package
                              className="h-4 w-4 shrink-0 text-slate-400"
                              aria-hidden="true"
                            />
                            <div className="min-w-0">
                              <p className="truncate font-bold text-[#0B192C]">
                                <bdi dir="auto">{ord.facilityName}</bdi>
                              </p>
                              <p className="font-mono-tabular truncate text-[11px] text-slate-500">
                                {copy.orderReceiptPrefix}{" "}
                                {ord.receiptNumber ?? ord.id.slice(0, 8)} ·{" "}
                                {(ord.totalMinor / 100).toFixed(2)}{" "}
                                {ord.currencyCode}
                              </p>
                            </div>
                          </div>
                          <UiBadge tone={statusMeta.tone}>
                            {statusMeta.label}
                          </UiBadge>
                        </div>
                      );
                    })}
                  </div>
                </section>
              ) : null}
            </>
          )}
        </div>

        {/* Right Secondary Column (4 cols): Emergency Medical ID + Saved Care Team */}
        <div className="space-y-4 lg:col-span-4">
          {session ? (
            <section className="space-y-3.5 rounded-2xl bg-[#0B192C] p-5 text-white shadow-[0_14px_34px_-16px_rgba(11,25,44,0.45)]">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-white/60">
                    {copy.emergencyCardTitle}
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-white">
                    <bdi dir="auto">{session.user.fullName}</bdi>
                  </p>
                </div>
                <span className="inline-flex items-center rounded-full bg-white/15 px-3 py-1 font-mono-tabular text-xs font-bold text-white">
                  {bloodTypeText}
                </span>
              </div>

              <div className="space-y-2 border-t border-white/10 pt-3 text-xs">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-white/55">
                    {copy.emergencyAllergies}
                  </p>
                  {allergies.length > 0 ? (
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {allergies.slice(0, 4).map((al) => (
                        <span
                          key={al.allergen}
                          className="inline-flex items-center gap-1 rounded-full bg-rose-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-rose-200"
                        >
                          <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                          <span>{al.allergen}</span>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-0.5 text-white/75">
                      {copy.emergencyNoAllergies}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-white/55">
                      {copy.emergencyContact}
                    </p>
                    {medicalProfile?.emergencyContactPhone ? (
                      <a
                        href={`tel:${medicalProfile.emergencyContactPhone}`}
                        className="mt-0.5 inline-flex max-w-full items-center gap-1 truncate font-mono-tabular text-[11px] font-semibold text-emerald-300 hover:underline"
                      >
                        <PhoneCall className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span className="truncate">
                          {medicalProfile.emergencyContactName ||
                            medicalProfile.emergencyContactPhone}
                        </span>
                      </a>
                    ) : (
                      <p className="mt-0.5 text-[11px] text-white/60">
                        {copy.emergencyNotSet}
                      </p>
                    )}
                  </div>

                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-white/55">
                      {copy.emergencyInsurance}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] font-semibold text-white/90">
                      {primaryInsurance
                        ? primaryInsurance.providerName
                        : copy.emergencyNotSet}
                    </p>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSelectTab("safety")}
                className="flex h-9 w-full items-center justify-center rounded-full bg-white text-xs font-semibold text-[#0B192C] transition hover:bg-slate-100"
              >
                {copy.editMedicalIdCta}
              </button>
            </section>
          ) : (
            <section className="space-y-3 rounded-2xl bg-[#0B192C] p-5 text-white shadow-[0_14px_34px_-16px_rgba(11,25,44,0.45)]">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-rose-500/20 text-rose-300">
                  <Ambulance className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-white">
                    {copy.guestEmergencyTitle}
                  </h2>
                  <p className="font-mono-tabular text-[11px] text-white/65">
                    SAMU · {hotline}
                  </p>
                </div>
              </div>
              <p className="text-xs leading-relaxed text-white/75">
                {copy.guestEmergencyBody}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <Link
                  href="/map?fastBook=1"
                  className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full bg-white px-3.5 text-xs font-semibold text-[#0B192C] transition hover:bg-slate-100"
                >
                  <Ambulance className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{copy.requestAmbulanceCta}</span>
                </Link>
                <a
                  href={`tel:${hotline}`}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-white/20 px-3.5 font-mono-tabular text-xs font-semibold text-white transition hover:bg-white/10"
                >
                  <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {copy.callEmergencyPrefix} {hotline}
                  </span>
                </a>
              </div>
            </section>
          )}

          {/* Saved Care Team (Bookmarks) */}
          <section className="space-y-3 rounded-2xl bg-white p-5 shadow-[0_2px_16px_-8px_rgba(11,25,44,0.06)] ring-1 ring-slate-900/[0.06]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#0B192C]">
                <BookmarkCheck
                  className="h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />
                <span>{copy.savedTeamHeading}</span>
              </h2>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono-tabular text-[11px] font-bold text-slate-600">
                {bookmarks.length}
              </span>
            </div>

            {bookmarks.length === 0 ? (
              <div className="space-y-2.5 rounded-xl bg-[#FAFBFD] p-3.5 text-xs ring-1 ring-slate-900/[0.04]">
                <p className="font-semibold text-[#0B192C]">
                  {copy.savedTeamEmpty}
                </p>
                <p className="text-[11px] leading-relaxed text-slate-500">
                  {copy.savedTeamEmptyHint}
                </p>
                <UiLinkButton href="/booking" size="sm" variant="outline" pill>
                  {copy.browseDoctorsCta}
                </UiLinkButton>
              </div>
            ) : (
              <ul className="space-y-2">
                {bookmarks.slice(0, 6).map((item) => (
                  <li
                    key={`${item.kind}-${item.id}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-[#FAFBFD] p-2.5 text-xs"
                  >
                    <Link
                      href={item.href}
                      className="flex min-w-0 flex-1 items-center gap-2.5"
                    >
                      <EntityAvatar
                        name={item.title}
                        role={resolveBookmarkAvatarRole(item.kind)}
                        size="xs"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-[#0B192C]">
                          <bdi dir="auto">{item.title}</bdi>
                        </p>
                        <p className="truncate text-[11px] text-slate-500">
                          <bdi dir="auto">{item.subtitle}</bdi>
                        </p>
                      </div>
                    </Link>
                    <BookmarkButton compact entry={item} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
