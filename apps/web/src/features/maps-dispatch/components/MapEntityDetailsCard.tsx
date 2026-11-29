"use client";

import Link from "next/link";
import type { CSSProperties, ReactNode, RefObject } from "react";
import type {
  DirectoryDoctorSummary,
  DriverStatus,
  FacilityKind,
  VehicleType,
  ViewportFacilityItem,
} from "@medisync/contracts";
import {
  Ambulance,
  ArrowUpRight,
  Navigation,
  X,
} from "lucide-react";
import {
  formatDriverStatus,
  formatFacilityKind,
  formatLanguageList,
} from "@/shared/i18n/human-labels";
import { useLocale } from "@/shared/i18n/locale-store";
import { formatSpecialtyLabel } from "@/shared/i18n/specialties";
import {
  resolveDefaultAvatar,
  resolveFacilityPicture,
  resolveVehiclePicture,
} from "@/shared/ui/EntityAvatar";
import { EntityMediaPair } from "@/shared/ui/EntityMediaPair";
import { MAPS_COPY, type MapsUiCopy } from "../maps-i18n";

export type MapEnrichedFacility = ViewportFacilityItem & {
  acceptedInsurances?: readonly string[];
  languagesSpoken?: readonly string[];
  telehealthEnabled?: boolean;
  homeVisitEnabled?: boolean;
};

export interface MapSelectedDriverData {
  kind: "DRIVER";
  id: string;
  fullName: string;
  avatarUrl: string | null;
  vehicleType: VehicleType;
  vehicleLabel: string;
  serviceZone: string;
  facilityId: string | null;
  facilityName: string;
  facilityAddress: string | null;
  countryCode: string;
  status: DriverStatus;
  lat: number;
  lng: number;
  distanceKm: number;
  email: string | null;
  recordedAtIso: string | null;
}

export interface MapSelectedFacilityData {
  kind: "FACILITY";
  facility: MapEnrichedFacility;
  distanceKm: number;
  emergencyHotline: string;
  staffDoctors: readonly DirectoryDoctorSummary[];
}

export interface MapSelectedDoctorData {
  kind: "DOCTOR";
  doctor: DirectoryDoctorSummary;
  facility: MapEnrichedFacility | null;
  lat: number;
  lng: number;
  distanceKm: number;
  currencyCode: string;
}

export type MapSelectedEntity =
  | MapSelectedDriverData
  | MapSelectedFacilityData
  | MapSelectedDoctorData;

interface MapEntityDetailsCardProps {
  entity: MapSelectedEntity;
  hudTopPaddingPx: number;
  cardRef: RefObject<HTMLDivElement | null>;
  driverMode?: boolean;
  onClose: () => void;
  onSelectFacilityById: (facilityId: string) => void;
  onSelectDoctorById: (doctorId: string) => void;
  onFastBookDestination?: (facilityId: string) => void;
  onFastBookDriver?: () => void;
}

function getFacilityPortalAction(
  kind: FacilityKind,
  copy: MapsUiCopy,
): {
  href: string;
  label: string;
} {
  if (kind === "PHARMACY") {
    return { href: "/pharmacy", label: copy.openPharmacyStorefront };
  }
  if (kind === "DIAGNOSTIC_LAB") {
    return { href: "/lab", label: copy.viewDiagnosticLab };
  }
  return { href: "/booking", label: copy.bookAppointment };
}

function DetailRow({
  label,
  value,
}: {
  label: string;
  value: ReactNode;
}) {
  return (
    <div className="py-2.5 text-xs">
      <p className="text-[11px] font-medium text-slate-400">{label}</p>
      <div className="mt-0.5 font-medium text-[#0B192C] break-words">
        {value}
      </div>
    </div>
  );
}

function DistanceReadout({
  distanceKm,
  kmShort,
  className,
}: {
  distanceKm: number;
  kmShort: string;
  className?: string;
}) {
  return (
    <span className={className}>
      <bdi dir="ltr">~{distanceKm.toFixed(1)}</bdi> {kmShort}
    </span>
  );
}

/** Floating entity details inspector rendered when selecting a map driver, facility, or clinician icon. */
export function MapEntityDetailsCard({
  entity,
  hudTopPaddingPx,
  cardRef,
  driverMode = false,
  onClose,
  onSelectFacilityById,
  onSelectDoctorById,
  onFastBookDestination,
  onFastBookDriver,
}: MapEntityDetailsCardProps) {
  const { locale, isRtl } = useLocale();
  const copy = MAPS_COPY[locale];

  const title =
    entity.kind === "DRIVER"
      ? entity.fullName
      : entity.kind === "FACILITY"
        ? entity.facility.name
        : entity.doctor.fullName;

  return (
    <div
      ref={cardRef}
      role="dialog"
      aria-modal="false"
      aria-label={`${title} ${copy.detailsSuffix}`}
      dir={isRtl ? "rtl" : "ltr"}
      data-map-hud="true"
      style={{ ["--hud-top" as string]: `${hudTopPaddingPx}px` } as CSSProperties}
      className="pointer-events-auto absolute z-35 flex flex-col overflow-hidden rounded-2xl bg-white/96 shadow-[0_20px_50px_rgba(11,25,44,0.14)] ring-1 ring-slate-900/[0.07] backdrop-blur-2xl max-sm:inset-x-2.5 max-sm:bottom-2.5 max-sm:max-h-[58dvh] sm:top-[var(--hud-top)] sm:bottom-auto sm:start-3.5 sm:w-[360px] sm:max-h-[calc(100%-var(--hud-top)-24px)]"
    >
      {/* Card Header */}
      <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium text-slate-500">
            {entity.kind === "DRIVER"
              ? `${
                  entity.vehicleType === "MEDICAL_SHUTTLE"
                    ? copy.medicalShuttle
                    : copy.ambulanceUnit
                } · ${formatDriverStatus(entity.status, locale)}`
              : entity.kind === "FACILITY"
                ? formatFacilityKind(entity.facility.kind, locale)
                : formatSpecialtyLabel(entity.doctor.specialty, locale)}
          </p>
          <h2 className="mt-1 truncate text-base font-semibold tracking-tight text-[#0B192C]">
            <bdi dir="auto">{title}</bdi>
          </h2>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label={copy.closeDetailsAria}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-[#0B192C]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Scrollable Entity Details */}
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4 [scrollbar-width:thin]">
        {entity.kind === "DRIVER" ? (
          <>
            <EntityMediaPair
              variant="showcase"
              primarySrc={
                entity.avatarUrl ||
                resolveDefaultAvatar(entity.fullName, "DRIVER")
              }
              primaryAlt={`${entity.fullName} ${copy.driverPortraitSuffix}`}
              primaryLabel={copy.driverWord}
              secondarySrc={resolveVehiclePicture(entity.vehicleType)}
              secondaryAlt={entity.vehicleLabel}
              secondaryLabel={entity.vehicleLabel}
              title={entity.fullName}
              subtitle={`${entity.vehicleLabel} · ${entity.serviceZone}`}
              badge={formatDriverStatus(entity.status, locale)}
              specs={[
                {
                  label: copy.statusLabel,
                  value: formatDriverStatus(entity.status, locale),
                },
                { label: copy.vehicleLabel, value: entity.vehicleLabel },
                { label: copy.serviceZoneLabel, value: entity.serviceZone },
                { label: copy.baseFacilityLabel, value: entity.facilityName },
              ]}
            />

            <div className="divide-y divide-slate-100">
              <DetailRow
                label={copy.vehicleLabel}
                value={entity.vehicleLabel}
              />
              <DetailRow
                label={copy.serviceZoneLabel}
                value={entity.serviceZone}
              />
              <DetailRow
                label={copy.baseFacilityLabel}
                value={
                  entity.facilityId ? (
                    <button
                      type="button"
                      onClick={() => onSelectFacilityById(entity.facilityId!)}
                      className="text-start font-medium text-[#0066CC] hover:underline"
                    >
                      {entity.facilityName}
                      {entity.facilityAddress
                        ? ` · ${entity.facilityAddress}`
                        : ""}
                    </button>
                  ) : (
                    entity.facilityName
                  )
                }
              />
              {entity.email ? (
                <DetailRow
                  label={copy.dispatchContactLabel}
                  value={entity.email}
                />
              ) : null}
              <DetailRow
                label={copy.locationDistanceLabel}
                value={
                  <DistanceReadout
                    distanceKm={entity.distanceKm}
                    kmShort={copy.kmShort}
                    className="font-mono-tabular"
                  />
                }
              />
              {entity.recordedAtIso ? (
                <DetailRow
                  label={copy.lastGpsSyncLabel}
                  value={new Date(entity.recordedAtIso).toLocaleTimeString()}
                />
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {entity.facilityId ? (
                <button
                  type="button"
                  onClick={() => onSelectFacilityById(entity.facilityId!)}
                  className="inline-flex h-10 flex-1 items-center justify-center rounded-full bg-slate-100 px-4 text-xs font-semibold text-[#0B192C] transition hover:bg-slate-200/80"
                >
                  {copy.viewBaseHubBtn}
                </button>
              ) : null}
              {!driverMode && onFastBookDriver ? (
                <button
                  type="button"
                  onClick={onFastBookDriver}
                  className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#DC2626] px-4 text-xs font-semibold text-white transition hover:bg-[#B91C1C]"
                >
                  <Ambulance className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{copy.fastBookPill}</span>
                </button>
              ) : (
                <Link
                  href="/portal"
                  className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#0B192C] px-4 text-xs font-semibold text-white transition hover:bg-slate-800"
                >
                  <span>{copy.openDispatchPortalBtn}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              )}
            </div>
          </>
        ) : entity.kind === "FACILITY" ? (
          <>
            <div className="space-y-2.5">
              <img
                src={resolveFacilityPicture(entity.facility.kind)}
                alt={entity.facility.name}
                className="aspect-[16/9] w-full rounded-xl bg-slate-100 object-cover"
              />
              <div className="space-y-1">
                <p className="text-xs font-medium text-[#0B192C]">
                  <bdi dir="auto">{entity.facility.address}</bdi>
                </p>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <DistanceReadout
                    distanceKm={entity.distanceKm}
                    kmShort={copy.kmShort}
                    className="font-mono-tabular"
                  />
                  {entity.facility.is24_7 ? <span>· {copy.badge247}</span> : null}
                  {entity.facility.acceptsEmergency ? (
                    <span className="text-rose-600">· {copy.badgeEmergencyCare}</span>
                  ) : null}
                  {entity.facility.telehealthEnabled ? (
                    <span>· {copy.badgeTelehealth}</span>
                  ) : null}
                  {entity.facility.homeVisitEnabled ? (
                    <span>· {copy.badgeHomeVisits}</span>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="divide-y divide-slate-100">
              <DetailRow
                label={copy.phoneEmergencyLabel}
                value={
                  entity.facility.phone ? (
                    <a
                      dir="ltr"
                      href={`tel:${entity.facility.phone}`}
                      className="inline-block font-mono-tabular font-medium text-[#0066CC] hover:underline"
                    >
                      <bdi dir="ltr">{entity.facility.phone}</bdi>
                    </a>
                  ) : (
                    <span>
                      {copy.emergencyHotlinePrefix}{" "}
                      <bdi dir="ltr">{entity.emergencyHotline}</bdi>
                    </span>
                  )
                }
              />
              {entity.facility.specialties.length > 0 ? (
                <DetailRow
                  label={copy.specialtiesServicesLabel}
                  value={entity.facility.specialties
                    .map((s) => formatSpecialtyLabel(s, locale))
                    .join(" · ")}
                />
              ) : null}
              {entity.facility.acceptedInsurances &&
              entity.facility.acceptedInsurances.length > 0 ? (
                <DetailRow
                  label={copy.acceptedInsuranceLabel}
                  value={entity.facility.acceptedInsurances.join(" · ")}
                />
              ) : null}
              {entity.facility.languagesSpoken &&
              entity.facility.languagesSpoken.length > 0 ? (
                <DetailRow
                  label={copy.languagesLabel}
                  value={formatLanguageList(entity.facility.languagesSpoken)}
                />
              ) : null}
            </div>

            {!driverMode && entity.staffDoctors.length > 0 ? (
              <div className="space-y-2 border-t border-slate-100 pt-3">
                <p className="text-[11px] font-medium text-slate-400">
                  {copy.stationedStaffHeading}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {entity.staffDoctors.map((doc) => (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() => onSelectDoctorById(doc.id)}
                      className="inline-flex items-center gap-1 rounded-full bg-slate-100/80 px-3 py-1.5 text-xs font-medium text-[#0B192C] transition hover:bg-slate-200/70"
                    >
                      <span>{doc.fullName}</span>
                      <span className="text-slate-400">
                        · {formatSpecialtyLabel(doc.specialty, locale)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {driverMode ? (
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${entity.facility.lat},${entity.facility.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#0B192C] px-4 text-xs font-semibold text-white transition hover:bg-slate-800"
                >
                  <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{copy.navigateFacilityBtn}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              ) : (
                <>
                  {onFastBookDestination &&
                  (entity.facility.kind === "HOSPITAL" ||
                    entity.facility.kind === "CLINIC") ? (
                    <button
                      type="button"
                      onClick={() => onFastBookDestination(entity.facility.id)}
                      className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#DC2626] px-4 text-xs font-semibold text-white transition hover:bg-[#B91C1C]"
                    >
                      <Ambulance className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{copy.fastBookEmsHereBtn}</span>
                    </button>
                  ) : null}
                  {(() => {
                    const action = getFacilityPortalAction(
                      entity.facility.kind,
                      copy,
                    );
                    return (
                      <Link
                        href={action.href}
                        className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#0B192C] px-4 text-xs font-semibold text-white transition hover:bg-slate-800"
                      >
                        <span>{action.label}</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    );
                  })()}
                </>
              )}
            </div>
          </>
        ) : (
          <>
            <EntityMediaPair
              variant="showcase"
              primarySrc={
                entity.doctor.avatarUrl ||
                resolveDefaultAvatar(
                  entity.doctor.fullName,
                  "DOCTOR",
                  entity.doctor.specialty,
                )
              }
              primaryAlt={`${entity.doctor.fullName} ${copy.clinicianPortraitSuffix}`}
              primaryLabel={copy.clinicianWord}
              secondarySrc={resolveFacilityPicture(
                entity.facility?.kind ?? "CLINIC",
              )}
              secondaryAlt={
                entity.doctor.facilityName ?? copy.medicalPracticeFallback
              }
              secondaryLabel={
                entity.doctor.facilityName ?? copy.practiceFallback
              }
              title={entity.doctor.fullName}
              subtitle={`${formatSpecialtyLabel(entity.doctor.specialty, locale)} · ${entity.doctor.facilityName ?? entity.doctor.countryCode}`}
              badge={`${(entity.doctor.consultationFeeMinor / 100).toFixed(0)} ${entity.currencyCode}`}
            />

            <div className="divide-y divide-slate-100">
              <DetailRow
                label={copy.practiceFacilityLabel}
                value={
                  entity.doctor.facilityId && entity.facility ? (
                    <button
                      type="button"
                      onClick={() =>
                        onSelectFacilityById(entity.doctor.facilityId!)
                      }
                      className="text-start font-medium text-[#0066CC] hover:underline"
                    >
                      {entity.facility.name} · {entity.facility.address}
                    </button>
                  ) : (
                    entity.doctor.facilityName ?? entity.doctor.countryCode
                  )
                }
              />
              <DetailRow
                label={copy.consultationFeeLabel}
                value={
                  <span className="font-mono-tabular font-semibold text-[#0B192C]">
                    {(entity.doctor.consultationFeeMinor / 100).toFixed(0)}{" "}
                    {entity.currencyCode}
                  </span>
                }
              />
              <DetailRow
                label={copy.consultationModesLabel}
                value={(
                  entity.doctor.homeVisitEnabled &&
                  !entity.doctor.telehealthEnabled &&
                  /nursing|infirmier|nurse/i.test(entity.doctor.specialty)
                    ? [copy.homeVisitWord]
                    : [
                        copy.clinicVisitWord,
                        entity.doctor.telehealthEnabled
                          ? copy.videoVisitWord
                          : null,
                        entity.doctor.homeVisitEnabled
                          ? copy.homeVisitWord
                          : null,
                      ]
                )
                  .filter(Boolean)
                  .join(" · ")}
              />
              <DetailRow
                label={copy.acceptedInsuranceLabel}
                value={entity.doctor.acceptedInsurances.join(" · ")}
              />
              <DetailRow
                label={copy.languagesLabel}
                value={formatLanguageList(entity.doctor.languagesSpoken)}
              />
              <DetailRow
                label={copy.locationDistanceLabel}
                value={
                  <DistanceReadout
                    distanceKm={entity.distanceKm}
                    kmShort={copy.kmShort}
                    className="font-mono-tabular"
                  />
                }
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {entity.facility ? (
                <button
                  type="button"
                  onClick={() => onSelectFacilityById(entity.facility!.id)}
                  className="inline-flex h-10 flex-1 items-center justify-center rounded-full bg-slate-100 px-4 text-xs font-semibold text-[#0B192C] transition hover:bg-slate-200/80"
                >
                  {copy.viewClinicBtn}
                </button>
              ) : null}
              <Link
                href="/booking"
                className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#0B192C] px-4 text-xs font-semibold text-white transition hover:bg-slate-800"
              >
                <span>{copy.bookAppointment}</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
