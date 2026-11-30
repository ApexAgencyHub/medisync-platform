"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpDown,
  Building2,
  Eye,
  Search,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
  Snowflake,
  X,
} from "lucide-react";
import {
  PharmacyProductCategorySchema,
  type DirectoryFacilitySummary,
  type PharmacyProductCategory,
  type PharmacyProductSummary,
} from "@medisync/contracts";
import {
  formatCountryDisplayName,
  formatOpenStatus,
} from "@/shared/i18n/human-labels";
import {
  matchesAccentInsensitiveQuery,
  matchesMoroccanCity,
} from "@/shared/config/morocco-standards";
import { useLocale } from "@/shared/i18n/locale-store";
import { ProductThumbnail } from "@/shared/ui/EntityAvatar";
import { MoroccanPlacePicker } from "@/shared/ui/MoroccanPlacePicker";
import { UiButton, UiSelect, UiSwitch } from "@/shared/ui/primitives";
import { PHARMA_COPY } from "../pharmacy-i18n";
import {
  formatMinorMoney,
  type CatalogSafetyFilter,
  type CatalogSortOption,
} from "./pharmacy-utils";

interface PharmacyCatalogGridProps {
  products: readonly PharmacyProductSummary[];
  facilities: readonly DirectoryFacilitySummary[];
  effectiveCountry: string;
  loadingCatalog: boolean;
  searchText: string;
  selectedCity: string;
  selectedFacilityId: string;
  selectedCategory: PharmacyProductCategory | "ALL";
  safetyFilter: CatalogSafetyFilter;
  inStockOnly: boolean;
  sortBy: CatalogSortOption;
  cartQuantities: ReadonlyMap<string, number>;
  onSearchChange: (next: string) => void;
  onCityChange: (nextCity: string) => void;
  onFacilityChange: (nextFacilityId: string) => void;
  onCategoryChange: (nextCategory: PharmacyProductCategory | "ALL") => void;
  onSafetyFilterChange: (next: CatalogSafetyFilter) => void;
  onInStockOnlyChange: (next: boolean) => void;
  onSortChange: (next: CatalogSortOption) => void;
  onResetAllFilters?: () => void;
  onAddToCart: (product: PharmacyProductSummary) => void;
  onUpdateCartQty: (productId: string, delta: number) => void;
  onInspectProduct: (product: PharmacyProductSummary) => void;
}

/**
 * Full-width Swiss-Medical Ceramic pharmacy storefront with streamlined search bar,
 * collapsible Options popover, Moroccan city picker, pharmacy & sort dropdowns,
 * category pills, removable active filter chips, and 4-column responsive product grid.
 */
export function PharmacyCatalogGrid({
  products,
  facilities,
  effectiveCountry,
  loadingCatalog,
  searchText,
  selectedCity,
  selectedFacilityId,
  selectedCategory,
  safetyFilter,
  inStockOnly,
  sortBy,
  cartQuantities,
  onSearchChange,
  onCityChange,
  onFacilityChange,
  onCategoryChange,
  onSafetyFilterChange,
  onInStockOnlyChange,
  onSortChange,
  onResetAllFilters,
  onAddToCart,
  onUpdateCartQty,
  onInspectProduct,
}: PharmacyCatalogGridProps) {
  const { locale, t, isRtl } = useLocale();
  const copy = PHARMA_COPY[locale];
  const [filtersOpen, setFiltersOpen] = useState(false);
  const searchPopoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!filtersOpen) return;
    function onPointerDown(event: PointerEvent) {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('[data-ui-select-menu="true"]')) return;
      if (!searchPopoverRef.current?.contains(target)) {
        setFiltersOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setFiltersOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [filtersOpen]);

  const cityFilteredFacilities = useMemo(
    () =>
      selectedCity
        ? facilities.filter((fac) =>
            matchesMoroccanCity(selectedCity, fac.city, [
              fac.address,
              fac.name,
            ]),
          )
        : facilities,
    [facilities, selectedCity],
  );

  const facilityById = useMemo(
    () => new Map(facilities.map((fac) => [fac.id, fac])),
    [facilities],
  );

  const selectedFacility = selectedFacilityId
    ? (cityFilteredFacilities.find((fac) => fac.id === selectedFacilityId) ??
      null)
    : cityFilteredFacilities.length === 1
      ? cityFilteredFacilities[0]!
      : null;

  const visibleProducts = useMemo(() => {
    const trimmedSearch = searchText.trim();
    const filtered = products.filter((product) => {
      if (selectedCity) {
        const fac = facilityById.get(product.facilityId);
        if (
          fac &&
          !matchesMoroccanCity(selectedCity, fac.city, [
            fac.address,
            fac.name,
            product.facilityName,
          ])
        ) {
          return false;
        }
      }
      if (selectedFacilityId && product.facilityId !== selectedFacilityId) {
        return false;
      }
      if (selectedCategory !== "ALL" && product.category !== selectedCategory) {
        return false;
      }
      if (safetyFilter === "OTC_ONLY" && product.requiresPrescription) {
        return false;
      }
      if (safetyFilter === "RX_ONLY" && !product.requiresPrescription) {
        return false;
      }
      if (inStockOnly && product.stockQty <= 0) {
        return false;
      }
      if (
        trimmedSearch &&
        !matchesAccentInsensitiveQuery(trimmedSearch, [
          product.name,
          product.genericName,
          product.sku,
          product.facilityName,
          product.strength,
          product.dosageForm,
          copy.categories[product.category],
        ])
      ) {
        return false;
      }
      return true;
    });

    if (sortBy === "price_asc") {
      return filtered.slice().sort((a, b) => a.priceMinor - b.priceMinor);
    }
    if (sortBy === "price_desc") {
      return filtered.slice().sort((a, b) => b.priceMinor - a.priceMinor);
    }
    if (sortBy === "name_asc") {
      return filtered.slice().sort((a, b) => a.name.localeCompare(b.name));
    }

    // Diversify "recommended" order across unique product names & categories
    // (in-stock items first) so identical multi-city SKUs don't cluster in a row.
    const buckets = new Map<string, PharmacyProductSummary[]>();
    const prioritized = filtered.slice().sort((a, b) => {
      const aIn = a.stockQty > 0 ? 0 : 1;
      const bIn = b.stockQty > 0 ? 0 : 1;
      if (aIn !== bIn) return aIn - bIn;
      return a.category.localeCompare(b.category) || a.name.localeCompare(b.name);
    });
    for (const item of prioritized) {
      const key = `${item.category}::${item.name.trim().toLowerCase()}`;
      const bucket = buckets.get(key);
      if (bucket) {
        bucket.push(item);
      } else {
        buckets.set(key, [item]);
      }
    }
    const bucketList = Array.from(buckets.values());
    const diversified: PharmacyProductSummary[] = [];
    let round = 0;
    let added = true;
    while (added) {
      added = false;
      for (const bucket of bucketList) {
        const item = bucket[round];
        if (item) {
          diversified.push(item);
          added = true;
        }
      }
      round += 1;
    }
    return diversified;
  }, [
    products,
    selectedCity,
    selectedFacilityId,
    selectedCategory,
    safetyFilter,
    inStockOnly,
    searchText,
    sortBy,
    facilityById,
    copy.categories,
  ]);

  const popoverFilterCount =
    (safetyFilter !== "ALL" ? 1 : 0) + (inStockOnly ? 1 : 0);

  const activeChips: Array<{ id: string; label: string; onRemove: () => void }> =
    [];
  if (selectedCity) {
    activeChips.push({
      id: "city",
      label: selectedCity,
      onRemove: () => onCityChange(""),
    });
  }
  if (selectedFacilityId) {
    const fac = facilityById.get(selectedFacilityId);
    if (fac) {
      activeChips.push({
        id: "facility",
        label: fac.name,
        onRemove: () => onFacilityChange(""),
      });
    }
  }
  if (selectedCategory !== "ALL") {
    activeChips.push({
      id: "category",
      label: copy.categories[selectedCategory],
      onRemove: () => onCategoryChange("ALL"),
    });
  }
  if (safetyFilter !== "ALL") {
    activeChips.push({
      id: "safety",
      label:
        safetyFilter === "OTC_ONLY" ? copy.otcReadyChip : copy.rxOnlyChip,
      onRemove: () => onSafetyFilterChange("ALL"),
    });
  }
  if (inStockOnly) {
    activeChips.push({
      id: "inStock",
      label: copy.inStockOnlyChip,
      onRemove: () => onInStockOnlyChange(false),
    });
  }

  function resetAllFilters() {
    if (onResetAllFilters) {
      onResetAllFilters();
    } else {
      onSearchChange("");
      onCityChange("");
      onFacilityChange("");
      onCategoryChange("ALL");
      onSafetyFilterChange("ALL");
      onInStockOnlyChange(false);
      onSortChange("recommended");
    }
    setFiltersOpen(false);
  }

  return (
    <div className="w-full min-w-0 space-y-4">
      {/* Selected Pharmacy Identity Strip */}
      {selectedFacility ? (
        <div className="flex w-full min-w-0 flex-wrap items-center justify-between gap-2.5 overflow-hidden rounded-2xl bg-white px-4 py-3 shadow-[0_2px_12px_-6px_rgba(11,25,44,0.06)] ring-1 ring-slate-900/[0.06]">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0B192C] text-white shadow-xs">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                {selectedFacility.openStatus === "OPEN" ? (
                  <span
                    title={formatOpenStatus(
                      selectedFacility.openStatus,
                      locale,
                    )}
                    className="h-2 w-2 shrink-0 rounded-full bg-emerald-500"
                    aria-hidden="true"
                  />
                ) : null}
                <p className="truncate text-xs font-bold text-[#0B192C]">
                  <bdi dir="auto">{selectedFacility.name}</bdi>
                </p>
              </div>
              <p className="truncate text-[11px] text-slate-500">
                <bdi dir="auto">{selectedFacility.address}</bdi>
              </p>
            </div>
          </div>

          {selectedFacility.acceptedInsurances.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1">
              {selectedFacility.acceptedInsurances.slice(0, 3).map((ins) => (
                <span
                  key={ins}
                  className="rounded-full border border-slate-200/85 bg-[#FAFBFD] px-2.5 py-0.5 font-mono-tabular text-[10px] font-medium text-slate-600"
                >
                  {ins}
                </span>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Sleek 2-Row Search, Filters Popover, City, Pharmacy, Sort & Category Strip */}
      <section
        dir={isRtl ? "rtl" : "ltr"}
        className="w-full min-w-0 space-y-3 rounded-2xl bg-white/96 p-3.5 shadow-[0_8px_28px_-14px_rgba(11,25,44,0.09)] ring-1 ring-slate-900/[0.06] sm:p-4"
      >
        {/* Row 1: Search Capsule (+ Options Popover), City Picker, Pharmacy & Sort */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            ref={searchPopoverRef}
            className="relative flex min-w-0 flex-1 basis-full items-center md:basis-0 md:min-w-[240px]"
          >
            <div className="flex h-10 w-full min-w-0 items-center gap-1.5 rounded-full border border-slate-200/85 bg-[#FAFBFD] ps-3.5 pe-1.5 transition-all hover:border-slate-300 focus-within:border-[#0B192C]/35 focus-within:bg-white focus-within:ring-2 focus-within:ring-slate-900/[0.06]">
              <Search
                className="h-4 w-4 shrink-0 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="pharma-search"
                type="search"
                value={searchText}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={t("pharma.searchPlaceholder")}
                className="min-w-0 flex-1 bg-transparent text-xs font-medium text-[#0B192C] placeholder:text-slate-400 focus:outline-none"
              />
              {searchText ? (
                <button
                  type="button"
                  aria-label={copy.clearSearchAria}
                  onClick={() => onSearchChange("")}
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
                onClick={() => setFiltersOpen((prev) => !prev)}
                className={`relative inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold transition-colors ${
                  filtersOpen || popoverFilterCount > 0
                    ? "bg-[#0B192C] text-white"
                    : "text-slate-600 hover:bg-slate-200/60 hover:text-[#0B192C]"
                }`}
              >
                <SlidersHorizontal
                  className="h-3.5 w-3.5"
                  aria-hidden="true"
                />
                <span className="hidden sm:inline">{copy.optionsLabel}</span>
                {popoverFilterCount > 0 ? (
                  <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-white/20 px-1 font-mono-tabular text-[10px] font-bold text-white">
                    {popoverFilterCount}
                  </span>
                ) : null}
              </button>
            </div>

            {/* Glass Options Popover: Dispensing Type (All / OTC / Rx) & In Stock */}
            {filtersOpen ? (
              <div
                role="dialog"
                aria-label={copy.optionsTitle}
                className={`absolute top-full z-40 mt-2 w-[min(320px,calc(100vw-2rem))] space-y-3.5 rounded-2xl bg-white/96 p-4 shadow-[0_20px_50px_rgba(11,25,44,0.14)] ring-1 ring-slate-900/[0.07] backdrop-blur-2xl ${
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
                    onClick={() => setFiltersOpen(false)}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-[#0B192C]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-[11px] font-medium text-slate-400">
                    {copy.dispensingTypeLabel}
                  </span>
                  <div
                    role="radiogroup"
                    aria-label={copy.dispensingTypeLabel}
                    className="flex flex-wrap gap-1.5"
                  >
                    {(
                      [
                        { id: "ALL", label: copy.allTypesChip },
                        { id: "OTC_ONLY", label: copy.otcReadyChip },
                        { id: "RX_ONLY", label: copy.rxOnlyChip },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={safetyFilter === opt.id}
                        onClick={() => onSafetyFilterChange(opt.id)}
                        className={`h-7 rounded-full border px-2.5 text-[11px] font-medium transition ${
                          safetyFilter === opt.id
                            ? "border-[#0B192C] bg-[#0B192C] text-white"
                            : "border-slate-200/85 bg-[#FAFBFD] text-slate-600 hover:border-slate-300 hover:text-[#0B192C]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 border-t border-slate-100 pt-3">
                  <UiSwitch
                    id="pharma-in-stock-only"
                    checked={inStockOnly}
                    onChange={onInStockOnlyChange}
                    label={copy.inStockOnlyChip}
                  />

                  {activeChips.length > 0 || searchText.trim() ? (
                    <div className="flex justify-end pt-1">
                      <button
                        type="button"
                        onClick={resetAllFilters}
                        className="rounded-full px-3 py-1 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-[#0B192C]"
                      >
                        {copy.clearAllFilters}
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>

          <MoroccanPlacePicker
            value={selectedCity}
            allowAll
            includePlaces={false}
            align="start"
            variant="toolbar"
            onSelect={(match) => onCityChange(match?.cityName ?? "")}
            className="min-w-[140px] flex-1 sm:flex-initial shrink-0 [&>button]:h-10 [&>button]:w-full [&>button]:max-w-none [&>button]:rounded-full sm:[&>button]:w-auto sm:[&>button]:max-w-[190px]"
          />

          <UiSelect
            id="pharma-facility-filter"
            aria-label={copy.facilityFilterAria}
            selectSize="sm"
            wrapperClassName="min-w-[140px] flex-1 sm:w-[210px] sm:flex-initial shrink-0"
            startIcon={
              <Building2 className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            }
            className="h-10 rounded-full border-slate-200/85 bg-[#FAFBFD] px-3 text-xs font-semibold text-[#0B192C] hover:border-slate-300 hover:bg-white"
            value={selectedFacilityId}
            onChange={(e) => onFacilityChange(e.target.value)}
          >
            <option value="">
              {copy.allPharmaciesOption} ({cityFilteredFacilities.length})
            </option>
            {cityFilteredFacilities.map((fac) => (
              <option key={fac.id} value={fac.id}>
                {fac.name} ({fac.licenseNumber})
              </option>
            ))}
          </UiSelect>

          <UiSelect
            aria-label={copy.sortAria}
            selectSize="sm"
            wrapperClassName="min-w-[140px] flex-1 sm:w-[176px] sm:flex-initial shrink-0"
            startIcon={
              <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            }
            className="h-10 rounded-full border-slate-200/85 bg-[#FAFBFD] px-3 text-xs font-semibold text-[#0B192C] hover:border-slate-300 hover:bg-white"
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value as CatalogSortOption)}
          >
            <option value="recommended">{copy.sortRecommended}</option>
            <option value="price_asc">{copy.sortPriceAsc}</option>
            <option value="price_desc">{copy.sortPriceDesc}</option>
            <option value="name_asc">{copy.sortNameAsc}</option>
          </UiSelect>
        </div>

        {/* Row 2: Category Pills (thumb-scrollable on mobile) + Live Item Count */}
        <div className="flex items-center justify-between gap-2 border-t border-slate-100/90 pt-2.5">
          <div className="atlas-no-scrollbar flex min-w-0 flex-1 flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
            <button
              type="button"
              onClick={() => onCategoryChange("ALL")}
              className={`h-8 shrink-0 rounded-full border px-3.5 text-xs font-semibold transition-all active:scale-[0.98] ${
                selectedCategory === "ALL"
                  ? "border-[#0B192C] bg-[#0B192C] text-white shadow-2xs"
                  : "border-slate-200/85 bg-[#FAFBFD] text-slate-600 hover:border-slate-300 hover:bg-white hover:text-[#0B192C]"
              }`}
            >
              {copy.allCategoriesBtn}
            </button>
            {PharmacyProductCategorySchema.options.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => onCategoryChange(cat)}
                className={`h-8 shrink-0 rounded-full border px-3.5 text-xs font-semibold transition-all active:scale-[0.98] ${
                  selectedCategory === cat
                    ? "border-[#0B192C] bg-[#0B192C] text-white shadow-2xs"
                    : "border-slate-200/85 bg-[#FAFBFD] text-slate-600 hover:border-slate-300 hover:bg-white hover:text-[#0B192C]"
                }`}
              >
                {copy.categories[cat]}
              </button>
            ))}
          </div>

          <span className="inline-flex items-center rounded-full bg-[#FAFBFD] px-3 py-1 font-mono-tabular text-[11px] font-semibold text-slate-500 ring-1 ring-slate-900/[0.05]">
            {visibleProducts.length} {copy.itemsWord}
          </span>
        </div>

        {/* Row 3 (Conditional): Removable Active Filter Chips */}
        {activeChips.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100/90 pt-2.5">
            {activeChips.map((chip) => (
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
              onClick={resetAllFilters}
              className="rounded-full px-2.5 py-1 text-[11px] font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-[#0B192C]"
            >
              {copy.clearAllFilters}
            </button>
          </div>
        ) : null}
      </section>

      {/* Full-Width 4-Column Product Grid */}
      {loadingCatalog && products.length === 0 ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((skeleton) => (
            <div
              key={skeleton}
              className="h-72 animate-pulse rounded-2xl bg-white p-4 ring-1 ring-slate-900/[0.06]"
            />
          ))}
        </div>
      ) : visibleProducts.length === 0 ? (
        <div className="space-y-2 rounded-2xl bg-white p-10 text-center ring-1 ring-slate-900/[0.06]">
          <p className="text-sm font-semibold text-[#0B192C]">
            {copy.emptyFilterPrefix}{" "}
            {formatCountryDisplayName(
              effectiveCountry,
              effectiveCountry,
              locale,
            )}
            .
          </p>
          <p className="text-xs text-slate-500">{copy.emptyFilterHint}</p>
          <UiButton
            variant="outline"
            size="sm"
            pill
            onClick={resetAllFilters}
            className="mt-2"
          >
            {copy.resetCatalogBtn}
          </UiButton>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {visibleProducts.map((product) => {
            const cartQty = cartQuantities.get(product.id) ?? 0;
            const lowStock = product.stockQty > 0 && product.stockQty <= 10;

            return (
              <article
                key={product.id}
                className="group flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl bg-white p-4 shadow-[0_2px_16px_-8px_rgba(11,25,44,0.06)] ring-1 ring-slate-900/[0.06] transition-all hover:shadow-[0_14px_30px_-14px_rgba(11,25,44,0.13)] hover:ring-slate-900/[0.1]"
              >
                <div className="min-w-0">
                  <div className="relative mb-3">
                    <button
                      type="button"
                      onClick={() => onInspectProduct(product)}
                      className="block w-full cursor-pointer overflow-hidden rounded-xl text-start focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B192C]/25"
                    >
                      <ProductThumbnail
                        name={product.name}
                        category={product.category}
                        imageUrl={product.imageUrl}
                        fit="cover"
                        className="h-44 w-full transition-transform duration-300 group-hover:scale-[1.02]"
                      />
                    </button>

                    {product.requiresPrescription ||
                    product.category === "COLD_CHAIN" ? (
                      <div className="pointer-events-none absolute top-2.5 start-2.5 flex items-center gap-1.5">
                        {product.requiresPrescription ? (
                          <span
                            title={copy.rxRequiredBadge}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-amber-50/95 text-[10px] font-bold text-amber-800 shadow-xs backdrop-blur-xs"
                          >
                            Rx
                          </span>
                        ) : null}
                        {product.category === "COLD_CHAIN" ? (
                          <span
                            title="2-8°C"
                            className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-cyan-50/95 text-cyan-800 shadow-xs backdrop-blur-xs"
                          >
                            <Snowflake
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          </span>
                        ) : null}
                      </div>
                    ) : null}

                    <button
                      type="button"
                      onClick={() => onInspectProduct(product)}
                      aria-label={`${copy.detailsForAriaPrefix} ${product.name}`}
                      className="absolute end-2.5 bottom-2.5 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-[#0B192C] shadow-xs backdrop-blur-xs transition hover:bg-white active:scale-95"
                    >
                      <Eye
                        className="h-3.5 w-3.5 text-[#0B192C]"
                        aria-hidden="true"
                      />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onInspectProduct(product)}
                    className="block w-full min-w-0 text-start transition-colors hover:text-[#0066CC]"
                  >
                    <h2 className="truncate text-sm font-bold tracking-[-0.01em] text-[#0B192C]">
                      <bdi dir="auto">{product.name}</bdi>
                    </h2>
                  </button>

                  <p className="mt-0.5 truncate text-xs text-slate-500">
                    <bdi dir="auto">
                      {product.strength} · {product.dosageForm}
                    </bdi>
                  </p>

                  <p className="mt-1.5 flex items-center gap-1.5 truncate text-[11px] font-medium text-slate-500">
                    <Building2
                      className="h-3 w-3 shrink-0 text-slate-400"
                      aria-hidden="true"
                    />
                    <span className="truncate">{product.facilityName}</span>
                  </p>
                </div>

                <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-slate-100/90 pt-3">
                  <div className="flex items-center gap-2">
                    <span
                      title={
                        product.stockQty === 0
                          ? copy.outOfStock
                          : `${product.stockQty} ${copy.inStockSuffix}`
                      }
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        product.stockQty === 0
                          ? "bg-rose-500"
                          : lowStock
                            ? "bg-amber-500"
                            : "bg-emerald-500"
                      }`}
                      aria-hidden="true"
                    />
                    <p
                      dir="ltr"
                      className="font-mono-tabular text-sm font-bold text-[#0B192C]"
                    >
                      {formatMinorMoney(
                        product.priceMinor,
                        product.currencyCode,
                      )}
                    </p>
                  </div>

                  {cartQty > 0 ? (
                    <div className="inline-flex h-9 items-center rounded-full bg-slate-100 p-0.5 ring-1 ring-slate-900/[0.06]">
                      <button
                        type="button"
                        aria-label={`${copy.decreasePrefix} ${product.name} ${copy.inCartSuffix}`}
                        onClick={() => onUpdateCartQty(product.id, -1)}
                        className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-xs font-bold text-[#0B192C] shadow-2xs hover:bg-slate-50 active:scale-95"
                      >
                        -
                      </button>
                      <span className="w-7 text-center font-mono-tabular text-xs font-bold text-[#0B192C]">
                        {cartQty}
                      </span>
                      <button
                        type="button"
                        aria-label={`${copy.increasePrefix} ${product.name} ${copy.inCartSuffix}`}
                        disabled={cartQty >= product.stockQty}
                        onClick={() => onUpdateCartQty(product.id, 1)}
                        className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0B192C] text-xs font-bold text-white shadow-2xs hover:bg-[#172A45] disabled:opacity-40 active:scale-95"
                      >
                        +
                      </button>
                    </div>
                  ) : (
                    <UiButton
                      size="sm"
                      pill
                      disabled={product.stockQty === 0}
                      onClick={() => onAddToCart(product)}
                    >
                      <ShoppingCart
                        className="h-3.5 w-3.5"
                        aria-hidden="true"
                      />
                      <span>{t("pharma.addToCart")}</span>
                    </UiButton>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
