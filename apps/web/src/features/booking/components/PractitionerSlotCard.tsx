"use client";

import type { AvailableSlot, VisitMode } from "@medisync/contracts";
import {
  ArrowRight,
  CalendarClock,
  Clock,
  Home,
  MapPin,
  ShieldCheck,
  Stethoscope,
  Video,
} from "lucide-react";
import { formatVisitMode } from "@/shared/i18n/human-labels";
import { useLocale } from "@/shared/i18n/locale-store";
import { formatSpecialtyLabel } from "@/shared/i18n/specialties";
import { BookmarkButton } from "@/shared/ui/BookmarkButton";
import {
  resolveDefaultAvatar,
  resolveFacilityPicture,
} from "@/shared/ui/EntityAvatar";
import { useImageLightbox } from "@/shared/ui/ImageLightboxProvider";
import { UiButton } from "@/shared/ui/primitives";
import { BOOKING_COPY } from "../booking-i18n";
import { formatSlotTimeLocal, isNurseSpecialty } from "./booking-utils";

export interface EnrichedProviderGroup {
  key: string;
  doctorUserId: string;
  doctorName: string;
  specialty: string;
  facilityId: string;
  facilityName: string;
  facilityAddress: string | null;
  avatarUrl: string | null;
  licenseNumber: string | null;
  bio: string | null;
  acceptedInsurances: readonly string[];
  languagesSpoken: readonly string[];
  credentialVerified: boolean;
  telehealthEnabled: boolean;
  consultationFeeMinor: number;
  countryCode: string;
  slots: AvailableSlot[];
}

interface PractitionerSlotCardProps {
  group: EnrichedProviderGroup;
  currencyCode: string;
  selectedWeekdayLabel: string;
  nextOpenDay?: { isoDate: string; label: string } | null;
  onJumpToDate?: (isoDate: string) => void;
  onOpenSchedule: (initialSlotKey?: string, preferredMode?: VisitMode) => void;
}

const MAX_QUICK_SLOTS = 4;

/**
 * Swiss-Medical Ceramic practitioner scheduling card with 1-click quick-slot time pills,
 * off-day next-open jump, localized specialty, verified credentials & insurance tags.
 */
export function PractitionerSlotCard({
  group,
  currencyCode,
  selectedWeekdayLabel,
  nextOpenDay,
  onJumpToDate,
  onOpenSchedule,
}: PractitionerSlotCardProps) {
  const { locale } = useLocale();
  const copy = BOOKING_COPY[locale];
  const { openImage } = useImageLightbox();
  const nurseTrack = isNurseSpecialty(group.specialty);
  const localizedSpecialty = formatSpecialtyLabel(group.specialty, locale);
  const openSlots = group.slots.filter((s) => s.isAvailable);
  const quickSlots = openSlots.slice(0, MAX_QUICK_SLOTS);
  const remainingCount = Math.max(0, openSlots.length - quickSlots.length);
  const firstMode = group.slots[0]?.visitMode ?? "IN_PERSON";
  const displayedInsurances = group.acceptedInsurances.slice(0, 2);
  const extraInsuranceCount = Math.max(
    0,
    group.acceptedInsurances.length - displayedInsurances.length,
  );

  const primaryPhoto =
    group.avatarUrl ??
    resolveDefaultAvatar(group.doctorName, "DOCTOR", group.specialty);
  const workplacePhoto = resolveFacilityPicture(
    nurseTrack ? "HOSPITAL" : "CLINIC",
  );

  return (
    <li className="flex min-w-0 flex-col justify-between gap-3.5 overflow-hidden rounded-2xl bg-white p-4 shadow-[0_2px_16px_-8px_rgba(11,25,44,0.06)] ring-1 ring-slate-900/[0.06] transition hover:shadow-[0_14px_30px_-14px_rgba(11,25,44,0.12)] hover:ring-slate-900/[0.09] sm:p-4.5">
      {/* Top Practitioner & Facility Identity */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <button
            type="button"
            onClick={() =>
              openImage({
                src: primaryPhoto,
                alt: group.doctorName,
                primaryLabel: nurseTrack
                  ? copy.cardNursePortrait
                  : copy.cardDoctorPortrait,
                secondarySrc: workplacePhoto,
                secondaryAlt: group.facilityName,
                secondaryLabel: nurseTrack
                  ? copy.cardCareHub
                  : copy.cardClinicInterior,
                title: group.doctorName,
                subtitle: `${localizedSpecialty} · ${group.facilityName}`,
                badge: localizedSpecialty,
                specs: [
                  { label: copy.cardSpecialtyLabel, value: localizedSpecialty },
                  { label: copy.cardFacilityLabel, value: group.facilityName },
                  ...(group.facilityAddress
                    ? [{ label: copy.cardAddressLabel, value: group.facilityAddress }]
                    : []),
                  {
                    label: copy.cardVisitFeeLabel,
                    value: `${(group.consultationFeeMinor / 100).toFixed(2)} ${currencyCode}`,
                  },
                ],
              })
            }
            aria-label={`${copy.cardInspectPhotosAria} ${group.doctorName}`}
            className="h-14 w-14 shrink-0 cursor-zoom-in overflow-hidden rounded-2xl bg-slate-100 ring-1 ring-slate-900/[0.07] transition hover:ring-2 hover:ring-[#0B192C]/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B192C]/30"
          >
            <img
              src={primaryPhoto}
              alt={group.doctorName}
              className="h-full w-full object-cover object-top"
            />
          </button>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <h3 className="text-sm font-bold tracking-[-0.01em] text-[#0B192C]">
                <bdi dir="auto">{group.doctorName}</bdi>
              </h3>
              {group.credentialVerified ? (
                <ShieldCheck
                  className="h-4 w-4 shrink-0 text-[#0066CC]"
                  aria-label={copy.cardVerifiedAria}
                />
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="text-xs font-semibold text-slate-700">
                {localizedSpecialty}
              </span>
              {nurseTrack ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                  <Home className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
                  <span>{formatVisitMode(firstMode, locale)}</span>
                </span>
              ) : (
                <>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                    <Stethoscope className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
                    <span>{copy.visitWorkplace}</span>
                  </span>
                  {group.telehealthEnabled ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0066CC]">
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <Video className="h-3 w-3 shrink-0 text-[#0066CC]" aria-hidden="true" />
                      <span>{copy.videoCall}</span>
                    </span>
                  ) : null}
                </>
              )}
            </div>

            <p className="flex items-start gap-1 text-xs text-slate-500">
              <MapPin
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400"
                aria-hidden="true"
              />
              <span className="min-w-0">
                <bdi dir="auto" className="font-medium text-slate-700">
                  {firstMode === "HOME_VISIT"
                    ? `${copy.cardDispatchedFrom} ${group.facilityName}`
                    : group.facilityName}
                </bdi>
                {group.facilityAddress ? (
                  <span className="text-slate-400">
                    {" "}
                    · {group.facilityAddress}
                  </span>
                ) : null}
              </span>
            </p>

            {displayedInsurances.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1 pt-0.5">
                {displayedInsurances.map((ins) => (
                  <span
                    key={ins}
                    className="inline-flex items-center rounded-full bg-slate-100/90 px-2 py-0.5 text-[10px] font-semibold text-slate-600"
                  >
                    {ins}
                  </span>
                ))}
                {extraInsuranceCount > 0 ? (
                  <span className="text-[10px] font-semibold text-slate-400">
                    +{extraInsuranceCount}
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <span
            dir="ltr"
            className="rounded-full bg-[#FAFBFD] px-2.5 py-1 font-mono-tabular text-xs font-bold text-[#0B192C] ring-1 ring-slate-900/[0.06]"
          >
            {(group.consultationFeeMinor / 100).toFixed(0)} {currencyCode}
          </span>
          <BookmarkButton
            compact
            entry={{
              id: group.doctorUserId,
              kind: nurseTrack ? "NURSE" : "DOCTOR",
              countryCode: group.countryCode,
              title: group.doctorName,
              subtitle: `${localizedSpecialty} · ${group.facilityName}`,
              facilityId: group.facilityId,
              facilityName: group.facilityName,
              href: `/booking?doctorId=${encodeURIComponent(group.doctorUserId)}`,
            }}
          />
        </div>
      </div>

      {/* Inline 1-Click Quick-Slot Ribbon (or Next Open Day Jump) */}
      {quickSlots.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100/90 pt-3">
          {quickSlots.map((slot) => {
            const slotKey = `${slot.scheduleId}-${slot.slotStartIso}`;
            return (
              <button
                key={slotKey}
                type="button"
                onClick={() => onOpenSchedule(slotKey, slot.visitMode)}
                className="inline-flex h-8 items-center rounded-full border border-slate-200/90 bg-[#FAFBFD] px-3 font-mono-tabular text-xs font-semibold text-[#0B192C] transition hover:border-[#0B192C] hover:bg-[#0B192C] hover:text-white active:scale-[0.97]"
              >
                <span dir="ltr">
                  {formatSlotTimeLocal(slot.slotStartIso, locale)}
                </span>
              </button>
            );
          })}
          {remainingCount > 0 ? (
            <button
              type="button"
              onClick={() => onOpenSchedule()}
              className="inline-flex h-8 items-center rounded-full px-2.5 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-[#0B192C]"
            >
              {copy.cardMoreSlotsPrefix}
              {remainingCount}
            </button>
          ) : null}
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100/90 pt-3">
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <CalendarClock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>
              {copy.cardNoOpenWindows} {selectedWeekdayLabel}
            </span>
          </span>
          {nextOpenDay && onJumpToDate ? (
            <button
              type="button"
              onClick={() => onJumpToDate(nextOpenDay.isoDate)}
              className="inline-flex h-7 items-center gap-1 rounded-full bg-slate-100 px-2.5 text-[11px] font-semibold text-[#0B192C] transition hover:bg-[#0B192C] hover:text-white"
            >
              <span>
                {copy.cardNextOpenLabel}: {nextOpenDay.label}
              </span>
              <ArrowRight className="h-3 w-3 rtl:rotate-180" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      )}

      {/* Footer Action Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
          <Clock
            className={`h-3.5 w-3.5 ${openSlots.length > 0 ? "text-emerald-600" : "text-slate-400"}`}
            aria-hidden="true"
          />
          {openSlots.length > 0 ? (
            <span>
              <strong className="font-semibold text-[#0B192C]">
                {openSlots.length}
              </strong>{" "}
              {openSlots.length === 1
                ? copy.cardOpenSlotSingular
                : copy.cardOpenSlotPlural}{" "}
              · {selectedWeekdayLabel}
            </span>
          ) : (
            <span className="text-slate-400">{selectedWeekdayLabel}</span>
          )}
        </span>

        {nurseTrack ? (
          <UiButton
            size="sm"
            type="button"
            variant={openSlots.length > 0 ? "primary" : "outline"}
            onClick={() => onOpenSchedule()}
            className="rounded-full"
          >
            <span>{copy.cardChooseTime}</span>
            <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
          </UiButton>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5">
            <UiButton
              size="sm"
              type="button"
              variant={openSlots.length > 0 ? "primary" : "outline"}
              onClick={() => onOpenSchedule(undefined, "IN_PERSON")}
              className="rounded-full"
            >
              <Stethoscope className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.visitWorkplace}</span>
            </UiButton>
            {group.telehealthEnabled ? (
              <UiButton
                size="sm"
                type="button"
                variant="outline"
                onClick={() => onOpenSchedule(undefined, "TELEHEALTH")}
                className="rounded-full"
              >
                <Video className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copy.videoCall}</span>
              </UiButton>
            ) : null}
          </div>
        )}
      </div>
    </li>
  );
}
