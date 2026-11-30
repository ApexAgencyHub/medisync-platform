"use client";

import { useState, type KeyboardEvent, type RefObject } from "react";
import { VisitModeSchema, type VisitMode } from "@medisync/contracts";
import {
  ArrowUpDown,
  Building2,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Home,
  MapPin,
  Search,
  SlidersHorizontal,
  Stethoscope,
  UserRound,
  Video,
  X,
} from "lucide-react";
import { useLocale } from "@/shared/i18n/locale-store";
import type { SpecialtyOption } from "@/shared/i18n/specialties";
import { MoroccanPlacePicker } from "@/shared/ui/MoroccanPlacePicker";
import { UiSelect, UiSwitch } from "@/shared/ui/primitives";
import { TactilePillGroup } from "@/shared/ui/TactileControls";
import { BOOKING_COPY } from "../booking-i18n";
import {
  type ActiveFilterChip,
  type BookingSearchSuggestion,
  type BookingSortBy,
} from "./booking-filters";
import {
  getTodayIsoDate,
  type BookingTab,
  type ProviderCategoryFilter,
} from "./booking-utils";

interface BookingToolbarProps {
  selectedDate: string;
  searchQuery: string;
  searchOpen: boolean;
  searchSuggestions: readonly BookingSearchSuggestion[];
  providerFilter: ProviderCategoryFilter;
  specialtyFilter: string;
  specialtyOptions: readonly SpecialtyOption[];
  visitModeFilter: VisitMode | "ALL";
  cityFilter: string;
  insuranceFilter: string;
  availableInsurances: readonly string[];
  availableOnly: boolean;
  includeBooked: boolean;
  sortBy: BookingSortBy;
  rollingDates: ReadonlyArray<{
    label: string;
    sublabel: string;
    value: string;
    isWeekend: boolean;
  }>;
  canShiftPrevWeek: boolean;
  filtersOpen: boolean;
  popoverFilterCount: number;
  hasActiveFilter: boolean;
  activeFilterChips: readonly ActiveFilterChip[];
  searchContainerRef: RefObject<HTMLDivElement | null>;
  onSearchChange: (q: string) => void;
  onSearchOpenChange: (open: boolean) => void;
  onSelectSuggestion: (suggestion: BookingSearchSuggestion) => void;
  onToggleFilters: () => void;
  onCloseFilters: () => void;
  onVisitModeChange: (mode: VisitMode | "ALL") => void;
  onProviderFilterChange: (track: ProviderCategoryFilter) => void;
  onSpecialtyFilterChange: (specialty: string) => void;
  onCityFilterChange: (city: string) => void;
  onInsuranceFilterChange: (insurance: string) => void;
  onAvailableOnlyChange: (checked: boolean) => void;
  onIncludeBookedChange: (checked: boolean) => void;
  onSortByChange: (sort: BookingSortBy) => void;
  onSelectDate: (isoDate: string) => void;
  onShiftWeek: (deltaDays: number) => void;
  onSelectTab: (tab: BookingTab) => void;
  onResetAllFilters: () => void;
}

function SuggestionIcon({
  kind,
}: {
  kind: BookingSearchSuggestion["kind"];
}) {
  if (kind === "CITY") {
    return <MapPin className="h-3.5 w-3.5" aria-hidden="true" />;
  }
  if (kind === "FACILITY") {
    return <Building2 className="h-3.5 w-3.5" aria-hidden="true" />;
  }
  if (kind === "DOCTOR") {
    return <UserRound className="h-3.5 w-3.5" aria-hidden="true" />;
  }
  return <Stethoscope className="h-3.5 w-3.5" aria-hidden="true" />;
}

/**
 * Swiss-Medical Ceramic booking search bar with live autocomplete,
 * collapsible insurance/availability popover, sort control, 7-day rolling calendar rail,
 * and removable active filter chips.
 */
export function BookingToolbar({
  selectedDate,
  searchQuery,
  searchOpen,
  searchSuggestions,
  providerFilter,
  specialtyFilter,
  specialtyOptions,
  visitModeFilter,
  cityFilter,
  insuranceFilter,
  availableInsurances,
  availableOnly,
  includeBooked,
  sortBy,
  rollingDates,
  canShiftPrevWeek,
  filtersOpen,
  popoverFilterCount,
  hasActiveFilter,
  activeFilterChips,
  searchContainerRef,
  onSearchChange,
  onSearchOpenChange,
  onSelectSuggestion,
  onToggleFilters,
  onCloseFilters,
  onVisitModeChange,
  onProviderFilterChange,
  onSpecialtyFilterChange,
  onCityFilterChange,
  onInsuranceFilterChange,
  onAvailableOnlyChange,
  onIncludeBookedChange,
  onSortByChange,
  onSelectDate,
  onShiftWeek,
  onSelectTab,
  onResetAllFilters,
}: BookingToolbarProps) {
  const { locale, isRtl } = useLocale();
  const copy = BOOKING_COPY[locale];
  const [highlightedIdx, setHighlightedIdx] = useState(-1);

  const showSuggestions =
    searchOpen && !filtersOpen && searchQuery.trim().length > 0;

  function handleSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (!showSuggestions) {
      if (event.key === "ArrowDown" && searchQuery.trim().length > 0) {
        onSearchOpenChange(true);
        setHighlightedIdx(0);
      }
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (searchSuggestions.length === 0) return;
      setHighlightedIdx((prev) => (prev + 1) % searchSuggestions.length);
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (searchSuggestions.length === 0) return;
      setHighlightedIdx((prev) =>
        prev <= 0 ? searchSuggestions.length - 1 : prev - 1,
      );
      return;
    }

    if (event.key === "Enter") {
      const chosen =
        highlightedIdx >= 0 ? searchSuggestions[highlightedIdx] : undefined;
      if (chosen) {
        event.preventDefault();
        onSelectSuggestion(chosen);
        setHighlightedIdx(-1);
      } else {
        onSearchOpenChange(false);
      }
      return;
    }

    if (event.key === "Escape") {
      onSearchOpenChange(false);
      setHighlightedIdx(-1);
    }
  }

  return (
    <section
      dir={isRtl ? "rtl" : "ltr"}
      className="space-y-3 rounded-2xl bg-white/96 p-3.5 shadow-[0_8px_28px_-14px_rgba(11,25,44,0.09)] ring-1 ring-slate-900/[0.06] sm:p-4"
    >
      {/* Row 1: Live Search Capsule + Moroccan City Picker + Specialty + Sort */}
      <div className="flex flex-wrap items-center gap-2">
        <div
          ref={searchContainerRef}
          className="relative flex min-w-0 flex-1 basis-full items-center md:basis-0 md:min-w-[250px]"
        >
          <div className="flex h-10 w-full min-w-0 items-center gap-1.5 rounded-full border border-slate-200/85 bg-[#FAFBFD] ps-3.5 pe-1.5 transition-all hover:border-slate-300 focus-within:border-[#0B192C]/35 focus-within:bg-white focus-within:ring-2 focus-within:ring-slate-900/[0.06]">
            <Search
              className="h-4 w-4 shrink-0 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="specialty-filter"
              type="search"
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={showSuggestions}
              aria-controls={
                showSuggestions ? "booking-search-suggestions" : undefined
              }
              aria-label={copy.searchAria}
              value={searchQuery}
              onFocus={() => {
                if (searchQuery.trim().length > 0) {
                  onSearchOpenChange(true);
                }
              }}
              onChange={(e) => {
                const next = e.target.value;
                onSearchChange(next);
                setHighlightedIdx(-1);
                onSearchOpenChange(next.trim().length > 0);
                if (filtersOpen) onCloseFilters();
              }}
              onKeyDown={handleSearchKeyDown}
              placeholder={copy.searchPlaceholder}
              className="min-w-0 flex-1 bg-transparent text-xs font-medium text-[#0B192C] placeholder:text-slate-400 focus:outline-none"
            />
            {searchQuery ? (
              <button
                type="button"
                aria-label={copy.clearSearchAria}
                onClick={() => {
                  onSearchChange("");
                  onSearchOpenChange(false);
                  setHighlightedIdx(-1);
                }}
                className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-[#0B192C]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : null}
            <span
              className="h-5 w-px shrink-0 bg-slate-200/75"
              aria-hidden="true"
            />
            <button
              type="button"
              aria-expanded={filtersOpen}
              aria-label={copy.toggleOptionsAria}
              onClick={() => {
                onSearchOpenChange(false);
                onToggleFilters();
              }}
              className={`relative inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold transition-colors ${
                filtersOpen || popoverFilterCount > 0
                  ? "bg-[#0B192C] text-white"
                  : "text-slate-600 hover:bg-slate-200/60 hover:text-[#0B192C]"
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{copy.optionsLabel}</span>
              {popoverFilterCount > 0 ? (
                <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-white/20 px-1 font-mono-tabular text-[10px] font-bold text-white">
                  {popoverFilterCount}
                </span>
              ) : null}
            </button>
          </div>

          {/* Live Autocomplete Suggestions Dropdown */}
          {showSuggestions ? (
            <div
              id="booking-search-suggestions"
              role="listbox"
              aria-label={copy.searchSuggestionsAria}
              className={`absolute top-full z-40 mt-2 max-h-[320px] w-full min-w-[min(340px,calc(100vw-2rem))] overflow-y-auto rounded-2xl bg-white/96 p-1.5 shadow-[0_20px_50px_rgba(11,25,44,0.14)] ring-1 ring-slate-900/[0.07] backdrop-blur-2xl [scrollbar-width:thin] ${
                isRtl ? "right-0" : "left-0"
              }`}
            >
              {searchSuggestions.length === 0 ? (
                <p className="px-3 py-2.5 text-xs text-slate-500">
                  {copy.noSearchSuggestions}
                </p>
              ) : (
                <ul className="space-y-0.5">
                  {searchSuggestions.map((item, idx) => {
                    const active = idx === highlightedIdx;
                    return (
                      <li key={item.key}>
                        <button
                          type="button"
                          role="option"
                          aria-selected={active}
                          onMouseEnter={() => setHighlightedIdx(idx)}
                          onClick={() => {
                            onSelectSuggestion(item);
                            setHighlightedIdx(-1);
                          }}
                          className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-start transition-colors ${
                            active
                              ? "bg-slate-100/90 text-[#0B192C]"
                              : "hover:bg-slate-50"
                          }`}
                        >
                          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[#0B192C]">
                            <SuggestionIcon kind={item.kind} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="truncate text-xs font-semibold text-[#0B192C]">
                                <bdi dir="auto">{item.title}</bdi>
                              </p>
                              <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                                {item.badge}
                              </span>
                            </div>
                            <p className="truncate text-[11px] text-slate-500">
                              <bdi dir="auto">{item.subtitle}</bdi>
                            </p>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          ) : null}

          {/* Glass Filters Popover: Insurance / Mutuelle & Slot Availability */}
          {filtersOpen ? (
            <div
              role="dialog"
              aria-label={copy.optionsDialogAria}
              className={`absolute top-full z-40 mt-2 w-[min(340px,calc(100vw-2rem))] space-y-3.5 rounded-2xl bg-white/96 p-4 shadow-[0_20px_50px_rgba(11,25,44,0.14)] ring-1 ring-slate-900/[0.07] backdrop-blur-2xl ${
                isRtl ? "right-0" : "left-0"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#0B192C]">
                  {copy.optionsTitle}
                </span>
                <button
                  type="button"
                  aria-label={copy.closeOptionsAria}
                  onClick={onCloseFilters}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-[#0B192C]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {availableInsurances.length > 0 ? (
                <div className="space-y-1.5">
                  <span className="block text-[11px] font-medium text-slate-400">
                    {copy.insuranceLabel}
                  </span>
                  <div
                    id="booking-insurance-filter"
                    role="radiogroup"
                    aria-label={copy.filterInsuranceAria}
                    className="flex flex-wrap gap-1.5"
                  >
                    <button
                      type="button"
                      role="radio"
                      aria-checked={insuranceFilter === ""}
                      onClick={() => onInsuranceFilterChange("")}
                      className={`h-7 rounded-full border px-2.5 text-[11px] font-medium transition ${
                        insuranceFilter === ""
                          ? "border-[#0B192C] bg-[#0B192C] text-white"
                          : "border-slate-200/85 bg-[#FAFBFD] text-slate-600 hover:border-slate-300 hover:text-[#0B192C]"
                      }`}
                    >
                      {copy.allInsurancesOption}
                    </button>
                    {availableInsurances.map((ins) => (
                      <button
                        key={ins}
                        type="button"
                        role="radio"
                        aria-checked={insuranceFilter === ins}
                        onClick={() => onInsuranceFilterChange(ins)}
                        className={`h-7 rounded-full border px-2.5 text-[11px] font-medium transition ${
                          insuranceFilter === ins
                            ? "border-[#0B192C] bg-[#0B192C] text-white"
                            : "border-slate-200/85 bg-[#FAFBFD] text-slate-600 hover:border-slate-300 hover:text-[#0B192C]"
                        }`}
                      >
                        {ins}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="space-y-2 border-t border-slate-100 pt-3">
                <div className="flex flex-col gap-2">
                  <UiSwitch
                    id="booking-available-only"
                    checked={availableOnly}
                    onChange={onAvailableOnlyChange}
                    label={copy.availableOnlyLabel}
                  />
                  <UiSwitch
                    id="booking-include-booked"
                    checked={includeBooked}
                    onChange={onIncludeBookedChange}
                    label={copy.showTakenSlotsLabel}
                  />
                </div>

                {hasActiveFilter ? (
                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={onResetAllFilters}
                      className="rounded-full px-3 py-1 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-[#0B192C]"
                    >
                      {copy.resetLabel}
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>

        {/* All-Morocco City & Neighborhood Picker */}
        <MoroccanPlacePicker
          value={cityFilter}
          allowAll
          includePlaces
          align="start"
          variant="toolbar"
          onSelect={(match) => {
            onCityFilterChange(match?.cityName ?? "");
            onSelectTab("PRACTITIONERS");
          }}
          className="min-w-[140px] flex-1 sm:flex-initial shrink-0 [&>button]:h-10 [&>button]:w-full [&>button]:max-w-none [&>button]:rounded-full sm:[&>button]:w-auto sm:[&>button]:max-w-[190px]"
        />

        {/* Doctor Specialty Dropdown */}
        <UiSelect
          aria-label={copy.specialtyAria}
          selectSize="sm"
          wrapperClassName="min-w-[140px] flex-1 sm:w-[196px] sm:flex-initial shrink-0"
          startIcon={
            <Stethoscope className="h-4 w-4 text-slate-400" aria-hidden="true" />
          }
          className="h-10 rounded-full border-slate-200/85 bg-[#FAFBFD] px-3.5 text-xs font-semibold text-[#0B192C] hover:border-slate-300 hover:bg-white"
          value={specialtyFilter}
          onChange={(e) => {
            const next = e.target.value;
            onSpecialtyFilterChange(next);
            if (next !== "ALL") {
              onProviderFilterChange("DOCTORS");
            }
            onSelectTab("PRACTITIONERS");
          }}
        >
          <option value="ALL">{copy.allSpecialtiesOption}</option>
          {specialtyOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </UiSelect>

        {/* Sort Selector */}
        <UiSelect
          aria-label={copy.sortAria}
          selectSize="sm"
          wrapperClassName="min-w-[140px] flex-1 sm:w-[160px] sm:flex-initial shrink-0"
          startIcon={
            <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          }
          className="h-10 rounded-full border-slate-200/85 bg-[#FAFBFD] px-3 text-xs font-semibold text-[#0B192C] hover:border-slate-300 hover:bg-white"
          value={sortBy}
          onChange={(e) => onSortByChange(e.target.value as BookingSortBy)}
        >
          <option value="SOONEST">{copy.sortSoonest}</option>
          <option value="FEE_ASC">{copy.sortFeeAsc}</option>
          <option value="NAME_ASC">{copy.sortNameAsc}</option>
        </UiSelect>
      </div>

      {/* Row 2: Practitioner Track + Visit Format Pills */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100/90 pt-2.5">
        <TactilePillGroup
          ariaLabel={copy.practitionerTypeAria}
          size="xs"
          layout="segmented"
          value={providerFilter}
          onChange={(next) => {
            onProviderFilterChange(next);
            if (next === "NURSES") {
              onSpecialtyFilterChange("ALL");
            }
            onSelectTab("PRACTITIONERS");
          }}
          options={[
            { value: "ALL", label: copy.allPractitionersOption },
            { value: "DOCTORS", label: copy.doctorsSpecialistsOption },
            { value: "NURSES", label: copy.nursesOption },
          ]}
        />

        <div className="atlas-no-scrollbar flex w-full flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 sm:w-auto sm:flex-wrap sm:overflow-visible sm:pb-0">
          {(
            [
              { value: "ALL", label: copy.allVisitFormats, icon: null },
              {
                value: "IN_PERSON",
                label: copy.visitWorkplace,
                icon: Stethoscope,
              },
              { value: "TELEHEALTH", label: copy.videoCall, icon: Video },
              { value: "HOME_VISIT", label: copy.homeNurse, icon: Home },
            ] as const
          ).map((mode) => {
            const active = visitModeFilter === mode.value;
            const Icon = mode.icon;
            return (
              <button
                key={mode.value}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  onVisitModeChange(
                    mode.value === "ALL"
                      ? "ALL"
                      : VisitModeSchema.parse(mode.value),
                  );
                  onSelectTab("PRACTITIONERS");
                }}
                className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition active:scale-[0.98] ${
                  active
                    ? "border-[#0B192C] bg-[#0B192C] text-white shadow-2xs"
                    : "border-slate-200/85 bg-[#FAFBFD] text-slate-600 hover:border-slate-300 hover:bg-white hover:text-[#0B192C]"
                }`}
              >
                {Icon ? (
                  <Icon
                    className={`h-3.5 w-3.5 ${active ? "text-white" : "text-slate-400"}`}
                    aria-hidden="true"
                  />
                ) : null}
                <span>{mode.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Row 3: 7-Day Rolling Calendar Rail (includes Weekends) + Week Nav + Date Picker */}
      <div className="flex flex-col gap-2 border-t border-slate-100/90 pt-2.5 sm:flex-row sm:items-center sm:gap-1.5">
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <button
            type="button"
            disabled={!canShiftPrevWeek}
            aria-label={copy.prevWeekAria}
            onClick={() => onShiftWeek(-7)}
            className="inline-flex h-9 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200/85 bg-[#FAFBFD] text-slate-600 transition hover:border-slate-300 hover:bg-white hover:text-[#0B192C] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft
              className="h-4 w-4 rtl:rotate-180"
              aria-hidden="true"
            />
          </button>

          <div className="atlas-no-scrollbar flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-0.5">
            {rollingDates.map((preset) => {
              const active = selectedDate === preset.value;
              return (
                <button
                  key={preset.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    onSelectDate(preset.value);
                    onSelectTab("PRACTITIONERS");
                  }}
                  className={`flex min-w-[72px] shrink-0 flex-col items-center rounded-xl border px-3 py-1.5 text-center transition active:scale-[0.98] ${
                    active
                      ? "border-[#0B192C] bg-[#0B192C] text-white shadow-xs"
                      : preset.isWeekend
                        ? "border-slate-200/70 bg-slate-50/80 text-slate-600 hover:border-slate-300 hover:bg-white hover:text-[#0B192C]"
                        : "border-slate-200/85 bg-[#FAFBFD] text-[#0B192C] hover:border-slate-300 hover:bg-white"
                  }`}
                >
                  <span className="text-[11px] font-semibold leading-tight">
                    {preset.label}
                  </span>
                  <span
                    className={`font-mono-tabular text-[10px] leading-tight ${
                      active ? "text-white/75" : "text-slate-400"
                    }`}
                  >
                    {preset.sublabel}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            aria-label={copy.nextWeekAria}
            onClick={() => onShiftWeek(7)}
            className="inline-flex h-9 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200/85 bg-[#FAFBFD] text-slate-600 transition hover:border-slate-300 hover:bg-white hover:text-[#0B192C]"
          >
            <ChevronRight
              className="h-4 w-4 rtl:rotate-180"
              aria-hidden="true"
            />
          </button>
        </div>

        <label className="relative inline-flex h-9 w-full shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-slate-200/85 bg-[#FAFBFD] px-3 text-xs font-semibold text-[#0B192C] transition hover:border-slate-300 hover:bg-white focus-within:border-[#0B192C]/40 focus-within:bg-white focus-within:ring-2 focus-within:ring-slate-900/[0.06] sm:w-auto sm:justify-start">
          <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          <input
            id="booking-date"
            aria-label={copy.preferredDateAria}
            type="date"
            min={getTodayIsoDate()}
            value={selectedDate}
            onChange={(e) => {
              if (e.target.value) {
                onSelectDate(e.target.value);
                onSelectTab("PRACTITIONERS");
              }
            }}
            className="w-[110px] bg-transparent font-mono-tabular text-[11px] font-semibold text-[#0B192C] focus:outline-none sm:w-[104px]"
          />
        </label>
      </div>

      {/* Row 4 (Conditional): Removable Active Filter Chips */}
      {activeFilterChips.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100/90 pt-2.5">
          {activeFilterChips.map((chip) => (
            <span
              key={chip.id}
              className="inline-flex h-7 items-center gap-1 rounded-full bg-slate-100/95 ps-2.5 pe-1 text-[11px] font-semibold text-[#0B192C] ring-1 ring-slate-900/[0.05]"
            >
              <span className="max-w-[180px] truncate">{chip.label}</span>
              <button
                type="button"
                aria-label={`${copy.removeFilterAria}: ${chip.label}`}
                onClick={chip.onRemove}
                className="inline-flex h-5 w-5 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-200/80 hover:text-[#0B192C]"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </span>
          ))}
          <button
            type="button"
            onClick={onResetAllFilters}
            className="rounded-full px-2.5 py-1 text-[11px] font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-[#0B192C]"
          >
            {copy.clearAllFilters}
          </button>
        </div>
      ) : null}
    </section>
  );
}
