"use client";

import {
  Building2,
  Eye,
  Search,
  ShieldCheck,
  ShoppingCart,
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
import { matchesMoroccanCity } from "@/shared/config/morocco-standards";
import { useLocale } from "@/shared/i18n/locale-store";
import { ProductThumbnail } from "@/shared/ui/EntityAvatar";
import { MoroccanPlacePicker } from "@/shared/ui/MoroccanPlacePicker";
import { UiButton, UiSelect } from "@/shared/ui/primitives";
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
  onAddToCart: (product: PharmacyProductSummary) => void;
  onUpdateCartQty: (productId: string, delta: number) => void;
  onInspectProduct: (product: PharmacyProductSummary) => void;
}

/** Industry-grade pharmacy storefront search, filter bar, verified partner strip & catalog cards. */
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
  onAddToCart,
  onUpdateCartQty,
  onInspectProduct,
}: PharmacyCatalogGridProps) {
  const { locale, t } = useLocale();
  const copy = PHARMA_COPY[locale];

  const cityFilteredFacilities = selectedCity
    ? facilities.filter((fac) =>
        matchesMoroccanCity(selectedCity, fac.city, [fac.address, fac.name]),
      )
    : facilities;

  const facilityById = new Map(facilities.map((fac) => [fac.id, fac]));

  const selectedFacility = selectedFacilityId
    ? (cityFilteredFacilities.find((fac) => fac.id === selectedFacilityId) ?? null)
    : cityFilteredFacilities.length === 1
      ? cityFilteredFacilities[0]!
      : null;

  const visibleProducts = products
    .filter((product) => {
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
      if (safetyFilter === "OTC_ONLY" && product.requiresPrescription) {
        return false;
      }
      if (safetyFilter === "RX_ONLY" && !product.requiresPrescription) {
        return false;
      }
      if (inStockOnly && product.stockQty <= 0) {
        return false;
      }
      return true;
    })
    .slice()
    .sort((a, b) => {
      if (sortBy === "price_asc") return a.priceMinor - b.priceMinor;
      if (sortBy === "price_desc") return b.priceMinor - a.priceMinor;
      if (sortBy === "name_asc") return a.name.localeCompare(b.name);
      return 0;
    });

  return (
    <div className="min-w-0 w-full space-y-3 md:col-span-7 lg:col-span-8">
      {/* Selected Pharmacy Strip */}
      {selectedFacility ? (
        <div className="flex w-full min-w-0 flex-wrap items-center justify-between gap-2.5 overflow-hidden rounded-2xl border border-slate-200/80 bg-[#FAFBFD] px-4 py-3">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0066CC] text-white shadow-xs">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                {selectedFacility.openStatus === "OPEN" ? (
                  <span
                    title={formatOpenStatus(selectedFacility.openStatus, locale)}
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
                  className="rounded-full border border-slate-200 bg-white px-2 py-0.5 font-mono-tabular text-[10px] font-semibold text-slate-600"
                >
                  {ins}
                </span>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Unified Search, Moroccan City Picker, Facility, Wrapped Categories & Balanced Filter/Sort Rows */}
      <div className="w-full min-w-0 space-y-2.5 rounded-2xl border border-[#D7E4F2] bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex h-10 min-w-[200px] flex-1 basis-full items-center gap-2 rounded-xl border border-[#D7E4F2] bg-[#F8FBFE] px-3.5 transition-colors focus-within:border-[#0066CC] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#0066CC]/15 sm:basis-0">
            <Search
              className="h-4 w-4 shrink-0 text-[#0066CC]"
              aria-hidden="true"
            />
            <input
              id="pharma-search"
              type="search"
              value={searchText}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={t("pharma.searchPlaceholder")}
              className="min-w-0 flex-1 bg-transparent text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
            {searchText ? (
              <button
                type="button"
                aria-label={copy.clearSearchAria}
                onClick={() => onSearchChange("")}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <MoroccanPlacePicker
            value={selectedCity}
            allowAll
            includePlaces={false}
            align="start"
            variant="toolbar"
            onSelect={(match) => onCityChange(match?.cityName ?? "")}
            className="shrink-0 [&>button]:h-10"
          />

          <div className="w-full shrink-0 sm:w-[220px]">
            <UiSelect
              id="pharma-facility-filter"
              aria-label={copy.facilityFilterAria}
              selectSize="sm"
              className="h-10 rounded-xl border-[#D7E4F2] bg-white shadow-2xs"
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
          </div>
        </div>

        {/* Categories Row — wraps cleanly instead of horizontal clipping */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onCategoryChange("ALL")}
            className={`h-8 shrink-0 rounded-full border px-3.5 text-xs font-semibold transition-all active:scale-[0.98] ${
              selectedCategory === "ALL"
                ? "border-[#0066CC] bg-[#0066CC] text-white shadow-2xs"
                : "border-[#D7E4F2] bg-[#F8FBFE] text-slate-700 hover:border-[#0066CC] hover:bg-[#EBF4FF] hover:text-[#0066CC]"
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
                  ? "border-[#0066CC] bg-[#0066CC] text-white shadow-2xs"
                  : "border-[#D7E4F2] bg-[#F8FBFE] text-slate-700 hover:border-[#0066CC] hover:bg-[#EBF4FF] hover:text-[#0066CC]"
              }`}
            >
              {copy.categories[cat]}
            </button>
          ))}
        </div>

        {/* Clinical Safety & Stock Chips Row */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-[#E8F1FA] pt-2.5">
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
              onClick={() => onSafetyFilterChange(opt.id)}
              className={`h-7 rounded-full border px-3 text-[11px] font-semibold transition ${
                safetyFilter === opt.id
                  ? "border-[#0066CC] bg-[#0066CC] text-white"
                  : "border-[#D7E4F2] bg-white text-slate-600 hover:border-[#0066CC] hover:text-[#0066CC]"
              }`}
            >
              {opt.label}
            </button>
          ))}

          <button
            type="button"
            aria-pressed={inStockOnly}
            onClick={() => onInStockOnlyChange(!inStockOnly)}
            className={`h-7 rounded-full border px-3 text-[11px] font-semibold transition ${
              inStockOnly
                ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                : "border-[#D7E4F2] bg-white text-slate-600 hover:border-[#0066CC] hover:text-[#0066CC]"
            }`}
          >
            {copy.inStockOnlyChip}
          </button>
        </div>

        {/* Dedicated Sort Row + Count */}
        <div className="flex flex-wrap items-center gap-2 border-t border-[#E8F1FA] pt-2">
          <div
            role="radiogroup"
            aria-label={copy.sortAria}
            className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[#D7E4F2] bg-[#F3F8FD] p-0.5"
          >
            {(
              [
                { id: "recommended" as const, label: copy.sortRecommended },
                { id: "price_asc" as const, label: copy.sortPriceAsc },
                { id: "price_desc" as const, label: copy.sortPriceDesc },
                { id: "name_asc" as const, label: copy.sortNameAsc },
              ] as const
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={sortBy === s.id}
                onClick={() => onSortChange(s.id)}
                className={`h-7 rounded-lg px-2.5 text-[11px] font-semibold transition ${
                  sortBy === s.id
                    ? "bg-[#0066CC] text-white shadow-2xs"
                    : "text-[#4A627D] hover:bg-white hover:text-[#0F243E]"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
          <span className="font-mono-tabular text-[11px] font-semibold text-slate-500">
            {visibleProducts.length} {copy.itemsWord}
          </span>
        </div>
      </div>

      {/* Product Grid */}
      {loadingCatalog && products.length === 0 ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {[1, 2, 3, 4].map((skeleton) => (
            <div
              key={skeleton}
              className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white p-4"
            />
          ))}
        </div>
      ) : visibleProducts.length === 0 ? (
        <div className="space-y-2 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-sm font-semibold text-slate-800">
            {copy.emptyFilterPrefix}{" "}
            {formatCountryDisplayName(effectiveCountry, effectiveCountry, locale)}.
          </p>
          <p className="text-xs text-slate-500">{copy.emptyFilterHint}</p>
          <UiButton
            variant="secondary"
            size="sm"
            onClick={() => {
              onSearchChange("");
              onCityChange("");
              onCategoryChange("ALL");
              onSafetyFilterChange("ALL");
              onInStockOnlyChange(false);
            }}
            className="mt-1 rounded-full"
          >
            {copy.resetCatalogBtn}
          </UiButton>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {visibleProducts.map((product) => {
            const cartQty = cartQuantities.get(product.id) ?? 0;
            const lowStock = product.stockQty > 0 && product.stockQty <= 10;

            return (
              <article
                key={product.id}
                className="group flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-[#D7E4F2] bg-white p-4 transition-all hover:bg-[#E1EBF2]"
              >
                <div className="min-w-0">
                  <div className="relative mb-3">
                    <button
                      type="button"
                      onClick={() => onInspectProduct(product)}
                      className="block w-full cursor-pointer rounded-xl text-start focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    >
                      <ProductThumbnail
                        name={product.name}
                        category={product.category}
                        imageUrl={product.imageUrl}
                        fit="cover"
                        className="h-44 w-full"
                      />
                    </button>

                    {(product.requiresPrescription || product.category === "COLD_CHAIN") ? (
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
                            <Snowflake className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                        ) : null}
                      </div>
                    ) : null}

                    <button
                      type="button"
                      onClick={() => onInspectProduct(product)}
                      aria-label={`${copy.detailsForAriaPrefix} ${product.name}`}
                      className="absolute end-2.5 bottom-2.5 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-slate-700 shadow-xs backdrop-blur-xs transition hover:text-[#0066CC] active:scale-95"
                    >
                      <Eye className="h-3.5 w-3.5 text-[#0066CC]" aria-hidden="true" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onInspectProduct(product)}
                    className="block w-full min-w-0 text-start hover:text-[#0066CC]"
                  >
                    <h2 className="truncate text-sm font-bold text-[#0B192C]">
                      <bdi dir="auto">{product.name}</bdi>
                    </h2>
                  </button>

                  <p className="mt-0.5 truncate text-xs text-slate-500">
                    <bdi dir="auto">
                      {product.strength} · {product.dosageForm}
                    </bdi>
                  </p>

                  <p className="mt-1.5 flex items-center gap-1.5 truncate text-[11px] font-medium text-slate-600">
                    <Building2
                      className="h-3 w-3 shrink-0 text-[#0066CC]"
                      aria-hidden="true"
                    />
                    <span className="truncate">{product.facilityName}</span>
                  </p>
                </div>

                <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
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
                    <div className="inline-flex h-9 items-center rounded-full bg-emerald-50 p-0.5 shadow-2xs ring-1 ring-emerald-600/30">
                      <button
                        type="button"
                        aria-label={`${copy.decreasePrefix} ${product.name} ${copy.inCartSuffix}`}
                        onClick={() => onUpdateCartQty(product.id, -1)}
                        className="flex h-7 w-7 items-center justify-center rounded-xl bg-white text-xs font-bold text-emerald-800 shadow-2xs hover:bg-emerald-100 active:scale-95"
                      >
                        -
                      </button>
                      <span className="w-7 text-center font-mono-tabular text-xs font-bold text-emerald-950">
                        {cartQty}
                      </span>
                      <button
                        type="button"
                        aria-label={`${copy.increasePrefix} ${product.name} ${copy.inCartSuffix}`}
                        disabled={cartQty >= product.stockQty}
                        onClick={() => onUpdateCartQty(product.id, 1)}
                        className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#0066CC] text-xs font-bold text-white shadow-2xs hover:bg-[#0052A3] disabled:opacity-40 active:scale-95"
                      >
                        +
                      </button>
                    </div>
                  ) : (
                    <UiButton
                      size="sm"
                      disabled={product.stockQty === 0}
                      onClick={() => onAddToCart(product)}
                      className="rounded-full active:scale-[0.98]"
                    >
                      <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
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
