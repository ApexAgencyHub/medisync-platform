"use client";

import { useState } from "react";
import Link from "next/link";
import type {
  AppointmentStatus,
  AppointmentSummary,
} from "@medisync/contracts";
import {
  CalendarClock,
  CalendarPlus,
  MapPin,
  Video,
} from "lucide-react";
import {
  formatCountryDisplayName,
  formatVisitMode,
} from "@/shared/i18n/human-labels";
import { useLocale } from "@/shared/i18n/locale-store";
import { formatSpecialtyLabel } from "@/shared/i18n/specialties";
import { EntityAvatar } from "@/shared/ui/EntityAvatar";
import { UiBadge, UiButton } from "@/shared/ui/primitives";
import { BOOKING_COPY } from "../booking-i18n";
import {
  downloadAppointmentIcs,
  formatLocalDateFromIso,
  formatSlotRangeLocal,
  getAppointmentStatusMeta,
} from "./booking-utils";

interface AppointmentsListPanelProps {
  appointments: readonly AppointmentSummary[];
  countryCode: string;
  hasSession: boolean;
  canManageStatus: boolean;
  busy: boolean;
  onTransitionStatus: (appointmentId: string, status: AppointmentStatus) => void;
  onRescheduleAppointment: (appointment: AppointmentSummary) => void;
  onBrowseSlots: () => void;
}

type VisitStatusFilter = "ALL" | "UPCOMING" | "COMPLETED" | "CANCELLED";

/** Focused appointment history, calendar export (.ics), map link, reschedule & status transitions. */
export function AppointmentsListPanel({
  appointments,
  countryCode,
  hasSession,
  canManageStatus,
  busy,
  onTransitionStatus,
  onRescheduleAppointment,
  onBrowseSlots,
}: AppointmentsListPanelProps) {
  const { locale, isRtl } = useLocale();
  const copy = BOOKING_COPY[locale];
  const [statusFilter, setStatusFilter] = useState<VisitStatusFilter>("ALL");

  const hasAny = appointments.length > 0;
  const countryDisplay = formatCountryDisplayName(
    countryCode,
    countryCode,
    locale,
  );

  const filteredAppointments = appointments.filter((appt) => {
    if (statusFilter === "UPCOMING") {
      if (appt.status === "CHECKED_IN") return true;
      if (appt.status !== "CONFIRMED") return false;
      const endMs = new Date(appt.slotEndIso).getTime();
      return Number.isNaN(endMs) || endMs >= Date.now();
    }
    if (statusFilter === "COMPLETED") return appt.status === "COMPLETED";
    if (statusFilter === "CANCELLED") {
      return appt.status === "CANCELLED" || appt.status === "NO_SHOW";
    }
    return true;
  });

  return (
    <section
      dir={isRtl ? "rtl" : "ltr"}
      className="rounded-2xl bg-white p-4 shadow-[0_2px_16px_-8px_rgba(11,25,44,0.06)] ring-1 ring-slate-900/[0.06] sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-100 pb-3.5">
        <div>
          <h2 className="text-base font-bold tracking-[-0.01em] text-[#0B192C]">
            {copy.appointmentsHeading}
          </h2>
          <p className="text-xs text-slate-500">
            {copy.appointmentsSub} {countryDisplay}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {appointments.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1 rounded-full bg-slate-100/90 p-1 ring-1 ring-slate-900/[0.05]">
              {(
                [
                  { id: "ALL", label: copy.filterAll },
                  { id: "UPCOMING", label: copy.filterUpcoming },
                  { id: "COMPLETED", label: copy.filterCompleted },
                  { id: "CANCELLED", label: copy.filterCancelled },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={statusFilter === opt.id}
                  onClick={() => setStatusFilter(opt.id)}
                  className={`h-7 rounded-full px-3 text-xs font-semibold transition ${
                    statusFilter === opt.id
                      ? "bg-[#0B192C] text-white shadow-2xs"
                      : "text-slate-600 hover:text-[#0B192C]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          ) : null}

          {!hasSession ? (
            <Link
              href="/portal"
              className="inline-flex h-9 items-center rounded-full border border-slate-200/85 bg-[#FAFBFD] px-3.5 text-xs font-semibold text-[#0B192C] transition hover:border-slate-300 hover:bg-white"
            >
              {copy.portalSignInCta}
            </Link>
          ) : null}
        </div>
      </div>

      {!hasAny ? (
        <div className="mt-4 rounded-2xl border border-slate-200/85 bg-white p-6 text-center">
          <CalendarClock
            className="mx-auto h-6 w-6 text-[#0066CC]"
            aria-hidden="true"
          />
          <p className="mt-2 text-xs font-medium text-slate-700">
            {copy.noAppointmentsPrefix} {countryDisplay}.{" "}
            {copy.noAppointmentsSuffix}
          </p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <UiButton size="sm" onClick={onBrowseSlots}>
              {copy.browseOpenSlotsCta}
            </UiButton>
            <Link
              href="/patient"
              className="inline-flex min-h-[34px] items-center rounded-xl bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 shadow-2xs transition hover:text-[#0066CC]"
            >
              {copy.openMyCareCta}
            </Link>
          </div>
        </div>
      ) : filteredAppointments.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-slate-200/85 bg-white p-6 text-center text-xs text-slate-600">
          {copy.noMatchingStatus}
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          {filteredAppointments.map((appt) => {
            const statusMeta = getAppointmentStatusMeta(appt.status, locale);
            const dateText = formatLocalDateFromIso(appt.slotStartIso, locale);
            const timeWindow = formatSlotRangeLocal(
              appt.slotStartIso,
              appt.slotEndIso,
              locale,
            );
            const isFutureStart =
              new Date(appt.slotStartIso).getTime() > Date.now();
            const localizedSpecialty = formatSpecialtyLabel(
              appt.specialty,
              locale,
            );

            return (
              <article
                key={appt.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-4 text-xs"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-tabular font-bold text-slate-900">
                      {dateText} · <span dir="ltr">{timeWindow}</span>
                    </span>
                    <UiBadge tone={statusMeta.tone}>{statusMeta.label}</UiBadge>
                  </div>

                  <div className="mt-2.5 flex items-center gap-2.5">
                    <EntityAvatar
                      name={appt.doctorName}
                      role="DOCTOR"
                      specialty={appt.specialty}
                      subtitle={`${localizedSpecialty} · ${appt.facilityName}`}
                      avatarUrl={appt.doctorAvatarUrl ?? null}
                      size="xs"
                      zoomable
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-slate-900">
                        <bdi dir="auto">{appt.doctorName}</bdi> ·{" "}
                        <span className="text-[#0066CC]">
                          {localizedSpecialty}
                        </span>
                      </p>
                      <p className="truncate text-slate-600">
                        {formatVisitMode(appt.visitMode, locale)} ·{" "}
                        <bdi dir="auto">{appt.facilityName}</bdi>
                      </p>
                    </div>
                  </div>

                  {appt.reason ? (
                    <p className="mt-2.5 rounded-xl border border-slate-200/85 bg-[#FAFBFD] px-3 py-1.5 text-[11px] text-slate-600 ">
                      {appt.reason}
                    </p>
                  ) : null}
                </div>

                <div className="mt-3.5 flex flex-wrap items-center gap-1.5 border-t border-slate-100/90 pt-3">
                  {appt.visitMode === "TELEHEALTH" &&
                  (appt.status === "CONFIRMED" || appt.status === "CHECKED_IN") ? (
                    <Link
                      href={`/consultation/${encodeURIComponent(appt.id)}`}
                      className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#0B192C] px-3.5 text-[11px] font-semibold text-white shadow-2xs transition hover:bg-[#172A45]"
                    >
                      <Video className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{copy.joinVideoCall}</span>
                    </Link>
                  ) : null}

                  {appt.status === "CONFIRMED" || appt.status === "CHECKED_IN" ? (
                    <button
                      type="button"
                      onClick={() => downloadAppointmentIcs(appt, locale)}
                      className="inline-flex h-8 items-center gap-1 rounded-full border border-slate-200/85 bg-[#FAFBFD] px-3 text-[11px] font-semibold text-[#0B192C] transition hover:border-slate-300 hover:bg-white"
                    >
                      <CalendarPlus className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                      <span>{copy.addToCalendar}</span>
                    </button>
                  ) : null}

                  <Link
                    href={`/map?facilityId=${encodeURIComponent(appt.facilityId)}`}
                    className="inline-flex h-8 items-center gap-1 rounded-full border border-slate-200/85 bg-[#FAFBFD] px-3 text-[11px] font-semibold text-[#0B192C] transition hover:border-slate-300 hover:bg-white"
                  >
                    <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    <span>{copy.viewMap}</span>
                  </Link>

                  {appt.status === "CONFIRMED" && isFutureStart ? (
                    <UiButton
                      size="sm"
                      variant="secondary"
                      disabled={busy}
                      onClick={() => onRescheduleAppointment(appt)}
                      className="rounded-full"
                    >
                      {copy.rescheduleVisit}
                    </UiButton>
                  ) : null}

                  {appt.status === "CONFIRMED" &&
                  (canManageStatus || isFutureStart) ? (
                    <UiButton
                      size="sm"
                      variant="secondary"
                      disabled={busy}
                      onClick={() => onTransitionStatus(appt.id, "CANCELLED")}
                      className="rounded-full"
                    >
                      {copy.cancelVisit}
                    </UiButton>
                  ) : null}
                  {canManageStatus && appt.status === "CONFIRMED" ? (
                    <UiButton
                      size="sm"
                      disabled={busy}
                      onClick={() => onTransitionStatus(appt.id, "CHECKED_IN")}
                      className="rounded-full"
                    >
                      {copy.checkIn}
                    </UiButton>
                  ) : null}
                  {canManageStatus && appt.status === "CHECKED_IN" ? (
                    <UiButton
                      size="sm"
                      disabled={busy}
                      onClick={() => onTransitionStatus(appt.id, "COMPLETED")}
                      className="rounded-full"
                    >
                      {copy.completeVisit}
                    </UiButton>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
