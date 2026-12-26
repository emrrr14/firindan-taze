// How numbers and fractions are written and compared, for every drawing.

/** Removes the noise of binary fractions (0.1 + 0.2) without touching real digits. */
export const temizle = (n: number) => Number(n.toPrecision(12));

/** "7,5" · "1.250" · "24,33" (at most two decimals), written the Turkish way. */
export function sayiYaz(n: number, enCokBasamak = 2): string {
  return new Intl.NumberFormat("tr-TR", { maximumFractionDigits: enCokBasamak })
    .format(temizle(n))
    .replace(/^-/, "−");
}

/** "=" when two decimals show the value exactly, otherwise "≈". */
export function esitlik(n: number): "=" | "≈" {
  const t = temizle(n);
  return Math.abs(t - Math.round(t * 100) / 100) < 1e-9 ? "=" : "≈";
}

export type Kesir = { pay: number; payda: number };

/** "1/3 > 1/4": compared by cross-multiplying, so no rounding is involved. */
export function kesirIsareti(a: Kesir, b: Kesir): "<" | "=" | ">" {
  const fark = a.pay * b.payda - b.pay * a.payda;
  return fark < 0 ? "<" : fark > 0 ? ">" : "=";
}

/** The given fractions in order, or null for a single one. */
export function kesirKarsilastir(kesirler: Kesir[]): string | null {
  if (kesirler.length < 2) return null;
  const sirali =
    kesirler.length === 2
      ? kesirler
      : [...kesirler].sort((a, b) => a.pay * b.payda - b.pay * a.payda);
  return sirali
    .map((k, i) => {
      const once = sirali[i - 1];
      return `${once ? `${kesirIsareti(once, k)} ` : ""}${k.pay}/${k.payda}`;
    })
    .join(" ");
}
