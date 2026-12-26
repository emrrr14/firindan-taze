import { cevapAnahtari, cizimAciklamasi } from "./cizim-hesap";
import { cizimAlanEtiketi, cizimMetni, cizimOku } from "./cizim-metin";
import type { Cizim } from "./cizim-schema";
import { dersSatiri } from "./ders";
import { BLOK_IDLERI, type BlokId, type Ek, type Plan, type Slayt, type Yama } from "./plan-schema";
import {
  EK_SURESI,
  EN_COK_EK_SURESI,
  EN_COK_SLAYT_SURESI,
  dakikaOku,
  ekSuresi,
  sureEtiketi,
  sureOzeti,
} from "./sure";
import { otomatikGorsel, slaytGorseli } from "./gorsel-cozum";
import { slaytDuzeni, varsayilanDurum } from "./slayt-duzeni";

export type OnayDurumu = Record<BlokId, boolean>;

export function bosOnay(): OnayDurumu {
  return {
    hedefler: false,
    kavramlar: false,
    slayt1: false,
    slayt2: false,
    slayt3: false,
    slayt4: false,
    slayt5: false,
    sorular: false,
    yanilgi: false,
  };
}

/** Approved sections: the nine blocks plus the added activities. */
export function onayliSayisi(onay: OnayDurumu, ekler: Ek[] = []): number {
  return BLOK_IDLERI.filter((id) => onay[id]).length + ekler.filter((e) => e.onayli).length;
}

export function bolumSayisi(ekler: Ek[] = []): number {
  return BLOK_IDLERI.length + ekler.length;
}

// "9 bölümden 3'ü onaylandı": the suffix follows Turkish vowel harmony, by the last word of
// the number as it is read (3 üç: 'ü, 10 on: 'u, 12 on iki: 'si, 20 yirmi: 'si).
const BIRLER = ["ı", "i", "si", "ü", "ü", "i", "sı", "si", "i", "u"];
const ONLAR = ["", "u", "si", "u", "ı", "si", "ı", "i", "i", "ı"];
export function sayiEki(n: number): string {
  const birler = n % 10;
  if (n === 0 || birler !== 0) return BIRLER[birler] ?? "i";
  return ONLAR[Math.floor(n / 10) % 10] || "ü";
}
export function ilerlemeMetni(onay: OnayDurumu, ekler: Ek[] = []): string {
  const n = onayliSayisi(onay, ekler);
  return `${bolumSayisi(ekler)} bölümden ${n}'${sayiEki(n)} onaylandı`;
}

export const EK_ADI = "Pekiştirme etkinliği";

/** "Pekiştirme etkinliği", numbered only when the plan has more than one. */
export function ekBasligi(sira: number, toplam: number): string {
  return toplam > 1 ? `${EK_ADI} ${sira + 1}` : EK_ADI;
}

/** Adds an activity after "Sık yapılan yanlış", as a draft. The same id is added once. */
export function ekEkle(
  ekler: Ek[],
  id: string,
  tespit: { yanilgi: string; etkinlik: string },
  sureDk: number = EK_SURESI,
): Ek[] {
  if (ekler.some((e) => e.id === id)) return ekler;
  return [
    ...ekler,
    { id, yanilgi: tespit.yanilgi, etkinlik: tespit.etkinlik, onayli: false, sureDk },
  ];
}

export function ekOnayla(ekler: Ek[], id: string, onayli = true): Ek[] {
  return ekler.map((e) => (e.id === id ? { ...e, onayli } : e));
}

export function ekCikar(ekler: Ek[], id: string): Ek[] {
  return ekler.filter((e) => e.id !== id);
}

export function tumEkleriOnayla(ekler: Ek[]): Ek[] {
  return ekler.map((e) => (e.onayli ? e : { ...e, onayli: true }));
}

export function ekAlanlari(ek: Ek): Alan[] {
  return [
    { etiket: "Kavram yanılgısı", deger: ek.yanilgi },
    { etiket: "Etkinlik", deger: ek.etkinlik },
    { etiket: SURE_ETIKETI, deger: String(ekSuresi(ek)), dakika: EN_COK_EK_SURESI },
  ];
}

/** Same rule as the blocks: a real change sends the activity back to draft. */
export function ekiDuzenle(ekler: Ek[], id: string, degerler: string[]): Ek[] {
  const yanilgi = (degerler[0] ?? "").trim();
  const etkinlik = (degerler[1] ?? "").trim();
  const yazilanSure = dakikaOku(degerler[2] ?? "", EN_COK_EK_SURESI);
  return ekler.map((e) => {
    if (e.id !== id) return e;
    const sureDk = yazilanSure ?? ekSuresi(e);
    if (e.yanilgi.trim() === yanilgi && e.etkinlik.trim() === etkinlik && ekSuresi(e) === sureDk) {
      return e;
    }
    return { ...e, yanilgi, etkinlik, sureDk, onayli: false };
  });
}

export function slaytSirasi(id: BlokId): number | null {
  const m = /^slayt([1-5])$/.exec(id);
  return m ? Number(m[1]) - 1 : null;
}

export function slaytAl(plan: Plan, id: BlokId): Slayt | null {
  const i = slaytSirasi(id);
  return i === null ? null : (plan.slaytlar[i] ?? null);
}

export function blokBasligi(plan: Plan, id: BlokId): string {
  const i = slaytSirasi(id);
  if (i !== null) return `${i + 1}. slayt: ${plan.slaytlar[i]?.baslik ?? ""}`;
  if (id === "hedefler") return "Hedefler";
  if (id === "kavramlar") return "Anahtar kavramlar";
  if (id === "sorular") return "Tartışma soruları";
  return "Sık yapılan yanlış";
}

/** "Hedefler", "3. slayt": the block's name without the slide title. */
export function blokKisaAdi(id: BlokId): string {
  const i = slaytSirasi(id);
  if (i !== null) return `${i + 1}. slayt`;
  if (id === "hedefler") return "Hedefler";
  if (id === "kavramlar") return "Anahtar kavramlar";
  if (id === "sorular") return "Tartışma soruları";
  return "Sık yapılan yanlış";
}

/** The blocks the teacher has not approved yet, in plan order. */
export function onaysizBloklar(onay: OnayDurumu): BlokId[] {
  return BLOK_IDLERI.filter((id) => !onay[id]);
}

export function tumunuOnayla(onay: OnayDurumu): OnayDurumu {
  const yeni = { ...onay };
  for (const id of BLOK_IDLERI) yeni[id] = true;
  return yeni;
}

/**
 * Saving an edit: when the text really changed the block goes back to draft, so the teacher
 * approves the new text; saving without a change keeps the approval as it was.
 */
export function duzenlemeyiKaydet(
  plan: Plan,
  onay: OnayDurumu,
  id: BlokId,
  degerler: string[],
): { plan: Plan; onay: OnayDurumu } {
  const yeni = alanlariUygula(plan, id, degerler);
  const metinler = (p: Plan) => JSON.stringify(blokAlanlari(p, id).map((a) => a.deger.trim()));
  if (metinler(yeni) === metinler(plan)) return { plan, onay };
  return { plan: yeni, onay: { ...onay, [id]: false } };
}

export function yamaUygula(plan: Plan, id: BlokId, yama: Yama): Plan {
  const i = slaytSirasi(id);
  if (i !== null) {
    const yeni = yama.slayt;
    if (!yeni) return plan;
    // A rewritten slide keeps the minutes the plan had given it: the lesson's total stays put.
    // It also keeps the teacher's decision about the picture: one taken off does not come back,
    // one drawn by hand stays (and is checked against the new text).
    return {
      ...plan,
      slaytlar: plan.slaytlar.map((s, n) => {
        if (n !== i) return s;
        const { cizim, ...metin } = yeni;
        const elde = s.gorselTercihi === "elle" && s.cizim;
        return {
          ...metin,
          sureDk: s.sureDk ?? yeni.sureDk,
          // "No drawing" from the model is no decision: the key is left out.
          ...(elde
            ? { cizim: s.cizim, ...(s.ikinciCizim ? { ikinciCizim: s.ikinciCizim } : {}) }
            : cizim
              ? { cizim }
              : {}),
          ...(s.gorselTercihi ? { gorselTercihi: s.gorselTercihi } : {}),
        };
      }),
    };
  }
  if (id === "hedefler" && yama.hedefler) return { ...plan, hedefler: yama.hedefler };
  if (id === "kavramlar" && yama.kavramlar) return { ...plan, kavramlar: yama.kavramlar };
  if (id === "sorular" && yama.sorular) return { ...plan, sorular: yama.sorular };
  if (id === "yanilgi" && yama.yanilgi) return { ...plan, yanilgi: yama.yanilgi };
  return plan;
}

/**
 * `dakika`: the field holds whole minutes, at most this many. `cizim`: it holds the data of
 * this drawing as text (see `cizim-metin.ts`).
 */
export type Alan = { etiket: string; deger: string; dakika?: number; cizim?: Cizim };

export const SURE_ETIKETI = "Süre (dk)";

// Every text of a block as a flat list of labelled fields, for inline editing.
export function blokAlanlari(plan: Plan, id: BlokId): Alan[] {
  const slayt = slaytAl(plan, id);
  if (slayt) {
    const cizimler = slaytGorseli(slayt, slaytSirasi(id) ?? 0, plan.slaytlar).cizimler.map(
      (c) => c.cizim,
    );
    return [
      { etiket: "Başlık", deger: slayt.baslik },
      ...slayt.maddeler.map((m, i) => ({ etiket: `${i + 1}. madde`, deger: m })),
      { etiket: "Görsel önerisi", deger: slayt.gorsel },
      // A slide saved before teacher notes existed has no such field to edit.
      ...(slayt.ogretmenNotu !== undefined
        ? [{ etiket: "Öğretmen notu", deger: slayt.ogretmenNotu }]
        : []),
      ...(slayt.sureDk !== undefined
        ? [{ etiket: SURE_ETIKETI, deger: String(slayt.sureDk), dakika: EN_COK_SLAYT_SURESI }]
        : []),
      ...cizimler.map((cizim, k) => ({
        etiket: `${cizimler.length > 1 ? `${k + 1}. ` : ""}${cizimAlanEtiketi(cizim)}`,
        deger: cizimMetni(cizim),
        cizim,
      })),
    ];
  }
  if (id === "hedefler") {
    return plan.hedefler.map((h, i) => ({ etiket: `${i + 1}. hedef`, deger: h }));
  }
  if (id === "kavramlar") {
    return plan.kavramlar.flatMap((k, i) => [
      { etiket: `${i + 1}. kavram`, deger: k.terim },
      { etiket: `${i + 1}. kavramın tanımı`, deger: k.tanim },
    ]);
  }
  if (id === "sorular") {
    return plan.sorular.flatMap((s, i) => [
      { etiket: `${i + 1}. soru`, deger: s.soru },
      { etiket: `${i + 1}. soru neyi düşündürür`, deger: s.dusundurur },
    ]);
  }
  return [
    { etiket: "Yanlış", deger: plan.yanilgi.yanilgi },
    { etiket: "Nasıl ele alınır", deger: plan.yanilgi.cozum },
  ];
}

export function alanlariUygula(plan: Plan, id: BlokId, degerler: string[]): Plan {
  const d = (i: number) => (degerler[i] ?? "").trim();
  const i = slaytSirasi(id);
  if (i !== null) {
    const eski = plan.slaytlar[i];
    if (!eski) return plan;
    const n = eski.maddeler.length;
    const notVar = eski.ogretmenNotu !== undefined;
    // An unreadable number keeps the minutes the slide had (the form checks it before saving).
    const sureDk =
      eski.sureDk !== undefined
        ? (dakikaOku(degerler[n + 2 + (notVar ? 1 : 0)] ?? "", EN_COK_SLAYT_SURESI) ?? eski.sureDk)
        : undefined;
    const metin: Slayt = {
      baslik: d(0),
      maddeler: eski.maddeler.map((_, k) => d(k + 1)),
      gorsel: d(n + 1),
      ...(notVar ? { ogretmenNotu: d(n + 2) } : {}),
      ...(sureDk !== undefined ? { sureDk } : {}),
    };
    // Unreadable drawing data keeps the drawing the slide had (the form checks it as well).
    const cizimler = slaytGorseli(eski, i, plan.slaytlar).cizimler.map((c) => c.cizim);
    const cizimYeri = n + 2 + (notVar ? 1 : 0) + (sureDk !== undefined ? 1 : 0);
    const yazilan = cizimler.map((c, k) => cizimOku(degerler[cizimYeri + k] ?? "", c) ?? c);
    const elle = yazilan.some((c, k) => cizimMetni(c) !== cizimMetni(cizimler[k] ?? c));
    const yeni: Slayt = elle
      ? {
          ...metin,
          gorselTercihi: "elle",
          cizim: yazilan[0] ?? null,
          ...(yazilan[1] ? { ikinciCizim: yazilan[1] } : {}),
        }
      : metniDegisen(eski, metin, i);
    return { ...plan, slaytlar: plan.slaytlar.map((s, k) => (k === i ? yeni : s)) };
  }
  if (id === "hedefler") return { ...plan, hedefler: plan.hedefler.map((_, k) => d(k)) };
  if (id === "kavramlar") {
    return {
      ...plan,
      kavramlar: plan.kavramlar.map((_, k) => ({ terim: d(k * 2), tanim: d(k * 2 + 1) })),
    };
  }
  if (id === "sorular") {
    return {
      ...plan,
      sorular: plan.sorular.map((_, k) => ({ soru: d(k * 2), dusundurur: d(k * 2 + 1) })),
    };
  }
  return { ...plan, yanilgi: { yanilgi: d(0), cozum: d(1) } };
}

/**
 * The slide after its text was edited and its drawing was not. A drawing of the teacher's own
 * stays as it is. An automatic one follows the text: the plan's data that no longer agrees with
 * it gives way to what the new text says.
 */
function metniDegisen(eski: Slayt, metin: Slayt, sira: number): Slayt {
  const yeni: Slayt = {
    ...metin,
    ...(eski.cizim !== undefined ? { cizim: eski.cizim } : {}),
    ...(eski.gorselTercihi ? { gorselTercihi: eski.gorselTercihi } : {}),
    ...(eski.ikinciCizim ? { ikinciCizim: eski.ikinciCizim } : {}),
  };
  if (!eski.cizim || eski.gorselTercihi) return yeni;
  const { cizim: _eskiCizim, ...cizimsiz } = yeni;
  const g = slaytGorseli(yeni, sira);
  const kopuk = g.celiski !== null && slaytGorseli(eski, sira).celiski === null;
  return kopuk && slaytGorseli(cizimsiz, sira).cizimler.length > 0 ? cizimsiz : yeni;
}

/** Takes the picture off a slide, or brings the automatic one back; the slide is a draft again. */
export function gorseliAyarla(
  plan: Plan,
  onay: OnayDurumu,
  id: BlokId,
  tercih: "kapali" | "otomatik",
): { plan: Plan; onay: OnayDurumu } {
  const i = slaytSirasi(id);
  if (i === null) return { plan, onay };
  const uygula = (s: Slayt): Slayt => {
    if (tercih === "kapali") return { ...s, gorselTercihi: "kapali" };
    const { gorselTercihi, ikinciCizim: _ikinci, cizim, ...kalan } = s;
    // The edited data goes with the choice; the plan's own data may stay.
    return cizim && gorselTercihi !== "elle" ? { ...kalan, cizim } : kalan;
  };
  return {
    plan: { ...plan, slaytlar: plan.slaytlar.map((s, k) => (k === i ? uygula(s) : s)) },
    onay: { ...onay, [id]: false },
  };
}

/** What the teacher can do about a slide's picture. */
export function gorselSecenekleri(
  s: Slayt,
  sira: number,
  ders?: readonly Slayt[],
): { kaldirilabilir: boolean; otomatigeDonebilir: boolean } {
  const g = slaytGorseli(s, sira, ders);
  const duzen = slaytDuzeni(s, sira, ders);
  const gorunen = g.cizimler.length > 0 || duzen.bolgeler.some((b) => b.t === "motif");
  const elle = g.kaynak === "elle" || g.kaynak === "kapali" || g.kaynak === "belirsiz";
  const oto = otomatikGorsel(s, sira, ders);
  return {
    kaldirilabilir: gorunen,
    otomatigeDonebilir: elle && (oto.cizimler.length > 0 || oto.motifler.length > 0),
  };
}

/** A slide's drawings in words for the teacher, with the answers of a practice slide. */
export function cizimNotlari(slayt: Slayt, sira: number, ders?: readonly Slayt[]): string[] {
  const d = slaytDuzeni(slayt, sira, ders);
  const cevap = cevapNotu(slayt, sira, ders);
  return [
    ...d.cizimler.map((c) => `Çizim: ${cizimAciklamasi(c, varsayilanDurum(d))}`),
    ...(cevap ? [`Cevap anahtarı (hesaplandı): ${cevap}`] : []),
    // A row left out of the table because it answers the question.
    ...slaytGorseli(slayt, sira, ders)
      .eksikler.filter((e) => e.includes("sorunun cevabını verdiği"))
      .map((e) => `Cevap: ${e}`),
    ...(d.cevaplar.length > 0 ? [`Cevap (slaytta gizli): ${d.cevaplar.join(" ")}`] : []),
  ];
}

/** The order the class is asked to find. */
function dogruSira(c: Cizim): string | null {
  if (c.tur === "akis") return `doğru sıra: ${c.adimlar.map((a) => a.ad).join(" → ")}`;
  if (c.tur === "zaman")
    return `doğru sıra: ${c.olaylar.map((o) => `${o.zaman} ${o.olay}`).join(" → ")}`;
  return null;
}

const ADET_SORUSU =
  /(?<!\p{L})(?:kaç|say(?:ın|alım|ınız|ısı|ıları)?(?!\p{L})|topla(?:m\p{L}*|yın|yalım|rsak|rsan)?(?!\p{L})|fazla|eksik|kalan|kalır|eşit|paylaş|çıkar|çok|az(?!\p{L})|how many|count)/u;
/** How many things there are answers a question only where the slide asks how many. */
const adetCevapDegil = (c: Cizim, s: Slayt) =>
  c.tur === "nesneler" &&
  !c.gruplar.some((g) => g.boylar?.length || g.farkliBoy) &&
  !ADET_SORUSU.test([s.baslik, ...s.maddeler].join("\n").toLocaleLowerCase("tr"));

/** The calculated answers of a practice slide; with two sets, each under its own name. */
export function cevapNotu(slayt: Slayt, sira: number, ders?: readonly Slayt[]): string | null {
  const d = slaytDuzeni(slayt, sira, ders);
  if (!d.cevapsiz) return null;
  const { siralat, adSor } = slaytGorseli(slayt, sira, ders).secenek;
  const cevaplar = d.cizimler.flatMap((c) => {
    if (adetCevapDegil(c, slayt)) return [];
    const a = cevapAnahtari(c, siralat, adSor) ?? (siralat ? dogruSira(c) : null);
    return a ? [d.cizimler.length > 1 && c.baslik ? `${c.baslik}: ${a}` : a] : [];
  });
  return cevaplar.length > 0 ? cevaplar.join("\n") : null;
}

export type PlanBasligi = { sinif: number; konu: string; ders?: string | undefined; sure: number };

// Plain text for "Kopyala". Blocks the teacher has not approved are marked "(taslak)".
// `resmi` is the line under the title: the official basis (MEB outcomes) from the programme
// data, or the note that a typed topic is not tied to the programme.
export function planMetni(
  plan: Plan,
  onay: OnayDurumu,
  girdi: PlanBasligi,
  resmi?: string | null,
  ekler: Ek[] = [],
): string {
  const isaret = (id: BlokId) => (onay[id] ? "" : " (taslak)");
  const satirlar: string[] = [];
  satirlar.push(
    `Ders planı: ${dersSatiri(girdi)} (${sureEtiketi(sureOzeti(plan, ekler, girdi.sure))})`,
    ...(resmi ? [resmi] : []),
    "",
    `Hedefler${isaret("hedefler")}`,
    ...plan.hedefler.map((h, i) => `${i + 1}. ${h}`),
    "",
    `Anahtar kavramlar${isaret("kavramlar")}`,
    ...plan.kavramlar.map((k) => `- ${k.terim}: ${k.tanim}`),
    "",
    "5 slayt",
  );
  plan.slaytlar.forEach((s, i) => {
    const id = BLOK_IDLERI[i + 2];
    satirlar.push(
      "",
      `${i + 1}. slayt: ${s.baslik}${id ? isaret(id) : ""}`,
      ...s.maddeler.map((m) => `- ${m}`),
      ...cizimNotlari(s, i, plan.slaytlar),
      `Görsel önerisi: ${s.gorsel}`,
      ...(s.sureDk ? [`Süre: ${s.sureDk} dk`] : []),
      ...(s.ogretmenNotu ? [`Öğretmen notu: ${s.ogretmenNotu}`] : []),
    );
  });
  satirlar.push(
    "",
    `Tartışma soruları${isaret("sorular")}`,
    ...plan.sorular.flatMap((s, i) => [
      `${i + 1}. ${s.soru}`,
      `   Neyi düşündürür: ${s.dusundurur}`,
    ]),
    "",
    `Sık yapılan yanlış${isaret("yanilgi")}`,
    plan.yanilgi.yanilgi,
    `Nasıl ele alınır: ${plan.yanilgi.cozum}`,
    ...ekler.flatMap((e, i) => [
      "",
      `${ekBasligi(i, ekler.length)}${e.onayli ? "" : " (taslak)"}`,
      `Kavram yanılgısı: ${e.yanilgi}`,
      `Etkinlik (${ekSuresi(e)} dk): ${e.etkinlik}`,
    ]),
    "",
    `Kontrol notu: ${plan.kontrolNotu}`,
  );
  return satirlar.join("\n");
}
