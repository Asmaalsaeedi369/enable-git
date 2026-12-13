export type CurrencyInfo = { code: string; name: string };

export const CURRENCIES: CurrencyInfo[] = [
  { code: "KWD", name: "Kuwaiti dinar" },
  { code: "BHD", name: "Bahraini dinar" },
  { code: "OMR", name: "Omani rial" },
  { code: "JOD", name: "Jordanian dinar" },
  { code: "USD", name: "US dollar" },
  { code: "EUR", name: "Euro" },
  { code: "GBP", name: "British pound" },
  { code: "SAR", name: "Saudi riyal" },
  { code: "AED", name: "UAE dirham" },
  { code: "QAR", name: "Qatari riyal" },
  { code: "EGP", name: "Egyptian pound" },
  { code: "INR", name: "Indian rupee" },
  { code: "CAD", name: "Canadian dollar" },
  { code: "AUD", name: "Australian dollar" },
  { code: "CHF", name: "Swiss franc" },
  { code: "JPY", name: "Japanese yen" },
];

export const DEFAULT_CURRENCY = "KWD";

/** Number of decimal places the currency uses (KWD 3, USD 2, JPY 0). */
export function decimalsFor(code: string): number {
  return new Intl.NumberFormat("en", { style: "currency", currency: code }).resolvedOptions()
    .maximumFractionDigits ?? 2;
}

/** Minor units per major unit: KWD 1000 fils, USD 100 cents, JPY 1 yen. */
export function minorFactor(code: string): number {
  return 10 ** decimalsFor(code);
}

/** Convert a typed major-unit amount into whole minor units, e.g. "12.5" KWD -> 12500. */
export function toMinor(value: string, code: string): number {
  const n = Number.parseFloat(value);
  return Number.isFinite(n) ? Math.round(n * minorFactor(code)) : 0;
}

export function formatMoney(minor: number, code: string): string {
  return new Intl.NumberFormat("en", { style: "currency", currency: code }).format(
    minor / minorFactor(code),
  );
}

export function fractionStep(code: string): string {
  return decimalsFor(code) === 0 ? "1" : (10 ** -decimalsFor(code)).toFixed(decimalsFor(code));
}

export function minorToInput(minor: number, code: string): string {
  return (minor / minorFactor(code)).toFixed(decimalsFor(code));
}
