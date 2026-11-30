"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  computeVisitCountdown,
  type AppointmentStatus,
  type AppointmentSummary,
  type DispatchRequestSummary,
  type LocaleCode,
  type PharmacyOrderSummary,
  type VisitCountdownTone,
} from "@medisync/contracts";
import {
  Ambulance,
  CalendarClock,
  CalendarPlus,
  MapPin,
  Package,
  Search,
  Truck,
  Video,
  X,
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
import { EntityAvatar } from "@/shared/ui/EntityAvatar";
import { UiBadge, UiButton, UiLinkButton, type UiBadgeTone } from "@/shared/ui/primitives";
import type { CareDashboardCopy } from "../care-dashboard-copy";

type TimelineFilter = "ALL" | "VISITS" | "PHARMACY" | "TRANSPORT";

interface PatientCareTimelineProps {
  copy: CareDashboardCopy;
  locale: LocaleCode;
  appointments: readonly AppointmentSummary[];
  pharmacyOrders: readonly PharmacyOrderSummary[];
  dispatches: readonly DispatchRequestSummary[];
  cancellingAppointmentId: string | null;
  onCancelAppointment: (appointmentId: string) => void;
}

const COUNTDOWN_TONE: Record<VisitCountdownTone, UiBadgeTone> = {
  urgent: "red",
  upcoming: "amber",
  future: "teal",
  past: "slate",
};

function formatAppointmentStatus(
  status: AppointmentStatus,
  locale: LocaleCode,
): { label: string; tone: UiBadgeTone } {
  const toneMap: Record<AppointmentStatus, UiBadgeTone> = {
    CONFIRMED: "teal",
    CHECKED_IN: "amber",
    COMPLETED: "emerald",
    CANCELLED: "slate",
    NO_SHOW: "red",
  };
  const labelMap: Record<LocaleCode, Record<AppointmentStatus, string>> = {
    en: {
      CONFIRMED: "Confirmed",
      CHECKED_IN: "Checked In",
      COMPLETED: "Completed",
      CANCELLED: "Cancelled",
      NO_SHOW: "Missed",
    },
    fr: {
      CONFIRMED: "Confirmé",
      CHECKED_IN: "Arrivé",
      COMPLETED: "Terminé",
      CANCELLED: "Annulé",
      NO_SHOW: "Absent",
    },
    ar: {
      CONFIRMED: "مؤكد",
      CHECKED_IN: "حاضر",
      COMPLETED: "مكتمل",
      CANCELLED: "ملغى",
      NO_SHOW: "لم يحضر",
    },
  };
  return {
    label: labelMap[locale][status] ?? status,
    tone: toneMap[status],
  };
}

function formatMoney(minor: number, currency: string): string {
  return `${(minor / 100).toFixed(2)} ${currency}`;
}

/** Unified, filterable timeline of patient appointments, pharmacy orders & medical transport dispatches. */
export function PatientCareTimeline({
  copy,
  locale,
  appointments,
  pharmacyOrders,
  dispatches,
  cancellingAppointmentId,
  onCancelAppointment,
}: PatientCareTimelineProps) {
  const [filter, setFilter] = useState<TimelineFilter>("ALL");
  const [query, setQuery] = useState("");
  const normalizedQuery = query.trim().toLowerCase();

  const filteredAppointments = useMemo(() => {
    if (filter !== "ALL" && filter !== "VISITS") return [];
    return [...appointments]
      .filter((a) => {
        if (!normalizedQuery) return true;
        return `${a.doctorName} ${a.facilityName} ${a.specialty} ${a.reason ?? ""}`
          .toLowerCase()
          .includes(normalizedQuery);
      })
      .sort(
        (a, b) =>
          new Date(b.slotStartIso).getTime() -
          new Date(a.slotStartIso).getTime(),
      );
  }, [appointments, filter, normalizedQuery]);

  const filteredOrders = useMemo(() => {
    if (filter !== "ALL" && filter !== "PHARMACY") return [];
    return [...pharmacyOrders]
      .filter((o) => {
        if (!normalizedQuery) return true;
        const items = o.items.map((i) => i.productName).join(" ");
        return `${o.facilityName} ${o.receiptNumber ?? o.id} ${items}`
          .toLowerCase()
          .includes(normalizedQuery);
      })
      .sort(
        (a, b) =>
          new Date(b.createdAtIso).getTime() -
          new Date(a.createdAtIso).getTime(),
      );
  }, [pharmacyOrders, filter, normalizedQuery]);

  const filteredDispatches = useMemo(() => {
    if (filter !== "ALL" && filter !== "TRANSPORT") return [];
    return [...dispatches]
      .filter((d) => {
        if (!normalizedQuery) return true;
        return `${d.status} ${d.pickupAddress} ${d.notes ?? ""}`
          .toLowerCase()
          .includes(normalizedQuery);
      })
      .sort(
        (a, b) =>
          new Date(b.createdAtIso).getTime() -
          new Date(a.createdAtIso).getTime(),
      );
  }, [dispatches, filter, normalizedQuery]);

  const totalVisible =
    filteredAppointments.length +
    filteredOrders.length +
    filteredDispatches.length;

  return (
    <section className="space-y-4">
      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl bg-white p-3.5 shadow-[0_2px_16px_-8px_rgba(11,25,44,0.06)] ring-1 ring-slate-900/[0.06] sm:p-4">
        <div className="atlas-no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto rounded-full bg-slate-100/90 p-1 ring-1 ring-slate-900/[0.05]">
          {(
            [
              {
                id: "ALL" as const,
                label: `${copy.filterAll} (${appointments.length + pharmacyOrders.length + dispatches.length})`,
              },
              {
                id: "VISITS" as const,
                label: `${copy.filterVisits} (${appointments.length})`,
              },
              {
                id: "PHARMACY" as const,
                label: `${copy.filterPharmacy} (${pharmacyOrders.length})`,
              },
              {
                id: "TRANSPORT" as const,
                label: `${copy.filterAmbulance} (${dispatches.length})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={filter === tab.id}
              onClick={() => setFilter(tab.id)}
              className={`h-7 shrink-0 whitespace-nowrap rounded-full px-3 text-xs font-semibold transition ${
                filter === tab.id
                  ? "bg-[#0B192C] text-white shadow-2xs"
                  : "text-slate-600 hover:text-[#0B192C]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex h-9 min-w-[200px] flex-1 items-center gap-2 rounded-full border border-slate-200/85 bg-[#FAFBFD] px-3 transition-colors focus-within:border-[#0B192C]/40 focus-within:bg-white sm:max-w-xs">
          <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            aria-label={copy.searchTimelinePlaceholder}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={copy.searchTimelinePlaceholder}
            className="min-w-0 flex-1 bg-transparent text-xs font-medium text-[#0B192C] placeholder:text-slate-400 focus:outline-none"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="rounded-full p-0.5 text-slate-400 hover:text-[#0B192C]"
              aria-label={
                locale === "fr"
                  ? "Effacer le filtre"
                  : locale === "ar"
                    ? "مسح التصفية"
                    : "Clear filter"
              }
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>

      {totalVisible === 0 ? (
        <div className="space-y-3 rounded-2xl bg-white p-10 text-center ring-1 ring-slate-900/[0.06]">
          <CalendarClock
            className="mx-auto h-7 w-7 text-slate-400"
            aria-hidden="true"
          />
          <p className="text-sm font-semibold text-[#0B192C]">
            {copy.timelineEmpty}
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            <UiLinkButton href="/booking" size="sm" pill>
              {copy.bookSpecialistCta}
            </UiLinkButton>
            <UiLinkButton href="/pharmacy" size="sm" variant="outline" pill>
              {copy.openPharmacyCta}
            </UiLinkButton>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Visits */}
          {filteredAppointments.length > 0 ? (
            <div className="space-y-2.5">
              <h3 className="flex items-center gap-2 px-0.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {copy.filterVisits} ({filteredAppointments.length})
                </span>
              </h3>
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                {filteredAppointments.map((appt) => {
                  const statusMeta = formatAppointmentStatus(
                    appt.status,
                    locale,
                  );
                  const dateLabel = formatLocalDateFromIso(
                    appt.slotStartIso,
                    locale,
                  );
                  const timeWindow = formatSlotRangeLocal(
                    appt.slotStartIso,
                    appt.slotEndIso,
                    locale,
                  );
                  const isFuture =
                    new Date(appt.slotStartIso).getTime() > Date.now();
                  const isActiveVisit =
                    appt.status === "CONFIRMED" || appt.status === "CHECKED_IN";
                  const countdown = isActiveVisit
                    ? computeVisitCountdown(appt.slotStartIso, Date.now(), locale)
                    : null;
                  const localizedSpec = formatSpecialtyLabel(
                    appt.specialty,
                    locale,
                  );

                  return (
                    <article
                      key={appt.id}
                      className="flex flex-col justify-between gap-3 rounded-2xl bg-white p-4 shadow-[0_2px_16px_-8px_rgba(11,25,44,0.06)] ring-1 ring-slate-900/[0.06]"
                    >
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono-tabular text-xs font-bold text-[#0B192C]">
                            {dateLabel} · <span dir="ltr">{timeWindow}</span>
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {countdown && isFuture ? (
                              <UiBadge tone={COUNTDOWN_TONE[countdown.tone]}>
                                {countdown.label}
                              </UiBadge>
                            ) : null}
                            <UiBadge tone={statusMeta.tone}>
                              {statusMeta.label}
                            </UiBadge>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <EntityAvatar
                            name={appt.doctorName}
                            role="DOCTOR"
                            specialty={appt.specialty}
                            avatarUrl={appt.doctorAvatarUrl ?? null}
                            size="sm"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-bold text-[#0B192C]">
                              <bdi dir="auto">{appt.doctorName}</bdi>
                            </p>
                            <p className="truncate text-xs text-slate-500">
                              {localizedSpec} ·{" "}
                              <bdi dir="auto">{appt.facilityName}</bdi>
                            </p>
                            <p className="mt-0.5 text-[11px] font-medium text-slate-400">
                              {formatVisitMode(appt.visitMode, locale)}
                            </p>
                          </div>
                        </div>

                        {appt.reason ? (
                          <p className="rounded-xl bg-[#FAFBFD] px-3 py-2 text-[11px] text-slate-600 ring-1 ring-slate-900/[0.04]">
                            {appt.reason}
                          </p>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
                        {appt.visitMode === "TELEHEALTH" && isActiveVisit ? (
                          <Link
                            href={`/consultation/${encodeURIComponent(appt.id)}`}
                            className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#0B192C] px-3.5 text-[11px] font-semibold text-white transition hover:bg-[#172A45]"
                          >
                            <Video className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{formatVisitMode("TELEHEALTH", locale)}</span>
                          </Link>
                        ) : null}

                        {isActiveVisit ? (
                          <button
                            type="button"
                            onClick={() => downloadAppointmentIcs(appt, locale)}
                            className="inline-flex h-8 items-center gap-1 rounded-full border border-slate-200/85 bg-[#FAFBFD] px-3 text-[11px] font-semibold text-[#0B192C] transition hover:border-slate-300 hover:bg-white"
                          >
                            <CalendarPlus
                              className="h-3.5 w-3.5 text-slate-400"
                              aria-hidden="true"
                            />
                            <span>{copy.addToCalendar}</span>
                          </button>
                        ) : null}

                        <Link
                          href={`/map?facilityId=${encodeURIComponent(appt.facilityId)}`}
                          className="inline-flex h-8 items-center gap-1 rounded-full border border-slate-200/85 bg-[#FAFBFD] px-3 text-[11px] font-semibold text-[#0B192C] transition hover:border-slate-300 hover:bg-white"
                        >
                          <MapPin
                            className="h-3.5 w-3.5 text-slate-400"
                            aria-hidden="true"
                          />
                          <span>{copy.viewMap}</span>
                        </Link>

                        {appt.status === "CONFIRMED" && isFuture ? (
                          <>
                            <Link
                              href={`/booking?reschedule=${encodeURIComponent(appt.id)}`}
                              className="inline-flex h-8 items-center rounded-full border border-slate-200/85 bg-white px-3 text-[11px] font-semibold text-[#0B192C] transition hover:border-slate-300"
                            >
                              {copy.rescheduleCta}
                            </Link>
                            <UiButton
                              size="sm"
                              variant="ghost"
                              pill
                              disabled={cancellingAppointmentId === appt.id}
                              onClick={() => onCancelAppointment(appt.id)}
                              className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                            >
                              {cancellingAppointmentId === appt.id
                                ? copy.cancellingLabel
                                : copy.cancelVisitCta}
                            </UiButton>
                          </>
                        ) : null}
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* Pharmacy Orders */}
          {filteredOrders.length > 0 ? (
            <div className="space-y-2.5">
              <h3 className="flex items-center gap-2 px-0.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                <Package className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {copy.filterPharmacy} ({filteredOrders.length})
                </span>
              </h3>
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                {filteredOrders.map((order) => {
                  const statusMeta = copy.orderStatusLabels[order.status];
                  const itemCount = order.items.reduce(
                    (sum, it) => sum + it.quantity,
                    0,
                  );
                  return (
                    <article
                      key={order.id}
                      className="flex flex-col justify-between gap-3 rounded-2xl bg-white p-4 shadow-[0_2px_16px_-8px_rgba(11,25,44,0.06)] ring-1 ring-slate-900/[0.06]"
                    >
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono-tabular text-xs font-bold text-[#0B192C]">
                            {copy.orderReceiptPrefix}{" "}
                            {order.receiptNumber ?? order.id.slice(0, 8)}
                          </span>
                          <UiBadge tone={statusMeta.tone}>
                            {statusMeta.label}
                          </UiBadge>
                        </div>

                        <div>
                          <p className="truncate text-sm font-bold text-[#0B192C]">
                            <bdi dir="auto">{order.facilityName}</bdi>
                          </p>
                          <p className="mt-0.5 truncate text-xs text-slate-500">
                            {order.items
                              .slice(0, 2)
                              .map((i) => `${i.quantity}× ${i.productName}`)
                              .join(" · ")}
                            {order.items.length > 2
                              ? ` +${order.items.length - 2}`
                              : ""}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1.5">
                            {order.fulfillmentMode === "COURIER_DELIVERY" ? (
                              <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <Package className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            <span>
                              {order.fulfillmentMode === "COURIER_DELIVERY"
                                ? copy.orderCourierLabel
                                : copy.orderPickupLabel}{" "}
                              · {itemCount}{" "}
                              {itemCount === 1 ? copy.itemWord : copy.itemsWord}
                            </span>
                          </span>
                          <span
                            dir="ltr"
                            className="font-mono-tabular text-sm font-bold text-[#0B192C]"
                          >
                            {formatMoney(order.totalMinor, order.currencyCode)}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
                        {order.dispatchRequestId ? (
                          <Link
                            href="/map?layer=DRIVER"
                            className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#0B192C] px-3.5 text-[11px] font-semibold text-white transition hover:bg-[#172A45]"
                          >
                            <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{copy.trackCourierCta}</span>
                          </Link>
                        ) : null}
                        <Link
                          href={`/pharmacy?facilityId=${encodeURIComponent(order.facilityId)}`}
                          className="inline-flex h-8 items-center rounded-full border border-slate-200/85 bg-[#FAFBFD] px-3 text-[11px] font-semibold text-[#0B192C] transition hover:border-slate-300 hover:bg-white"
                        >
                          {copy.reorderCta}
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* Medical Transport Dispatches */}
          {filteredDispatches.length > 0 ? (
            <div className="space-y-2.5">
              <h3 className="flex items-center gap-2 px-0.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                <Ambulance className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {copy.filterAmbulance} ({filteredDispatches.length})
                </span>
              </h3>
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                {filteredDispatches.map((ride) => (
                  <article
                    key={ride.id}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-[0_2px_16px_-8px_rgba(11,25,44,0.06)] ring-1 ring-slate-900/[0.06]"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-[#0B192C]">
                          {copy.medicalTransportTitle}
                        </span>
                        <UiBadge
                          tone={
                            ride.status === "COMPLETED"
                              ? "emerald"
                              : ride.status === "CANCELLED"
                                ? "slate"
                                : "amber"
                          }
                        >
                          {formatDispatchStatus(ride.status, locale)}
                        </UiBadge>
                      </div>
                      <p className="font-mono-tabular text-xs text-slate-500">
                        {formatLocalDateFromIso(ride.createdAtIso, locale)}
                        {ride.notes ? ` · ${ride.notes}` : ""}
                      </p>
                    </div>
                    <Link
                      href="/map?layer=DRIVER"
                      className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full bg-[#0B192C] px-3.5 text-[11px] font-semibold text-white transition hover:bg-[#172A45]"
                    >
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{copy.openLiveMapCta}</span>
                    </Link>
                  </article>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
