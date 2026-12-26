import { z } from "zod";

import { istatistik, sayiYaz } from "./cizim-hesap";
import type { YorumTuru } from "./kompozisyon-schema";
import { blokKisaAdi, type OnayDurumu } from "./plan-blocks";
import type { Uyari, UyariKodu } from "./plan-denetim";
import type { BlokId } from "./plan-schema";
import type { SohbetYanit } from "./sohbet-schema";

// The lesson guide: one character on all three tools. Everything it shows is derived here from
// what the app already knows; it asks the model nothing and changes no plan, chat or essay.

/** The four drawings of the sprite (src/assets/rehber-pozlar.webp). */
export type Poz = "selam" | "dusun" | "incele" | "onay";

/** A pose for work shorter than this would only flicker. */
export const BEKLEME_ESIGI_MS = 250;
export const KUTLAMA_MS = 1000;

// ---- Preference, kept in this browser ----

export const REHBER_ANAHTARI = "firindan-taze:rehber";
export const TERCIHLER = ["goster", "hareketsiz", "gizle"] as const;
export type RehberTercihi = (typeof TERCIHLER)[number];

const KAPATILAN_SINIRI = 60;
const KayitSema = z.object({
  surum: z.literal(1),
  tercih: z.enum(TERCIHLER),
  /** The first greeting has been shown. */
  selam: z.boolean(),
  /** Suggestions closed with "Şimdi değil": a plan's id and the note, no text of anyone's. */
  kapatilan: z.array(z.string().max(120)).max(KAPATILAN_SINIRI),
});
export type RehberKaydi = z.infer<typeof KayitSema>;
export const BOS_REHBER: RehberKaydi = { surum: 1, tercih: "goster", selam: false, kapatilan: [] };

type Kasa = Pick<Storage, "getItem" | "setItem">;

/** An unknown or broken record means the defaults; blocked storage too. */
export function rehberOku(kasa?: Kasa): RehberKaydi {
  try {
    const ham = (kasa ?? window.localStorage).getItem(REHBER_ANAHTARI);
    const r = KayitSema.safeParse(ham ? JSON.parse(ham) : null);
    return r.success ? r.data : BOS_REHBER;
  } catch {
    return BOS_REHBER;
  }
}

export function rehberYaz(k: RehberKaydi, kasa?: Kasa): void {
  try {
    (kasa ?? window.localStorage).setItem(REHBER_ANAHTARI, JSON.stringify(k));
  } catch {
    // Storage blocked: the choice lasts for this page.
  }
}

export function oneriyiKapat(k: RehberKaydi, anahtar: string): RehberKaydi {
  if (k.kapatilan.includes(anahtar)) return k;
  return { ...k, kapatilan: [...k.kapatilan, anahtar].slice(-KAPATILAN_SINIRI) };
}

// ---- Hazırla ----

// What costs the lesson most when it is missed comes first; certain findings before the rest.
const ONCELIK: readonly UyariKodu[] = [
  "hesap",
  "istatistik",
  "cizim-veri",
  "alfabe",
  "cikis",
  "enerji",
  "cift-veri",
  "veri-adedi",
  "birim",
  "tanim",
  "hedef",
  "konu",
  "ogretmen-dili",
  "kod",
  "uzun",
];

export const uyariAnahtari = (planId: string, u: Pick<Uyari, "blok" | "kod">): string =>
  `${planId}:${u.blok}:${u.kod}`;

/** The one note the guide points at: open, not approved, not closed for this plan. */
export function oneCikanUyari(
  uyarilar: Uyari[],
  onay: OnayDurumu,
  planId: string,
  kapatilan: readonly string[],
): Uyari | null {
  const agirlik = (u: Uyari) => (u.kesin ? 0 : 100) + ONCELIK.indexOf(u.kod);
  return (
    uyarilar
      .filter((u) => !onay[u.blok] && !kapatilan.includes(uyariAnahtari(planId, u)))
      .sort((a, b) => agirlik(a) - agirlik(b))[0] ?? null
  );
}

export type HazirlaYeri = {
  /** Beside the approval progress, above the plan, or in one section (its id). */
  yer: "ilerleme" | "ust" | (string & {});
  poz: Poz;
  icerik: "yok" | "uretim" | "ornek" | "yonlendir" | "inceleme" | "kutlama";
};

/** Where the guide is on a plan: always exactly one place. */
export function hazirlaYeri(d: {
  /** The section being written again, once the wait is long enough to show. */
  uretilen: BlokId | null;
  uyari: Uyari | null;
  /** The teacher followed the guide to the note's section. */
  gidildi: boolean;
  /** The one-time sign: `an` while it lasts, then the guide stays there, calm. */
  kutlama: { yer: string; an: boolean } | null;
}): HazirlaYeri {
  if (d.uretilen) return { yer: d.uretilen, poz: "dusun", icerik: "uretim" };
  // A note to look at comes before any sign of success.
  if (d.uyari) {
    if (d.uyari.kod === "cift-veri") return { yer: d.uyari.blok, poz: "dusun", icerik: "ornek" };
    return d.gidildi
      ? { yer: d.uyari.blok, poz: "incele", icerik: "inceleme" }
      : { yer: "ust", poz: "incele", icerik: "yonlendir" };
  }
  if (d.kutlama) {
    return { yer: d.kutlama.yer, poz: d.kutlama.an ? "onay" : "incele", icerik: "kutlama" };
  }
  return { yer: "ilerleme", poz: "incele", icerik: "yok" };
}

const SAYI_ADLARI: Record<number, string> = { 4: "dört", 6: "altı", 8: "sekiz", 10: "on" };

/** The guide's words for a note. The note itself says what is wrong; this says why to look. */
export function uyariMetni(u: Uyari): { baslik: string; metin: string } {
  const ad = blokKisaAdi(u.blok);
  switch (u.kod) {
    case "cift-veri": {
      const n = u.veri?.length;
      const adet = n ? `${SAYI_ADLARI[n] ?? n} sayı` : "çift sayıda veri";
      return {
        baslik: "Küçük bir hatırlatma",
        metin: `Bu ${u.blok === "slayt4" ? "alıştırmada" : "bölümde"} ${adet} var. Önce ortadaki iki sayıyla ne yapacağımızı gösterelim mi?`,
      };
    }
    case "hesap":
    case "istatistik":
    case "cizim-veri":
    case "veri-adedi":
      return {
        baslik: `${ad}taki sayılara bakalım`,
        metin: "Sınıfa yansıtmadan önce sayıları bir kez birlikte kontrol etmek iyi olur.",
      };
    case "cikis":
      return {
        baslik: "Dersin son sorusuna bakalım",
        metin: "İyi bir son soru, öğrencinin dersten ne anladığını size gösterir.",
      };
    case "alfabe":
    case "kod":
    case "uzun":
    case "erken-cevap":
    case "ogretmen-dili":
    case "bilgi":
      return {
        baslik: `${ad} için küçük bir not`,
        metin: "Bu bölümü bir de öğrencinin gözüyle okuyalım.",
      };
    case "birim":
    case "konu":
    case "hedef":
      return {
        baslik: "Dersin bütününe bakalım",
        metin: "Hedefler, örnekler ve konu aynı dersi anlatıyor mu, birlikte bakalım.",
      };
    case "tanim":
    case "enerji":
      return {
        baslik: "Bir kavrama birlikte bakalım",
        metin: "Öğrenci bu ifadeyi olduğu gibi öğrenecek; bir kez okumakta yarar var.",
      };
  }
}

export type OrtancaOrnegi = { sayilar: number[]; orta: [number, number]; ortanca: number };

const ORNEK_VERILERI = [
  [2, 4, 8, 10],
  [3, 5, 9, 12],
  [1, 6, 12, 15],
];

/** A worked example with other numbers and another median: the exercise keeps its answer. */
export function ortancaOrnegi(alistirma: readonly number[] = []): OrtancaOrnegi {
  const cevap = alistirma.length > 0 ? istatistik([...alistirma]).ortanca : null;
  const imza = (l: readonly number[]) => [...l].sort((a, b) => a - b).join(";");
  const uygun = ORNEK_VERILERI.find(
    (v) => istatistik(v).ortanca !== cevap && imza(v) !== imza(alistirma),
  );
  const sayilar = uygun ?? [2, 4, 8, 10];
  return {
    sayilar,
    orta: [sayilar[1] ?? 0, sayilar[2] ?? 0],
    ortanca: istatistik(sayilar).ortanca,
  };
}

export function ortancaOrnegiMetni(o: OrtancaOrnegi): string {
  const [a, b] = o.orta;
  const liste = `${o.sayilar
    .slice(0, -1)
    .map((n) => sayiYaz(n))
    .join(", ")} ve ${sayiYaz(o.sayilar[o.sayilar.length - 1] ?? 0)}`;
  return `${liste} sıralı. Ortadaki sayılar ${sayiYaz(a)} ve ${sayiYaz(b)}. Ortanca, bu iki sayının ortalaması olan ${sayiYaz(o.ortanca)}.`;
}

// ---- Sor ----

/**
 * The guide's face beside a reply. The reply has no field that says "the answer is right"
 * ("kontrol" only means an answer was looked at), so there is no success pose here: guessing it
 * from the text could celebrate a wrong answer. A safety message ("destek") has no guide at all.
 */
export function sohbetPozu(tur: SohbetYanit["tur"]): Poz | null {
  return tur === "destek" ? null : "dusun";
}

// ---- Değerlendir ----

export type DegerlendirmeHedefi =
  { tur: "cumle"; id: number; metin: string } | { tur: "olcut"; metin: string };

/** Which part of the finished draft to open first: a marked sentence, or the criteria. */
export function degerlendirmeHedefi(
  metinde: readonly { yorum: { id: number; tur: YorumTuru } }[],
): DegerlendirmeHedefi {
  const ilk = (t: YorumTuru) => metinde.find((m) => m.yorum.tur === t)?.yorum;
  const yanilgi = ilk("yanilgi");
  if (yanilgi) {
    return {
      tur: "cumle",
      id: yanilgi.id,
      metin: "İşaretli cümlede kavramın nasıl anlatıldığını birlikte inceleyelim.",
    };
  }
  const gelistir = ilk("gelistir");
  if (gelistir) {
    return {
      tur: "cumle",
      id: gelistir.id,
      metin: "İlk geliştirme önerisi metinde işaretli. Oradan başlayabiliriz.",
    };
  }
  return { tur: "olcut", metin: "Puanlar ve gerekçeleri sizin kararınızı bekliyor." };
}
