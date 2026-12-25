// Finds quoted passages in an essay after normalising whitespace and quote characters.

const TIRNAK: Record<string, string> = {
  "“": '"',
  "”": '"',
  "„": '"',
  "«": '"',
  "»": '"',
  "‘": "'",
  "’": "'",
  "‚": "'",
  "`": "'",
};

/** Normalised text plus, for each normalised character, its index in the original. */
function normallestir(metin: string): { duz: string; harita: number[] } {
  let duz = "";
  const harita: number[] = [];
  let oncekiBosluk = true;
  for (let i = 0; i < metin.length; i++) {
    const ham = metin[i] ?? "";
    if (/\s/.test(ham)) {
      if (!oncekiBosluk) {
        duz += " ";
        harita.push(i);
      }
      oncekiBosluk = true;
      continue;
    }
    duz += TIRNAK[ham] ?? ham;
    harita.push(i);
    oncekiBosluk = false;
  }
  return { duz, harita };
}

function alintiTemizle(alinti: string): string {
  const { duz } = normallestir(alinti);
  return duz
    .trim()
    .replace(/^(\.\.\.|…)+\s*/, "")
    .replace(/\s*(\.\.\.|…)+$/, "")
    .replace(/^["']+|["']+$/g, "")
    .trim();
}

export type Eslesme = { bas: number; son: number };

/**
 * For each quote, its range in the original text, or null when it cannot be found or
 * overlaps a quote matched earlier.
 */
export function alintilariEsle(metin: string, alintilar: string[]): (Eslesme | null)[] {
  const { duz, harita } = normallestir(metin);
  const kucuk = duz.toLocaleLowerCase("tr");
  const ayniBoy = kucuk.length === duz.length;
  const alinan: Eslesme[] = [];

  return alintilar.map((alinti) => {
    const aranan = alintiTemizle(alinti);
    if (aranan.length < 2) return null;
    let i = duz.indexOf(aranan);
    if (i < 0 && ayniBoy) {
      const k = aranan.toLocaleLowerCase("tr");
      if (k.length === aranan.length) i = kucuk.indexOf(k);
    }
    if (i < 0) return null;
    const bas = harita[i];
    const sonHarf = harita[i + aranan.length - 1];
    if (bas === undefined || sonHarf === undefined) return null;
    const e = { bas, son: sonHarf + 1 };
    if (alinan.some((a) => e.bas < a.son && a.bas < e.son)) return null;
    alinan.push(e);
    return e;
  });
}

export type Paragraf = { bas: number; son: number; metin: string };

export function paragraflar(metin: string): Paragraf[] {
  const sonuc: Paragraf[] = [];
  for (const m of metin.matchAll(/[^\n]+/g)) {
    if (m[0].trim().length === 0) continue;
    sonuc.push({ bas: m.index, son: m.index + m[0].length, metin: m[0] });
  }
  return sonuc;
}
