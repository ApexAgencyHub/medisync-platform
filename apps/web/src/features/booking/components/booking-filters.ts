import type {
  AvailableSlot,
  DirectoryDoctorSummary,
  DirectoryFacilitySummary,
  DoctorProfileSummary,
  DoctorScheduleSummary,
  LocaleCode,
  VisitMode,
} from "@medisync/contracts";
import {
  searchMoroccanLocations,
  type MoroccanLocationMatch,
} from "@medisync/country-packs";
import {
  expandMoroccanCityKeywords,
  matchesAccentInsensitiveQuery,
  matchesMoroccanCity,
} from "@/shared/config/morocco-standards";
import { formatVisitMode } from "@/shared/i18n/human-labels";
import {
  formatSpecialtyLabel,
  getSpecialtyKeywords,
  matchesDoctorSpecialtyFilter,
  type SpecialtyOption,
} from "@/shared/i18n/specialties";
import type { BookingUiCopy } from "../booking-i18n";
import { isNurseSpecialty, type ProviderCategoryFilter } from "./booking-utils";
import type { EnrichedProviderGroup } from "./PractitionerSlotCard";

export type BookingSortBy = "SOONEST" | "FEE_ASC" | "NAME_ASC";

export type BookingSearchSuggestionKind =
  | "SPECIALTY"
  | "CITY"
  | "DOCTOR"
  | "FACILITY";

export interface BookingSearchSuggestion {
  key: string;
  kind: BookingSearchSuggestionKind;
  title: string;
  subtitle: string;
  badge: string;
  specialtyValue?: string;
  cityMatch?: MoroccanLocationMatch;
  doctorId?: string;
  facilityId?: string;
  isNurse?: boolean;
}

export interface ActiveFilterChip {
  id: string;
  label: string;
  onRemove: () => void;
}

export interface BuildGroupedProvidersParams {
  slots: readonly AvailableSlot[];
  directoryDoctors: readonly DirectoryDoctorSummary[];
  schedules: readonly DoctorScheduleSummary[];
  doctorById: ReadonlyMap<string, DirectoryDoctorSummary>;
  facilityById: ReadonlyMap<string, DirectoryFacilitySummary>;
  profileByDoctorId: ReadonlyMap<string, DoctorProfileSummary>;
  doctorIdFilter: string;
  facilityFilterId: string;
  providerFilter: ProviderCategoryFilter;
  specialtyFilter: string;
  visitModeFilter: VisitMode | "ALL";
  cityFilter: string;
  insuranceFilter: string;
  normalizedSearch: string;
  availableOnly: boolean;
  locale: LocaleCode;
}

export function buildGroupedProviders({
  slots,
  directoryDoctors,
  schedules,
  doctorById,
  facilityById,
  profileByDoctorId,
  doctorIdFilter,
  facilityFilterId,
  providerFilter,
  specialtyFilter,
  visitModeFilter,
  cityFilter,
  insuranceFilter,
  normalizedSearch,
  availableOnly,
  locale,
}: BuildGroupedProvidersParams): EnrichedProviderGroup[] {
  const map = new Map<string, EnrichedProviderGroup>();

  for (const slot of slots) {
    if (doctorIdFilter && slot.doctorUserId !== doctorIdFilter) continue;
    const nurseTrack = isNurseSpecialty(slot.specialty);
    if (providerFilter === "NURSES" && !nurseTrack) continue;
    if (providerFilter === "DOCTORS" && nurseTrack) continue;
    if (
      specialtyFilter !== "ALL" &&
      !matchesDoctorSpecialtyFilter(slot.specialty, specialtyFilter)
    ) {
      continue;
    }

    const docMeta = doctorById.get(slot.doctorUserId);
    const facMeta = facilityById.get(slot.facilityId);
    const profileMeta = profileByDoctorId.get(slot.doctorUserId);
    const insurances =
      docMeta?.acceptedInsurances ?? facMeta?.acceptedInsurances ?? [];

    if (insuranceFilter && !insurances.includes(insuranceFilter)) {
      continue;
    }

    if (
      cityFilter &&
      !matchesMoroccanCity(
        cityFilter,
        docMeta?.facilityCity ?? facMeta?.city,
        [slot.facilityName, facMeta?.address],
      )
    ) {
      continue;
    }

    if (normalizedSearch) {
      const specLocalized = formatSpecialtyLabel(slot.specialty, locale);
      if (
        !matchesAccentInsensitiveQuery(normalizedSearch, [
          slot.doctorName,
          slot.specialty,
          specLocalized,
          getSpecialtyKeywords(slot.specialty),
          slot.facilityName,
          docMeta?.facilityCity,
          facMeta?.city,
          expandMoroccanCityKeywords(docMeta?.facilityCity ?? facMeta?.city),
          facMeta?.address,
        ])
      ) {
        continue;
      }
    }

    const key = `${slot.doctorUserId}::${slot.facilityId}`;
    const existing = map.get(key);
    if (existing) {
      existing.slots.push(slot);
    } else {
      map.set(key, {
        key,
        doctorUserId: slot.doctorUserId,
        doctorName: slot.doctorName,
        specialty: slot.specialty,
        facilityId: slot.facilityId,
        facilityName: slot.facilityName,
        facilityAddress: facMeta?.address ?? null,
        avatarUrl: docMeta?.avatarUrl ?? profileMeta?.avatarUrl ?? null,
        licenseNumber: profileMeta?.licenseNumber ?? null,
        bio: profileMeta?.bio ?? null,
        acceptedInsurances: insurances,
        languagesSpoken:
          docMeta?.languagesSpoken ?? facMeta?.languagesSpoken ?? [],
        credentialVerified: Boolean(docMeta?.credentialVerified),
        telehealthEnabled:
          docMeta?.telehealthEnabled ??
          facMeta?.telehealthEnabled ??
          !nurseTrack,
        consultationFeeMinor: slot.consultationFeeMinor,
        countryCode: slot.countryCode,
        slots: [slot],
      });
    }
  }

  if (!availableOnly) {
    for (const docMeta of directoryDoctors) {
      if (!docMeta.credentialVerified) continue;
      if (doctorIdFilter && docMeta.id !== doctorIdFilter) continue;
      const nurseTrack = isNurseSpecialty(docMeta.specialty);
      if (providerFilter === "NURSES" && !nurseTrack) continue;
      if (providerFilter === "DOCTORS" && nurseTrack) continue;
      if (
        specialtyFilter !== "ALL" &&
        !matchesDoctorSpecialtyFilter(docMeta.specialty, specialtyFilter)
      ) {
        continue;
      }
      if (visitModeFilter === "HOME_VISIT" && !docMeta.homeVisitEnabled) {
        continue;
      }
      if (visitModeFilter === "TELEHEALTH" && !docMeta.telehealthEnabled) {
        continue;
      }

      const activeSchedule = schedules.find(
        (s) => s.isActive && s.doctorUserId === docMeta.id,
      );
      const resolvedFacilityId =
        docMeta.facilityId ?? activeSchedule?.facilityId ?? null;
      if (!resolvedFacilityId) continue;
      if (facilityFilterId && resolvedFacilityId !== facilityFilterId) {
        continue;
      }
      const facMeta = facilityById.get(resolvedFacilityId);
      const resolvedFacilityName =
        docMeta.facilityName ??
        facMeta?.name ??
        activeSchedule?.facilityName ??
        null;
      if (!resolvedFacilityName || !facMeta) continue;
      if (facMeta.verificationStatus !== "VERIFIED") continue;

      const key = `${docMeta.id}::${resolvedFacilityId}`;
      if (map.has(key)) continue;

      const insurances =
        docMeta.acceptedInsurances ?? facMeta.acceptedInsurances ?? [];
      if (insuranceFilter && !insurances.includes(insuranceFilter)) {
        continue;
      }
      if (
        cityFilter &&
        !matchesMoroccanCity(cityFilter, docMeta.facilityCity ?? facMeta.city, [
          resolvedFacilityName,
          facMeta.address,
        ])
      ) {
        continue;
      }
      if (normalizedSearch) {
        const specLocalized = formatSpecialtyLabel(docMeta.specialty, locale);
        if (
          !matchesAccentInsensitiveQuery(normalizedSearch, [
            docMeta.fullName,
            docMeta.specialty,
            specLocalized,
            getSpecialtyKeywords(docMeta.specialty),
            resolvedFacilityName,
            docMeta.facilityCity,
            facMeta.city,
            expandMoroccanCityKeywords(docMeta.facilityCity ?? facMeta.city),
            facMeta.address,
          ])
        ) {
          continue;
        }
      }

      const profileMeta = profileByDoctorId.get(docMeta.id);
      map.set(key, {
        key,
        doctorUserId: docMeta.id,
        doctorName: docMeta.fullName,
        specialty: docMeta.specialty,
        facilityId: resolvedFacilityId,
        facilityName: resolvedFacilityName,
        facilityAddress: facMeta.address ?? null,
        avatarUrl: docMeta.avatarUrl ?? profileMeta?.avatarUrl ?? null,
        licenseNumber: profileMeta?.licenseNumber ?? null,
        bio: profileMeta?.bio ?? null,
        acceptedInsurances: insurances,
        languagesSpoken:
          docMeta.languagesSpoken ?? facMeta.languagesSpoken ?? [],
        credentialVerified: docMeta.credentialVerified,
        telehealthEnabled: docMeta.telehealthEnabled,
        consultationFeeMinor:
          docMeta.consultationFeeMinor ?? profileMeta?.consultationFeeMinor ?? 0,
        countryCode: docMeta.countryCode,
        slots: [],
      });
    }
  }

  const values = Array.from(map.values());
  if (availableOnly) {
    return values.filter((group) => group.slots.some((s) => s.isAvailable));
  }
  return values;
}

function getSoonestOpenSlotMs(group: EnrichedProviderGroup): number {
  let earliest = Number.POSITIVE_INFINITY;
  for (const slot of group.slots) {
    if (!slot.isAvailable) continue;
    const ms = new Date(slot.slotStartIso).getTime();
    if (Number.isFinite(ms) && ms < earliest) {
      earliest = ms;
    }
  }
  return earliest;
}

function countOpenSlots(group: EnrichedProviderGroup): number {
  let count = 0;
  for (const slot of group.slots) {
    if (slot.isAvailable) count += 1;
  }
  return count;
}

export function sortGroupedProviders(
  groups: readonly EnrichedProviderGroup[],
  sortBy: BookingSortBy,
): EnrichedProviderGroup[] {
  const list = [...groups];

  if (sortBy === "FEE_ASC") {
    return list.sort((a, b) => {
      const aOpen = countOpenSlots(a) > 0 ? 0 : 1;
      const bOpen = countOpenSlots(b) > 0 ? 0 : 1;
      if (aOpen !== bOpen) return aOpen - bOpen;
      if (a.consultationFeeMinor !== b.consultationFeeMinor) {
        return a.consultationFeeMinor - b.consultationFeeMinor;
      }
      return a.doctorName.localeCompare(b.doctorName);
    });
  }

  if (sortBy === "NAME_ASC") {
    return list.sort((a, b) => a.doctorName.localeCompare(b.doctorName));
  }

  // Default: SOONEST open slot first, then highest open-slot count, then name.
  return list.sort((a, b) => {
    const aMs = getSoonestOpenSlotMs(a);
    const bMs = getSoonestOpenSlotMs(b);
    if (aMs !== bMs) return aMs - bMs;
    const aCount = countOpenSlots(a);
    const bCount = countOpenSlots(b);
    if (aCount !== bCount) return bCount - aCount;
    return a.doctorName.localeCompare(b.doctorName);
  });
}

export interface BuildSearchSuggestionsParams {
  query: string;
  locale: LocaleCode;
  copy: BookingUiCopy;
  specialtyOptions: readonly SpecialtyOption[];
  directoryDoctors: readonly DirectoryDoctorSummary[];
  directoryFacilities: readonly DirectoryFacilitySummary[];
}

export function buildBookingSearchSuggestions({
  query,
  locale,
  copy,
  specialtyOptions,
  directoryDoctors,
  directoryFacilities,
}: BuildSearchSuggestionsParams): BookingSearchSuggestion[] {
  const trimmed = query.trim();
  if (trimmed.length < 1) return [];

  const suggestions: BookingSearchSuggestion[] = [];
  const seenKeys = new Set<string>();

  const pushUnique = (item: BookingSearchSuggestion) => {
    if (seenKeys.has(item.key) || suggestions.length >= 8) return;
    seenKeys.add(item.key);
    suggestions.push(item);
  };

  // 1. Matching medical specialties (up to 3)
  let specMatches = 0;
  for (const opt of specialtyOptions) {
    if (specMatches >= 3) break;
    if (
      matchesAccentInsensitiveQuery(trimmed, [
        opt.value,
        opt.label,
        getSpecialtyKeywords(opt.value),
      ])
    ) {
      pushUnique({
        key: `spec:${opt.value}`,
        kind: "SPECIALTY",
        title: opt.label,
        subtitle: copy.doctorsSpecialistsOption,
        badge: copy.suggestionSpecialty,
        specialtyValue: opt.value,
      });
      specMatches += 1;
    }
  }

  // 2. Matching Moroccan cities & neighborhoods (up to 2)
  const locationMatches = searchMoroccanLocations(trimmed, 4);
  let cityMatches = 0;
  for (const loc of locationMatches) {
    if (cityMatches >= 2) break;
    pushUnique({
      key: `city:${loc.cityId}:${loc.id}`,
      kind: "CITY",
      title: loc.labels[locale] ?? loc.name,
      subtitle:
        loc.kind === "PLACE"
          ? `${loc.cityLabels[locale] ?? loc.cityName} · ${loc.region}`
          : loc.region,
      badge: copy.suggestionCity,
      cityMatch: loc,
    });
    cityMatches += 1;
  }

  // 3. Matching verified doctors & nurses (up to 3)
  let docMatches = 0;
  for (const doc of directoryDoctors) {
    if (docMatches >= 3) break;
    if (!doc.credentialVerified) continue;
    const specLabel = formatSpecialtyLabel(doc.specialty, locale);
    if (
      matchesAccentInsensitiveQuery(trimmed, [
        doc.fullName,
        doc.specialty,
        specLabel,
        doc.facilityName,
        doc.facilityCity,
      ])
    ) {
      const nurse = isNurseSpecialty(doc.specialty);
      pushUnique({
        key: `doc:${doc.id}`,
        kind: "DOCTOR",
        title: doc.fullName,
        subtitle: [specLabel, doc.facilityName, doc.facilityCity]
          .filter(Boolean)
          .join(" · "),
        badge: nurse ? copy.suggestionNurse : copy.suggestionDoctor,
        doctorId: doc.id,
        isNurse: nurse,
      });
      docMatches += 1;
    }
  }

  // 4. Matching verified facilities (fill remaining up to 8)
  for (const fac of directoryFacilities) {
    if (suggestions.length >= 8) break;
    if (fac.verificationStatus !== "VERIFIED") continue;
    if (
      matchesAccentInsensitiveQuery(trimmed, [
        fac.name,
        fac.city,
        fac.address,
      ])
    ) {
      pushUnique({
        key: `fac:${fac.id}`,
        kind: "FACILITY",
        title: fac.name,
        subtitle: [fac.city, fac.address].filter(Boolean).join(" · "),
        badge: copy.suggestionClinic,
        facilityId: fac.id,
      });
    }
  }

  return suggestions;
}

export interface BuildActiveFilterChipsParams {
  locale: LocaleCode;
  copy: BookingUiCopy;
  cityFilter: string;
  specialtyFilter: string;
  providerFilter: ProviderCategoryFilter;
  visitModeFilter: VisitMode | "ALL";
  insuranceFilter: string;
  availableOnly: boolean;
  doctorNamePinned: string | null;
  facilityNamePinned: string | null;
  onClearCity: () => void;
  onClearSpecialty: () => void;
  onClearProviderTrack: () => void;
  onClearVisitMode: () => void;
  onClearInsurance: () => void;
  onClearAvailableOnly: () => void;
  onClearDoctorPin: () => void;
  onClearFacilityPin: () => void;
}

export function buildActiveFilterChips({
  locale,
  copy,
  cityFilter,
  specialtyFilter,
  providerFilter,
  visitModeFilter,
  insuranceFilter,
  availableOnly,
  doctorNamePinned,
  facilityNamePinned,
  onClearCity,
  onClearSpecialty,
  onClearProviderTrack,
  onClearVisitMode,
  onClearInsurance,
  onClearAvailableOnly,
  onClearDoctorPin,
  onClearFacilityPin,
}: BuildActiveFilterChipsParams): ActiveFilterChip[] {
  const chips: ActiveFilterChip[] = [];

  if (cityFilter) {
    chips.push({ id: "city", label: cityFilter, onRemove: onClearCity });
  }
  if (specialtyFilter !== "ALL") {
    chips.push({
      id: "specialty",
      label: formatSpecialtyLabel(specialtyFilter, locale),
      onRemove: onClearSpecialty,
    });
  } else if (providerFilter !== "ALL") {
    chips.push({
      id: "provider",
      label:
        providerFilter === "NURSES"
          ? copy.nursesOption
          : copy.doctorsSpecialistsOption,
      onRemove: onClearProviderTrack,
    });
  }
  if (visitModeFilter !== "ALL") {
    chips.push({
      id: "visitMode",
      label: formatVisitMode(visitModeFilter, locale),
      onRemove: onClearVisitMode,
    });
  }
  if (insuranceFilter) {
    chips.push({
      id: "insurance",
      label: insuranceFilter,
      onRemove: onClearInsurance,
    });
  }
  if (availableOnly) {
    chips.push({
      id: "availableOnly",
      label: copy.availableOnlyLabel,
      onRemove: onClearAvailableOnly,
    });
  }
  if (doctorNamePinned) {
    chips.push({
      id: "doctor",
      label: doctorNamePinned,
      onRemove: onClearDoctorPin,
    });
  }
  if (facilityNamePinned) {
    chips.push({
      id: "facility",
      label: facilityNamePinned,
      onRemove: onClearFacilityPin,
    });
  }

  return chips;
}
