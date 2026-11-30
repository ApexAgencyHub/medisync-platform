"use client";

import { useEffect, useRef, type FormEvent } from "react";
import Link from "next/link";
import {
  Banknote,
  Building2,
  Check,
  CreditCard,
  LocateFixed,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  ShoppingCart,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import type {
  FulfillmentMode,
  PatientInsurancePolicy,
  PaymentMethod,
  PharmacyProductSummary,
  PrescriptionSummary,
} from "@medisync/contracts";
import { useLocale } from "@/shared/i18n/locale-store";
import { ProductThumbnail } from "@/shared/ui/EntityAvatar";
import { useFocusTrap } from "@/shared/ui/useFocusTrap";
import {
  formatPractitionerDisplayName,
  UiBadge,
} from "@/shared/ui/primitives";
import { PHARMA_COPY } from "../pharmacy-i18n";
import { formatMinorMoney, type CartLine } from "./pharmacy-utils";

interface PharmacyCartSidebarProps {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  cart: readonly CartLine[];
  pendingSwitchProduct: PharmacyProductSummary | null;
  currencyCode: string;
  sessionToken: string | null;
  prescriptions: readonly PrescriptionSummary[];
  patientInsurances: readonly PatientInsurancePolicy[];
  selectedRxId: string;
  fulfillmentMode: FulfillmentMode;
  deliveryAddress: string;
  gpsPinnedCoords: { lat: number; lng: number } | null;
  locatingGps: boolean;
  paymentMethod: PaymentMethod;
  checkoutNotes: string;
  cartSubtotalMinor: number;
  courierQuoteMinor: number | null;
  deliveryFeeMinor: number;
  allowRxCourier?: boolean;
  pharmacyLawReference?: string | null;
  busy: boolean;
  onUpdateCartQty: (productId: string, delta: number) => void;
  onClearCart: () => void;
  onConfirmFacilitySwitch: () => void;
  onDismissFacilitySwitch: () => void;
  onSelectRxId: (rxId: string) => void;
  onSelectFulfillmentMode: (mode: FulfillmentMode) => void;
  onDeliveryAddressChange: (addr: string) => void;
  onDetectGpsLocation: () => void;
  onPaymentMethodChange: (method: PaymentMethod) => void;
  onCheckoutNotesChange: (note: string) => void;
  onSubmitCheckout: (e: FormEvent) => void;
}

/**
 * Slide-over cart & checkout drawer (replaces the permanent sidebar)
 * plus a compact floating checkout pill whenever the bag has items.
 */
export function PharmacyCartSidebar({
  open,
  onOpen,
  onClose,
  cart,
  pendingSwitchProduct,
  currencyCode,
  sessionToken,
  prescriptions,
  patientInsurances,
  selectedRxId,
  fulfillmentMode,
  deliveryAddress,
  gpsPinnedCoords,
  locatingGps,
  paymentMethod,
  checkoutNotes,
  cartSubtotalMinor,
  courierQuoteMinor,
  deliveryFeeMinor,
  allowRxCourier = false,
  pharmacyLawReference = null,
  busy,
  onUpdateCartQty,
  onClearCart,
  onConfirmFacilitySwitch,
  onDismissFacilitySwitch,
  onSelectRxId,
  onSelectFulfillmentMode,
  onDeliveryAddressChange,
  onDetectGpsLocation,
  onPaymentMethodChange,
  onCheckoutNotesChange,
  onSubmitCheckout,
}: PharmacyCartSidebarProps) {
  const { locale, t, isRtl } = useLocale();
  const copy = PHARMA_COPY[locale];
  const drawerRef = useRef<HTMLFormElement | null>(null);
  useFocusTrap(drawerRef, open);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !busy) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, busy, onClose]);

  const totalItems = cart.reduce((sum, l) => sum + l.quantity, 0);
  const cartRequiresRx = cart.some((line) => line.product.requiresPrescription);
  const rxPickupOnly = cartRequiresRx && !allowRxCourier;
  const activeCurrency = cart[0]?.product.currencyCode ?? currencyCode;
  const activeFacilityName = cart[0]?.product.facilityName ?? null;
  const eligibleRxList = prescriptions.filter((rx) => rx.status === "ISSUED");

  return (
    <>
      {/* Slide-Over Checkout Drawer */}
      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t("pharma.cartTitle")}
          dir={isRtl ? "rtl" : "ltr"}
          onClick={() => {
            if (!busy) onClose();
          }}
          className="fixed inset-0 z-[75] flex justify-end bg-slate-950/45 backdrop-blur-xs"
        >
          <form
            ref={drawerRef}
            id="pharma-checkout-panel"
            onClick={(e) => e.stopPropagation()}
            onSubmit={onSubmitCheckout}
            className="flex h-dvh w-full max-w-md flex-col bg-white shadow-2xl ring-1 ring-slate-900/[0.08]"
          >
            {/* Drawer Header */}
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-100 bg-[#FAFBFD] px-5 py-4">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#0B192C] text-white">
                  <ShoppingCart className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-[#0B192C]">
                    {t("pharma.cartTitle")}
                  </h2>
                  <p className="font-mono-tabular text-[11px] font-medium text-slate-500">
                    {totalItems}{" "}
                    {totalItems === 1 ? copy.itemWord : copy.itemsWord}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {cart.length > 0 ? (
                  <button
                    type="button"
                    onClick={onClearCart}
                    className="rounded-full px-2.5 py-1 text-xs font-semibold text-slate-500 transition hover:bg-rose-50 hover:text-rose-700"
                  >
                    {copy.clearBagBtn}
                  </button>
                ) : null}
                <button
                  type="button"
                  disabled={busy}
                  aria-label={copy.closeDrawerAria}
                  onClick={onClose}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200/85 bg-white text-slate-500 transition hover:border-slate-300 hover:text-[#0B192C]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-5 py-4 [scrollbar-width:thin]">
              {/* Pending Single-Pharmacy Cart Switch Confirmation */}
              {pendingSwitchProduct ? (
                <div className="space-y-2 rounded-2xl border border-amber-200 bg-amber-50/90 p-3.5 text-xs text-amber-950">
                  <p className="font-semibold">
                    {copy.switchCartPrefix} {pendingSwitchProduct.facilityName}?
                  </p>
                  <p className="text-[11px] text-amber-900">
                    {copy.switchCartBodyPrefix}{" "}
                    <strong>{pendingSwitchProduct.name}</strong>.
                  </p>
                  <div className="flex gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={onConfirmFacilitySwitch}
                      className="rounded-full bg-[#0B192C] px-3.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-[#172A45]"
                    >
                      {copy.switchAndAddBtn}
                    </button>
                    <button
                      type="button"
                      onClick={onDismissFacilitySwitch}
                      className="rounded-full border border-amber-300 bg-white px-3.5 py-1.5 text-[11px] font-semibold text-amber-950 transition hover:bg-amber-100/50"
                    >
                      {copy.keepBagBtn}
                    </button>
                  </div>
                </div>
              ) : null}

              {activeFacilityName ? (
                <div className="flex items-center gap-2 rounded-xl bg-slate-100/90 px-3 py-2 text-[11px] font-semibold text-[#0B192C]">
                  <Building2
                    className="h-3.5 w-3.5 shrink-0 text-slate-500"
                    aria-hidden="true"
                  />
                  <span className="truncate">
                    {copy.fulfillingViaPrefix} {activeFacilityName}
                  </span>
                </div>
              ) : null}

              {cart.length === 0 ? (
                <div className="space-y-3 rounded-2xl border border-slate-200/85 bg-[#FAFBFD] p-5 text-xs text-slate-600">
                  <p className="font-semibold text-[#0B192C]">
                    {t("pharma.emptyCart")}
                  </p>
                  <div className="space-y-1.5 pt-1 text-[11px] text-slate-500">
                    <p>{copy.bagHintPickup}</p>
                    <p>{copy.bagHintCourier}</p>
                    <p>{copy.bagHintRx}</p>
                  </div>
                </div>
              ) : (
                <>
                  <ul className="space-y-2">
                    {cart.map((line) => (
                      <li
                        key={line.product.id}
                        className="flex items-center justify-between gap-2.5 rounded-2xl border border-slate-200/85 bg-[#FAFBFD] p-2.5"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <ProductThumbnail
                            name={line.product.name}
                            category={line.product.category}
                            subtitle={line.product.facilityName}
                            imageUrl={line.product.imageUrl}
                            fit="cover"
                            className="h-12 w-12 shrink-0 rounded-xl"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-[#0B192C]">
                              <bdi dir="auto">{line.product.name}</bdi>
                            </p>
                            <div className="mt-0.5 flex items-center gap-1.5">
                              <span
                                dir="ltr"
                                className="font-mono-tabular text-[11px] font-bold text-slate-700"
                              >
                                {formatMinorMoney(
                                  line.product.priceMinor * line.quantity,
                                  line.product.currencyCode,
                                )}
                              </span>
                              {line.product.requiresPrescription ? (
                                <UiBadge tone="amber">Rx</UiBadge>
                              ) : null}
                            </div>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            aria-label={`${copy.decreasePrefix} ${line.product.name}`}
                            onClick={() => onUpdateCartQty(line.product.id, -1)}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-200/85 bg-white text-xs font-bold text-[#0B192C] hover:border-slate-300 active:scale-95"
                          >
                            -
                          </button>
                          <span className="w-6 text-center font-mono-tabular text-xs font-bold text-[#0B192C]">
                            {line.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label={`${copy.increasePrefix} ${line.product.name}`}
                            disabled={line.quantity >= line.product.stockQty}
                            onClick={() => onUpdateCartQty(line.product.id, 1)}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#0B192C] text-xs font-bold text-white hover:bg-[#172A45] disabled:opacity-40 active:scale-95"
                          >
                            +
                          </button>
                          <button
                            type="button"
                            aria-label={copy.removeItemAria}
                            onClick={() =>
                              onUpdateCartQty(line.product.id, -line.quantity)
                            }
                            className="ms-0.5 inline-flex h-7 w-7 items-center justify-center rounded-full text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>

                  {cartRequiresRx ? (
                    <div className="space-y-1.5 rounded-2xl border border-amber-200 bg-amber-50/75 p-3">
                      <p
                        id="checkout-rx-label"
                        className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-amber-900"
                      >
                        <ShieldAlert
                          className="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{copy.attachRxHeading}</span>
                      </p>
                      {!sessionToken ? (
                        <p className="text-xs text-amber-900">
                          <Link
                            href="/portal"
                            className="font-semibold underline"
                          >
                            {copy.signInWord}
                          </Link>{" "}
                          {copy.toAttachRxSuffix}
                        </p>
                      ) : eligibleRxList.length === 0 ? (
                        <p className="text-xs text-amber-900">
                          {copy.noActiveRxPrefix}{" "}
                          <Link
                            href="/booking"
                            className="font-semibold underline"
                          >
                            {copy.bookConsultLink}
                          </Link>{" "}
                          {copy.toReceiveRxSuffix}
                        </p>
                      ) : (
                        <div
                          id="checkout-rx-select"
                          role="radiogroup"
                          aria-label={copy.attachRxHeading}
                          className="space-y-1.5"
                        >
                          {eligibleRxList.map((rx) => {
                            const selected = selectedRxId === rx.id;
                            return (
                              <button
                                key={rx.id}
                                type="button"
                                role="radio"
                                aria-checked={selected}
                                onClick={() =>
                                  onSelectRxId(selected ? "" : rx.id)
                                }
                                className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-start text-xs transition active:scale-[0.99] ${
                                  selected
                                    ? "border-[#0B192C] bg-white text-[#0B192C] ring-1 ring-[#0B192C]"
                                    : "border-amber-200 bg-white text-slate-700 hover:border-amber-400"
                                }`}
                              >
                                <div className="min-w-0">
                                  <p className="truncate font-bold text-[#0B192C]">
                                    {rx.medications[0]?.name ?? "Rx"}
                                  </p>
                                  <p className="truncate text-[11px] text-slate-500">
                                    {formatPractitionerDisplayName(
                                      rx.doctorName,
                                    )}
                                  </p>
                                </div>
                                {selected ? (
                                  <Check
                                    className="h-4 w-4 shrink-0 text-[#0B192C]"
                                    aria-hidden="true"
                                  />
                                ) : null}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ) : null}

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectFulfillmentMode("PHARMACY_PICKUP")}
                      className={`flex flex-col items-start rounded-2xl border p-3 text-start transition active:scale-[0.98] ${
                        fulfillmentMode === "PHARMACY_PICKUP"
                          ? "border-[#0B192C] bg-[#FAFBFD] text-[#0B192C] ring-1 ring-[#0B192C]"
                          : "border-slate-200/85 bg-white text-slate-700 hover:border-slate-300"
                      }`}
                    >
                      <span className="text-xs font-bold">
                        {copy.pharmacyPickupTitle}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {copy.freeCounterSub}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={rxPickupOnly}
                      onClick={() =>
                        onSelectFulfillmentMode("COURIER_DELIVERY")
                      }
                      className={`flex flex-col items-start rounded-2xl border p-3 text-start transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${
                        fulfillmentMode === "COURIER_DELIVERY"
                          ? "border-[#0B192C] bg-[#FAFBFD] text-[#0B192C] ring-1 ring-[#0B192C]"
                          : "border-slate-200/85 bg-white text-slate-700 hover:border-slate-300"
                      }`}
                    >
                      <span className="inline-flex items-center gap-1 text-xs font-bold">
                        <Truck
                          className="h-3.5 w-3.5 text-[#0B192C]"
                          aria-hidden="true"
                        />
                        <span>{copy.courierDispatchTitle}</span>
                      </span>
                      <span className="font-mono-tabular text-[11px] text-slate-500">
                        {rxPickupOnly
                          ? copy.pickupOnlyRxSub
                          : courierQuoteMinor !== null
                            ? `+${formatMinorMoney(courierQuoteMinor, activeCurrency)}`
                            : copy.calculatedAtCheckout}
                      </span>
                    </button>
                  </div>

                  {rxPickupOnly ? (
                    <p className="rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2 text-[11px] leading-snug text-amber-950">
                      <strong>
                        {pharmacyLawReference ?? copy.defaultRegulationTitle}:
                      </strong>{" "}
                      {copy.rxPickupNotice}
                    </p>
                  ) : null}

                  {fulfillmentMode === "COURIER_DELIVERY" ? (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="checkout-address"
                          className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500"
                        >
                          {copy.deliveryAddressLabel}
                        </label>
                        <button
                          type="button"
                          disabled={locatingGps}
                          onClick={onDetectGpsLocation}
                          className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-[#0B192C] transition hover:bg-slate-200/70 disabled:opacity-50"
                        >
                          <LocateFixed className="h-3 w-3" aria-hidden="true" />
                          <span>
                            {locatingGps ? copy.detectingGps : copy.autoGpsPin}
                          </span>
                        </button>
                      </div>
                      <input
                        id="checkout-address"
                        type="text"
                        required
                        value={deliveryAddress}
                        onChange={(e) =>
                          onDeliveryAddressChange(e.target.value)
                        }
                        placeholder={copy.addressPlaceholder}
                        className="h-10 w-full rounded-xl border border-slate-200/85 bg-[#FAFBFD] px-3.5 text-xs text-[#0B192C] focus:border-[#0B192C]/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/[0.06]"
                      />
                      {gpsPinnedCoords ? (
                        <p className="flex items-center gap-1 font-mono-tabular text-[11px] font-medium text-emerald-700">
                          <MapPin
                            className="h-3 w-3 shrink-0"
                            aria-hidden="true"
                          />
                          <span>
                            {copy.gpsLockedPrefix} (
                            {gpsPinnedCoords.lat.toFixed(4)},{" "}
                            {gpsPinnedCoords.lng.toFixed(4)}){" "}
                            {copy.gpsLockedSuffix}
                          </span>
                        </p>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      {copy.paymentChannelLabel}
                    </span>
                    <div
                      id="checkout-payment"
                      role="radiogroup"
                      aria-label={copy.paymentChannelLabel}
                      className="grid grid-cols-1 gap-1.5"
                    >
                      {(
                        [
                          ...(process.env
                            .NEXT_PUBLIC_ALLOW_SIMULATED_PAYMENTS === "true"
                            ? [
                                {
                                  id: "CARD_SIMULATED" as const,
                                  label: copy.paymentMethods.CARD_SIMULATED,
                                  icon: CreditCard,
                                },
                              ]
                            : []),
                          {
                            id: "INSURANCE_COPAY" as const,
                            label: copy.paymentMethods.INSURANCE_COPAY,
                            icon: ShieldCheck,
                          },
                          {
                            id: "CASH_ON_DELIVERY" as const,
                            label: copy.paymentMethods.CASH_ON_DELIVERY,
                            icon: Banknote,
                          },
                        ] as const
                      ).map((pm) => {
                        const Icon = pm.icon;
                        const active = paymentMethod === pm.id;
                        return (
                          <button
                            key={pm.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => onPaymentMethodChange(pm.id)}
                            className={`flex min-h-[40px] items-center justify-between gap-2 rounded-xl border px-3 py-2 text-start text-xs font-semibold transition active:scale-[0.99] ${
                              active
                                ? "border-[#0B192C] bg-[#FAFBFD] text-[#0B192C] ring-1 ring-[#0B192C]"
                                : "border-slate-200/85 bg-white text-slate-700 hover:border-slate-300"
                            }`}
                          >
                            <span className="inline-flex items-center gap-2 truncate">
                              <Icon
                                className="h-3.5 w-3.5 shrink-0 text-slate-500"
                                aria-hidden="true"
                              />
                              <span className="truncate">{pm.label}</span>
                            </span>
                            {active ? (
                              <Check
                                className="h-3.5 w-3.5 shrink-0 text-[#0B192C]"
                                aria-hidden="true"
                              />
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                    {paymentMethod === "INSURANCE_COPAY" ? (
                      <div className="mt-1.5 rounded-xl border border-slate-200/85 bg-[#FAFBFD] px-3 py-2 text-[11px] text-slate-700">
                        {patientInsurances.length > 0 ? (
                          <span>
                            {copy.activePolicyLabel}{" "}
                            <strong className="text-[#0B192C]">
                              {patientInsurances[0]!.providerName}
                            </strong>{" "}
                            <span className="font-mono-tabular text-slate-500">
                              ({patientInsurances[0]!.policyNumber})
                            </span>
                          </span>
                        ) : (
                          <span>
                            {copy.noInsurancePrefix}{" "}
                            <Link
                              href="/patient"
                              className="font-semibold text-[#0B192C] underline"
                            >
                              {copy.myCareLink}
                            </Link>
                            .
                          </span>
                        )}
                      </div>
                    ) : null}
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="checkout-notes"
                      className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500"
                    >
                      {copy.pharmacistNoteLabel}
                    </label>
                    <div className="flex flex-wrap gap-1">
                      {(locale === "fr"
                        ? [
                            "Substitution générique DCI (Loi 17-04)",
                            "Feuille de soins CNSS / CNOPS",
                          ]
                        : locale === "ar"
                          ? [
                              "البديل الجنيس مقبول (قانون 17-04)",
                              "ورقة العلاج CNSS / CNOPS",
                            ]
                          : [
                              "Generic DCI substitution OK (Law 17-04)",
                              "CNSS / CNOPS Reimbursement Sheet",
                            ]
                      ).map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => onCheckoutNotesChange(preset)}
                          className="rounded-full border border-slate-200/85 bg-[#FAFBFD] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#0B192C] transition hover:border-[#0B192C]/40 hover:bg-white"
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                    <input
                      id="checkout-notes"
                      type="text"
                      value={checkoutNotes}
                      onChange={(e) => onCheckoutNotesChange(e.target.value)}
                      placeholder={copy.pharmacistNotePlaceholder}
                      className="h-10 w-full rounded-xl border border-slate-200/85 bg-[#FAFBFD] px-3.5 text-xs text-[#0B192C] focus:border-[#0B192C]/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/[0.06]"
                    />
                  </div>
                </>
              )}
            </div>

            {/* Sticky Drawer Footer Totals + Submit */}
            {cart.length > 0 ? (
              <div className="shrink-0 space-y-3 border-t border-slate-100 bg-[#FAFBFD] px-5 py-4">
                <div className="space-y-1 font-mono-tabular text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>{copy.subtotalLabel}</span>
                    <span>
                      {formatMinorMoney(cartSubtotalMinor, activeCurrency)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>{copy.courierFeeLabel}</span>
                    <span>
                      {fulfillmentMode === "PHARMACY_PICKUP"
                        ? copy.freeWord
                        : courierQuoteMinor !== null
                          ? formatMinorMoney(deliveryFeeMinor, activeCurrency)
                          : copy.quotedByServer}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200/80 pt-1.5 text-sm font-bold text-[#0B192C]">
                    <span>{copy.totalLabel}</span>
                    <span>
                      {formatMinorMoney(
                        cartSubtotalMinor + deliveryFeeMinor,
                        activeCurrency,
                      )}
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy || cart.length === 0}
                  className="h-10 w-full rounded-full bg-[#0B192C] px-4 text-xs font-semibold text-white shadow-sm transition-all hover:bg-[#172A45] active:scale-[0.98] disabled:opacity-50"
                >
                  {busy ? copy.processingCheckout : t("pharma.placeOrder")}
                </button>
              </div>
            ) : null}
          </form>
        </div>
      ) : null}

      {/* Compact Floating Bag Bar when cart has items & drawer is closed */}
      {cart.length > 0 && !open ? (
        <div className="fixed inset-x-3 bottom-4 z-40 sm:inset-x-auto sm:end-6">
          <button
            type="button"
            onClick={onOpen}
            className="flex w-full items-center justify-between gap-4 rounded-full bg-[#0B192C] px-5 py-3 text-white shadow-[0_18px_40px_-10px_rgba(11,25,44,0.45)] transition hover:bg-[#172A45] active:scale-[0.99] sm:w-auto"
          >
            <span className="flex items-center gap-2 text-xs font-semibold">
              <ShoppingCart
                className="h-4 w-4 text-emerald-300"
                aria-hidden="true"
              />
              <span>
                {totalItems}{" "}
                {totalItems === 1 ? copy.itemWord : copy.itemsWord}{" "}
                {copy.inBagWord}
              </span>
            </span>
            <span className="font-mono-tabular text-xs font-bold text-white/90">
              {formatMinorMoney(
                cartSubtotalMinor + deliveryFeeMinor,
                activeCurrency,
              )}{" "}
              · {copy.reviewCheckout}
            </span>
          </button>
        </div>
      ) : null}
    </>
  );
}
