"use client";

import type { FormEvent } from "react";
import type {
  DirectoryDriverSummary,
  DispatchRequestSummary,
  LiveDriverMarker,
  ViewportFacilityItem,
} from "@medisync/contracts";
import {
  Ambulance,
  Building2,
  LocateFixed,
  RefreshCw,
  X,
} from "lucide-react";
import { formatDispatchStatus, formatUrgencyLabel } from "@/shared/i18n/human-labels";
import { useLocale } from "@/shared/i18n/locale-store";
import { MAPS_COPY } from "../maps-i18n";
import { useRoadRoute } from "./useRoadRoute";

export interface AutoDetectedPickupState {
  lat: number;
  lng: number;
  label: string;
  source: "GPS" | "PIN" | "AREA";
  detecting: boolean;
}

interface PatientDispatchHudProps {
  trackedDispatch: DispatchRequestSummary | null;
  assignedDriverMarker: LiveDriverMarker | null;
  assignedDriverDir: DirectoryDriverSummary | null;
  destinationFacility: ViewportFacilityItem | null;
  autoPickup: AutoDetectedPickupState;
  selectedFastBookFacility: ViewportFacilityItem | null;
  autoClosestFacility: { facility: ViewportFacilityItem; distanceKm: number } | null;
  fastBookOpen: boolean;
  requiresGuestContact?: boolean | undefined;
  guestFullName?: string | undefined;
  guestPhone?: string | undefined;
  guestContactError?: string | null | undefined;
  busy: boolean;
  detailsDrawerOpen?: boolean;
  onOpenFastBook: () => void;
  onCloseFastBook: () => void;
  onRedetectPickup: () => void;
  onClearSelectedFacility: () => void;
  onGuestFullNameChange?: ((value: string) => void) | undefined;
  onGuestPhoneChange?: ((value: string) => void) | undefined;
  onSubmitFastBook: (event: FormEvent<HTMLFormElement>) => void;
  onCancelDispatch: (dispatchId: string) => void;
}

/**
 * Patient Dispatch HUD for /map (localized EN/FR/AR + RTL-aware positioning).
 */
export function PatientDispatchHud({
  trackedDispatch,
  assignedDriverMarker,
  assignedDriverDir,
  destinationFacility,
  autoPickup,
  selectedFastBookFacility,
  autoClosestFacility,
  fastBookOpen,
  requiresGuestContact = false,
  guestFullName = "",
  guestPhone = "",
  guestContactError = null,
  busy,
  detailsDrawerOpen = false,
  onOpenFastBook,
  onCloseFastBook,
  onRedetectPickup,
  onClearSelectedFacility,
  onGuestFullNameChange,
  onGuestPhoneChange,
  onSubmitFastBook,
  onCancelDispatch,
}: PatientDispatchHudProps) {
  const { locale, isRtl } = useLocale();
  const copy = MAPS_COPY[locale];

  const driverLegRoute = useRoadRoute(
    trackedDispatch && assignedDriverMarker ? assignedDriverMarker.lat : null,
    trackedDispatch && assignedDriverMarker ? assignedDriverMarker.lng : null,
    trackedDispatch ? trackedDispatch.pickupLat : null,
    trackedDispatch ? trackedDispatch.pickupLng : null,
  );
  const destinationLegRoute = useRoadRoute(
    trackedDispatch && destinationFacility ? trackedDispatch.pickupLat : null,
    trackedDispatch && destinationFacility ? trackedDispatch.pickupLng : null,
    trackedDispatch && destinationFacility ? destinationFacility.lat : null,
    trackedDispatch && destinationFacility ? destinationFacility.lng : null,
  );
  const fastBookTarget =
    selectedFastBookFacility ?? autoClosestFacility?.facility ?? null;
  const fastBookPreviewRoute = useRoadRoute(
    fastBookOpen && !trackedDispatch && fastBookTarget ? autoPickup.lat : null,
    fastBookOpen && !trackedDispatch && fastBookTarget ? autoPickup.lng : null,
    fastBookOpen && !trackedDispatch && fastBookTarget ? fastBookTarget.lat : null,
    fastBookOpen && !trackedDispatch && fastBookTarget ? fastBookTarget.lng : null,
  );
  const fastBookRoadKm =
    fastBookPreviewRoute && fastBookPreviewRoute.distanceMeters > 0
      ? (fastBookPreviewRoute.distanceMeters / 1000).toFixed(1)
      : autoClosestFacility
        ? autoClosestFacility.distanceKm.toFixed(1)
        : null;

  if (!trackedDispatch && !fastBookOpen) {
    return (
      <div
        dir={isRtl ? "rtl" : "ltr"}
        className={`pointer-events-auto absolute z-30 transition-all ${
          detailsDrawerOpen
            ? "max-sm:hidden sm:bottom-5 sm:start-[404px]"
            : "bottom-3.5 start-3.5 sm:bottom-5 sm:start-3.5"
        }`}
      >
        <button
          type="button"
          onClick={onOpenFastBook}
          className="inline-flex h-10 items-center gap-2 rounded-full bg-[#DC2626] px-4.5 text-xs font-semibold text-white shadow-[0_10px_28px_rgba(220,38,38,0.28)] transition hover:bg-[#B91C1C] active:scale-[0.98]"
        >
          <Ambulance className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{copy.fastBookPill}</span>
        </button>
      </div>
    );
  }

  return (
    <aside
      dir={isRtl ? "rtl" : "ltr"}
      className={`pointer-events-auto absolute z-30 w-[min(360px,calc(100vw-1.5rem))] space-y-2.5 transition-all ${
        detailsDrawerOpen
          ? "bottom-3.5 start-2.5 sm:bottom-5 sm:start-[404px]"
          : "bottom-3.5 start-2.5 sm:bottom-5 sm:start-3.5"
      }`}
    >
      {trackedDispatch ? (
        <section
          aria-label={copy.liveRideTrackerAria}
          className="space-y-3 rounded-2xl bg-white/96 p-4 shadow-[0_20px_50px_rgba(11,25,44,0.14)] ring-1 ring-slate-900/[0.07] backdrop-blur-2xl"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#DC2626] text-white">
                <Ambulance className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-rose-700">
                  {copy.liveRideTrackerPrefix} ·{" "}
                  {formatUrgencyLabel(trackedDispatch.urgency, locale)}
                </p>
                <p className="truncate text-xs font-semibold text-[#0B192C]">
                  {trackedDispatch.pickupAddress}
                </p>
              </div>
            </div>
            <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
              {formatDispatchStatus(trackedDispatch.status, locale)}
            </span>
          </div>

          <div className="space-y-2 rounded-xl bg-slate-50/90 p-3 text-xs">
            {assignedDriverDir || assignedDriverMarker ? (
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-bold text-slate-900">
                  {assignedDriverDir
                    ? `${assignedDriverDir.fullName} · ${assignedDriverDir.vehicleLabel}`
                    : `${copy.unitLabel} ${trackedDispatch.driverUserId?.slice(0, 6).toUpperCase()}`}
                </span>
                {assignedDriverMarker ? (
                  <span
                    dir={isRtl ? "rtl" : "ltr"}
                    className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-mono-tabular font-bold text-[#0066CC]"
                  >
                    {driverLegRoute && driverLegRoute.distanceMeters > 0 ? (
                      <>
                        <span className="inline-flex items-baseline gap-0.5">
                          <bdi dir="ltr">
                            {Math.max(1, Math.round(driverLegRoute.durationSeconds / 60))}
                          </bdi>
                          <span>{copy.minutesShort}</span>
                        </span>
                        <span aria-hidden="true">·</span>
                      </>
                    ) : null}
                    <span className="inline-flex items-baseline gap-0.5">
                      <bdi dir="ltr">{assignedDriverMarker.distanceKm.toFixed(1)}</bdi>
                      <span>{copy.kmAwaySuffix}</span>
                    </span>
                  </span>
                ) : null}
              </div>
            ) : (
              <p className="text-amber-800">{copy.broadcastingPickup}</p>
            )}

            <p className="flex items-center justify-between gap-2 text-[11px] text-slate-700">
              <span className="flex min-w-0 items-center gap-1.5">
                <Building2
                  className="h-3.5 w-3.5 shrink-0 text-[#0066CC]"
                  aria-hidden="true"
                />
                <span className="truncate">
                  {copy.destinationLabel}{" "}
                  <strong className="text-slate-900">
                    {destinationFacility?.name ?? copy.nearestHospitalFallback}
                  </strong>
                </span>
              </span>
              {destinationLegRoute && destinationLegRoute.distanceMeters > 0 ? (
                <span
                  dir={isRtl ? "rtl" : "ltr"}
                  className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-mono-tabular font-bold text-emerald-800"
                >
                  <span className="inline-flex items-baseline gap-0.5">
                    <bdi dir="ltr">
                      {Math.max(1, Math.round(destinationLegRoute.durationSeconds / 60))}
                    </bdi>
                    <span>{copy.minutesShort}</span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-baseline gap-0.5">
                    <bdi dir="ltr">
                      {(destinationLegRoute.distanceMeters / 1000).toFixed(1)}
                    </bdi>
                    <span>{copy.kmShort}</span>
                  </span>
                </span>
              ) : null}
            </p>
          </div>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => onCancelDispatch(trackedDispatch.id)}
              className="inline-flex h-8 items-center gap-1 rounded-full bg-rose-50 px-3 text-xs font-medium text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.cancelRequestBtn}</span>
            </button>
            {!fastBookOpen ? (
              <button
                type="button"
                onClick={onOpenFastBook}
                className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#DC2626] px-3.5 text-[11px] font-semibold text-white transition hover:bg-[#B91C1C]"
              >
                <Ambulance className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copy.newFastBookBtn}</span>
              </button>
            ) : null}
          </div>
        </section>
      ) : null}

      {fastBookOpen ? (
        <section className="rounded-2xl bg-white/96 p-4 shadow-[0_20px_50px_rgba(11,25,44,0.16)] ring-1 ring-slate-900/[0.07] backdrop-blur-2xl">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-xs font-semibold text-[#0B192C]">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#DC2626] text-white">
                <Ambulance className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <span>{copy.fastBookPill}</span>
            </h2>
            <button
              type="button"
              aria-label={copy.closeFastBookAria}
              onClick={onCloseFastBook}
              className="inline-flex h-7 w-7 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-[#0B192C]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={onSubmitFastBook} className="space-y-2.5 text-xs">
            <div
              aria-label={copy.autoPickupAria}
              className="flex items-center justify-between gap-2 rounded-xl bg-slate-50/90 px-3 py-2.5"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <LocateFixed
                  className="h-4 w-4 shrink-0 text-[#0066CC]"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-emerald-700">
                    {autoPickup.source === "GPS"
                      ? copy.pickupGpsDetected
                      : autoPickup.source === "PIN"
                        ? copy.pickupPinSet
                        : copy.pickupAutoArea}
                  </p>
                  <p className="truncate font-medium text-[#0B192C]">
                    {autoPickup.label}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label={copy.redetectPickupAria}
                onClick={onRedetectPickup}
                title={copy.redetectPickupTitle}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#0066CC] transition hover:bg-white"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${autoPickup.detecting ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
              </button>
            </div>

            <div
              aria-label={copy.fastBookDestAria}
              className="flex items-center justify-between gap-2 rounded-xl bg-slate-50/90 px-3 py-2.5"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <Building2
                  className={`h-4 w-4 shrink-0 ${selectedFastBookFacility ? "text-[#0066CC]" : "text-slate-500"}`}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-slate-500">
                    {selectedFastBookFacility
                      ? copy.destFromMap
                      : copy.destAutoClosest}
                  </p>
                  <p className="truncate font-medium text-[#0B192C]">
                    {selectedFastBookFacility
                      ? fastBookRoadKm
                        ? `${selectedFastBookFacility.name} (${fastBookRoadKm} ${copy.kmShort})`
                        : selectedFastBookFacility.name
                      : autoClosestFacility
                        ? `${autoClosestFacility.facility.name} (${fastBookRoadKm ?? autoClosestFacility.distanceKm.toFixed(1)} ${copy.kmShort})`
                        : copy.nearestOpenClinicHospital}
                  </p>
                  {!selectedFastBookFacility ? (
                    <p className="truncate text-[10.5px] text-slate-400">
                      {copy.tapMapIconHint}
                    </p>
                  ) : null}
                </div>
              </div>
              {selectedFastBookFacility ? (
                <button
                  type="button"
                  onClick={onClearSelectedFacility}
                  className="shrink-0 rounded-full bg-white px-2.5 py-1 text-[10.5px] font-medium text-slate-700 ring-1 ring-slate-200 transition hover:bg-slate-100"
                >
                  {copy.autoClosestBtn}
                </button>
              ) : null}
            </div>

            {requiresGuestContact ? (
              <div className="space-y-1.5 rounded-xl bg-slate-50/90 p-2.5">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    minLength={2}
                    autoComplete="name"
                    aria-label={
                      locale === "fr"
                        ? "Nom complet du patient"
                        : locale === "ar"
                          ? "الاسم الكامل للمريض"
                          : "Patient full name"
                    }
                    placeholder={
                      locale === "fr"
                        ? "Nom complet *"
                        : locale === "ar"
                          ? "الاسم الكامل *"
                          : "Full name *"
                    }
                    value={guestFullName}
                    onChange={(e) => onGuestFullNameChange?.(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200/85 bg-white px-2.5 text-xs text-[#0B192C] placeholder:text-slate-400 focus:border-[#0066CC] focus:outline-none"
                  />
                  <input
                    type="tel"
                    required
                    autoComplete="tel"
                    aria-label={
                      locale === "fr"
                        ? "Téléphone d'urgence"
                        : locale === "ar"
                          ? "رقم الهاتف للاستعجال"
                          : "Callback phone number"
                    }
                    placeholder="+212 612 345 678 *"
                    value={guestPhone}
                    onChange={(e) => onGuestPhoneChange?.(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200/85 bg-white px-2.5 text-xs text-[#0B192C] placeholder:text-slate-400 focus:border-[#0066CC] focus:outline-none"
                  />
                </div>
                {guestContactError ? (
                  <p role="alert" className="text-[11px] font-medium text-rose-700">
                    {guestContactError}
                  </p>
                ) : null}
              </div>
            ) : null}

            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#DC2626] px-4 text-xs font-semibold text-white shadow-[0_8px_20px_rgba(220,38,38,0.24)] transition hover:bg-[#B91C1C] active:scale-[0.99] disabled:opacity-50"
            >
              <Ambulance className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{copy.fastBookNearestDriverBtn}</span>
            </button>
          </form>
        </section>
      ) : null}
    </aside>
  );
}
