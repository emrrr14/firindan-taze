import { COZULMUS, SORULAN, type CizimDurumu } from "./cizim-durum";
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

/** The mean as the board shows it: the total first, then the division. */
export function ortalamaAdimi(i: Istatistik, birim = ""): string {
  const n = i.sirali.length;
  return `${parantezli(i.toplam)} ÷ ${n} ${esitlik(i.ortalama)} ${birimli(i.ortalama, birim)}`;
}

/** The two middle values of an even count; nothing to calculate for an odd one. */
export function ortancaAdimi(i: Istatistik, birim = ""): string {
  const [a, b] = i.ortadakiler.map((k) => i.sirali[k] ?? 0);
  if (a === undefined || b === undefined) return "";
  return `(${parantezli(a)} + ${parantezli(b)}) ÷ 2 ${esitlik(i.ortanca)} ${birimli(i.ortanca, birim)}`;
}

type Kesir = { pay: number; payda: number };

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

/** The largest and the smallest column and the difference between them. */
export function sutunFarki(c: Extract<Cizim, { tur: "sutun" }>): string | null {
  const sirali = [...c.ogeler].sort((a, b) => b.deger - a.deger);
  const cok = sirali[0];
  const az = sirali[sirali.length - 1];
  if (!cok || !az || cok.deger === az.deger) return null;
  // Two columns sharing the top or the bottom have no single name.
  if (sirali[1]?.deger === cok.deger || sirali[sirali.length - 2]?.deger === az.deger) return null;
  return `En çok ${cok.ad}, en az ${az.ad}. Fark: ${sayiYaz(cok.deger)} − ${sayiYaz(az.deger)} = ${birimli(temizle(cok.deger - az.deger), c.birim)}.`;
}

/** Why the mean and the median differ, or null when there is nothing to point at. */
export function ucDegerCumlesi(i: Istatistik): string | null {
  if (i.ucDegerler.length === 0 || i.ortalama === i.ortanca) return null;
  // Values far away on both sides pull against each other: no single direction to name.
  const altta = i.ucDegerler.filter((k) => (i.sirali[k] ?? 0) < i.ortanca).length;
  if (altta !== 0 && altta !== i.ucDegerler.length) return null;
  const uclar = i.ucDegerler.map((k) => sayiYaz(i.sirali[k] ?? 0)).join(", ");
  const yon = i.ortalama > i.ortanca ? "yukarı" : "aşağı";
  return `Uç değer (${uclar}) ortalamayı ${yon} çekiyor; ortancayı daha az etkiliyor.`;
}

/** The answers to a practice slide's data, for the teacher only. */
export function cevapAnahtari(c: Cizim): string | null {
  if (c.tur === "kesir") return kesirKarsilastir(c.kesirler);
  if (c.tur !== "sayi_dagilimi") return null;
  const i = istatistik(c.degerler);
  return [
    `sıralı: ${i.sirali.map((d) => sayiYaz(d)).join("; ")}`,
    ...(c.ortalama ? [`ortalama: ${ortalamaIslemi(i)}${c.birim ? ` ${c.birim}` : ""}`] : []),
    ...(c.ortanca ? [`ortanca: ${ortancaIslemi(i)}${c.birim ? ` ${c.birim}` : ""}`] : []),
  ].join(" · ");
}

/**
 * The drawing in words: read by screen readers and written to the speaker notes. It says only
 * what the drawing shows: a closed step or answer is not in it.
 */
export function cizimAciklamasi(c: Cizim, durum: CizimDurumu | boolean = COZULMUS): string {
  const d = typeof durum === "boolean" ? (durum ? SORULAN : COZULMUS) : durum;
  const son = c.not ? ` ${c.not}` : "";
  const bas = c.baslik ? `${c.baslik}. ` : "";
  const bekleyen = d.uygulama && d.siralat && !d.sonuc;
  const alfabetik = (l: string[]) => [...l].sort((a, b) => a.localeCompare(b, "tr"));
  switch (c.tur) {
    case "sayi_dagilimi": {
      const i = istatistik(c.degerler);
      const sirali = d.sirali || (d.ortanca && c.ortanca);
      const degerler = (sirali ? i.sirali : c.degerler).map((v) => sayiYaz(v)).join("; ");
      return [
        `${bas}${sirali ? "Sıralı veriler" : "Veriler"}: ${degerler}${c.birim ? ` ${c.birim}` : ""}.`,
        ...(c.ortalama && d.ortalama
          ? [`Aritmetik ortalama ${birimli(i.ortalama, c.birim)}.`]
          : []),
        ...(c.ortanca && d.ortanca ? [`Ortanca ${birimli(i.ortanca, c.birim)}.`] : []),
        ...(c.ortalama && c.ortanca && d.ortalama && d.ortanca ? [ucDegerCumlesi(i) ?? ""] : []),
      ]
        .filter(Boolean)
        .join(" ")
        .concat(son);
    }
    case "sayi_dogrusu": {
      const l = bekleyen ? c.degerler : [...c.degerler].sort((a, b) => a - b);
      const liste = l.map((v) => birimli(v, c.birim)).join("; ");
      return `${bas}${bekleyen ? "Sayı doğrusuna yerleştirilecek sayılar" : "Sayı doğrusunda"}: ${liste}.${son}`;
    }
    case "sutun": {
      const fark = d.sonuc ? sutunFarki(c) : null;
      return `${bas}${c.ogeler.map((o) => `${o.ad}: ${birimli(o.deger, c.birim)}`).join("; ")}.${fark ? ` ${fark}` : ""}${son}`;
    }
    case "kesir": {
      const sonuc = d.sonuc ? kesirKarsilastir(c.kesirler) : null;
      return `${bas}Eşit büyüklükte bütünler: ${c.kesirler.map((k) => `${k.pay}/${k.payda}`).join("; ")}.${sonuc ? ` ${sonuc}.` : ""}${son}`;
    }
    case "akis":
      if (bekleyen) {
        return `${bas}Sıralanacak adımlar: ${alfabetik(c.adimlar.map((a) => a.ad)).join("; ")}.${son}`;
      }
      return `${bas}${c.adimlar
        .slice(0, d.gorunen)
        .map((a) => `${a.ad}${a.aciklama ? ` (${a.aciklama})` : ""}`)
        .join(" → ")}${c.dongu && d.gorunen >= c.adimlar.length ? " → başa döner" : ""}.${son}`;
    case "karsilastirma":
      return `${bas}${c.satirlar
        .slice(0, d.gorunen)
        .map((s) => `${s.ozellik} ${c.sol}: ${s.sol}; ${c.sag}: ${s.sag}.`)
        .join(" ")}${son}`;
    case "zaman":
      if (bekleyen) {
        return `${bas}Sıralanacak olaylar: ${alfabetik(c.olaylar.map((o) => o.olay)).join("; ")}.${son}`;
      }
      return `${bas}${c.olaylar
        .slice(0, d.gorunen)
        .map((o) => `${o.zaman}: ${o.olay}`)
        .join("; ")}.${son}`;
  }
}

/** How to go about a practice task, never what comes out of it. */
export function ipucuMetni(c: Cizim): string {
  switch (c.tur) {
    case "sayi_dagilimi": {
      const cift = c.degerler.length % 2 === 0;
      return [
        ...(c.ortalama ? ["Ortalama: sayıları topla, veri adedine böl."] : []),
        ...(c.ortanca
          ? [
              cift
                ? "Ortanca: sırala, ortadaki iki değerin ortalamasını al."
                : "Ortanca: sırala, ortadaki değere bak.",
            ]
          : []),
        ...(!c.ortalama && !c.ortanca ? ["En küçük sayıdan başlayarak sırala."] : []),
      ].join(" ");
    }
    case "sayi_dogrusu":
      return "Sayı doğrusunda sağa gittikçe sayılar büyür.";
    case "sutun":
      return "Sütunların boylarını ve üstlerindeki değerleri karşılaştır.";
    case "kesir":
      return "Bütünler eşit. Payda kaç eş parça olduğunu, pay kaçının alındığını söyler.";
    case "akis":
      return "Her adım bir sonrakini nasıl başlatıyor? İlk adımı bul ve oradan ilerle.";
    case "karsilastirma":
      return "Önce ortak özelliği bul, sonra farkı söyle.";
    case "zaman":
      return "Hangi olay ötekini mümkün kıldı? Önce ondan başla.";
  }
}
