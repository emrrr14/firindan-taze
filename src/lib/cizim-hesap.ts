import type { Cizim } from "./cizim-schema";

// Every number a drawing shows that is not in its data is calculated here. The model's own
// totals are never used.

/** Removes the noise of binary fractions (0.1 + 0.2) without touching real digits. */
const temizle = (n: number) => Number(n.toPrecision(12));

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

export type Istatistik = {
  sirali: number[];
  toplam: number;
  ortalama: number;
  ortanca: number;
  /** Places of the middle value(s) in `sirali`: one for an odd count, two for an even one. */
  ortadakiler: number[];
  /** Places in `sirali` of the values far from the rest. */
  ucDegerler: number[];
};

/** Linear interpolation between the sorted values, the way spreadsheets do it. */
function ceyrek(sirali: number[], oran: number): number {
  const yer = (sirali.length - 1) * oran;
  const alt = Math.floor(yer);
  const a = sirali[alt] ?? 0;
  const b = sirali[Math.min(alt + 1, sirali.length - 1)] ?? a;
  return a + (b - a) * (yer - alt);
}

export function istatistik(degerler: number[]): Istatistik {
  const sirali = [...degerler].sort((a, b) => a - b);
  const n = sirali.length;
  const toplam = temizle(sirali.reduce((t, d) => t + d, 0));
  const orta = Math.floor(n / 2);
  const ortadakiler = n === 0 ? [] : n % 2 === 1 ? [orta] : [orta - 1, orta];
  const ortanca = ortadakiler.reduce((t, i) => t + (sirali[i] ?? 0), 0) / (ortadakiler.length || 1);
  // A value more than 1,5 quartile ranges away from the middle half (Tukey's rule).
  const q1 = ceyrek(sirali, 0.25);
  const q3 = ceyrek(sirali, 0.75);
  const pay = 1.5 * (q3 - q1);
  const ucDegerler =
    n >= 4 && pay > 0 ? sirali.flatMap((d, i) => (d < q1 - pay || d > q3 + pay ? [i] : [])) : [];
  return {
    sirali,
    toplam,
    ortalama: n === 0 ? 0 : temizle(toplam / n),
    ortanca: temizle(ortanca),
    ortadakiler,
    ucDegerler,
  };
}

const birimli = (n: number, birim: string) => `${sayiYaz(n)}${birim ? ` ${birim}` : ""}`;
const parantezli = (d: number) => (d < 0 ? `(${sayiYaz(d)})` : sayiYaz(d));

/** "(10 + 15 + 20) ÷ 3 = 15"; a long list shows its total instead of every value. */
export function ortalamaIslemi(i: Istatistik): string {
  const n = i.sirali.length;
  const ust = n <= 8 ? `(${i.sirali.map(parantezli).join(" + ")})` : `Toplam ${sayiYaz(i.toplam)}`;
  return `${ust} ÷ ${n} ${esitlik(i.ortalama)} ${sayiYaz(i.ortalama)}`;
}

/** How the median was found; the even case spells out the two middle values. */
export function ortancaIslemi(i: Istatistik): string {
  const [a, b] = i.ortadakiler.map((k) => i.sirali[k] ?? 0);
  if (a === undefined) return "";
  if (b === undefined) return `ortadaki değer ${sayiYaz(a)}`;
  return `(${parantezli(a)} + ${parantezli(b)}) ÷ 2 ${esitlik(i.ortanca)} ${sayiYaz(i.ortanca)}`;
}

/** Why the mean and the median differ, or null when there is nothing to point at. */
export function ucDegerCumlesi(i: Istatistik): string | null {
  if (i.ucDegerler.length === 0 || i.ortalama === i.ortanca) return null;
  const uclar = i.ucDegerler.map((k) => sayiYaz(i.sirali[k] ?? 0)).join(", ");
  const yon = i.ortalama > i.ortanca ? "yukarı" : "aşağı";
  return `Uç değer (${uclar}) ortalamayı ${yon} çekiyor; ortancayı daha az etkiliyor.`;
}

/** The answers to a practice slide's data, for the teacher only. */
export function cevapAnahtari(c: Cizim): string | null {
  if (c.tur !== "sayi_dagilimi") return null;
  const i = istatistik(c.degerler);
  return [
    `sıralı: ${i.sirali.map((d) => sayiYaz(d)).join("; ")}`,
    ...(c.ortalama ? [`ortalama: ${ortalamaIslemi(i)}${c.birim ? ` ${c.birim}` : ""}`] : []),
    ...(c.ortanca ? [`ortanca: ${ortancaIslemi(i)}${c.birim ? ` ${c.birim}` : ""}`] : []),
  ].join(" · ");
}

/**
 * The drawing in words: read by screen readers and written to the speaker notes. On a
 * practice slide the answers are left out.
 */
export function cizimAciklamasi(c: Cizim, cevapsiz = false): string {
  const son = c.not ? ` ${c.not}` : "";
  const bas = c.baslik ? `${c.baslik}. ` : "";
  switch (c.tur) {
    case "sayi_dagilimi": {
      const ham = c.degerler.map((d) => sayiYaz(d)).join("; ");
      if (cevapsiz) return `${bas}Veriler: ${ham}${c.birim ? ` ${c.birim}` : ""}.${son}`;
      const i = istatistik(c.degerler);
      return [
        `${bas}Sıralı veriler: ${i.sirali.map((d) => sayiYaz(d)).join("; ")}${c.birim ? ` ${c.birim}` : ""}.`,
        ...(c.ortalama ? [`Aritmetik ortalama ${birimli(i.ortalama, c.birim)}.`] : []),
        ...(c.ortanca ? [`Ortanca ${birimli(i.ortanca, c.birim)}.`] : []),
        ...(c.ortalama && c.ortanca ? [ucDegerCumlesi(i) ?? ""] : []),
      ]
        .filter(Boolean)
        .join(" ")
        .concat(son);
    }
    case "sayi_dogrusu":
      return `${bas}Sayı doğrusunda: ${[...c.degerler]
        .sort((a, b) => a - b)
        .map((d) => birimli(d, c.birim))
        .join("; ")}.${son}`;
    case "sutun":
      return `${bas}${c.ogeler.map((o) => `${o.ad}: ${birimli(o.deger, c.birim)}`).join("; ")}.${son}`;
    case "kesir":
      return `${bas}${c.kesirler.map((k) => `${k.pay}/${k.payda}`).join("; ")}.${son}`;
    case "akis":
      return `${bas}${c.adimlar
        .map((a) => `${a.ad}${a.aciklama ? ` (${a.aciklama})` : ""}`)
        .join(" → ")}${c.dongu ? " → başa döner" : ""}.${son}`;
    case "karsilastirma":
      return `${bas}${c.satirlar
        .map((s) => `${s.ozellik} ${c.sol}: ${s.sol}; ${c.sag}: ${s.sag}.`)
        .join(" ")}${son}`;
    case "zaman":
      return `${bas}${c.olaylar.map((o) => `${o.zaman}: ${o.olay}`).join("; ")}.${son}`;
  }
}
