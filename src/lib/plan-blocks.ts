import { dersSatiri } from "./ders";
import { BLOK_IDLERI, type BlokId, type Plan, type Slayt, type Yama } from "./plan-schema";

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

export function onayliSayisi(onay: OnayDurumu): number {
  return BLOK_IDLERI.filter((id) => onay[id]).length;
}

// "9 bölümden 3'ü onaylandı": the suffix follows Turkish vowel harmony.
const EKLER = ["ı", "i", "si", "ü", "ü", "i", "sı", "si", "i", "u"];
export function ilerlemeMetni(onay: OnayDurumu): string {
  const n = onayliSayisi(onay);
  return `${BLOK_IDLERI.length} bölümden ${n}'${EKLER[n] ?? "i"} onaylandı`;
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
    return { ...plan, slaytlar: plan.slaytlar.map((s, n) => (n === i ? yeni : s)) };
  }
  if (id === "hedefler" && yama.hedefler) return { ...plan, hedefler: yama.hedefler };
  if (id === "kavramlar" && yama.kavramlar) return { ...plan, kavramlar: yama.kavramlar };
  if (id === "sorular" && yama.sorular) return { ...plan, sorular: yama.sorular };
  if (id === "yanilgi" && yama.yanilgi) return { ...plan, yanilgi: yama.yanilgi };
  return plan;
}

export type Alan = { etiket: string; deger: string };

// Every text of a block as a flat list of labelled fields, for inline editing.
export function blokAlanlari(plan: Plan, id: BlokId): Alan[] {
  const slayt = slaytAl(plan, id);
  if (slayt) {
    return [
      { etiket: "Başlık", deger: slayt.baslik },
      ...slayt.maddeler.map((m, i) => ({ etiket: `${i + 1}. madde`, deger: m })),
      { etiket: "Görsel önerisi", deger: slayt.gorsel },
      // A slide saved before teacher notes existed has no such field to edit.
      ...(slayt.ogretmenNotu !== undefined
        ? [{ etiket: "Öğretmen notu", deger: slayt.ogretmenNotu }]
        : []),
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
    const yeni: Slayt = {
      baslik: d(0),
      maddeler: eski.maddeler.map((_, k) => d(k + 1)),
      gorsel: d(n + 1),
      ...(eski.ogretmenNotu !== undefined ? { ogretmenNotu: d(n + 2) } : {}),
    };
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

export type PlanBasligi = { sinif: number; konu: string; ders?: string | undefined; sure: number };

// Plain text for "Kopyala". Blocks the teacher has not approved are marked "(taslak)".
// `resmi` is the line under the title: the official basis (MEB outcomes) from the programme
// data, or the note that a typed topic is not tied to the programme.
export function planMetni(
  plan: Plan,
  onay: OnayDurumu,
  girdi: PlanBasligi,
  resmi?: string | null,
): string {
  const isaret = (id: BlokId) => (onay[id] ? "" : " (taslak)");
  const satirlar: string[] = [];
  satirlar.push(
    `Ders planı: ${dersSatiri(girdi)} (${girdi.sure} dk)`,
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
      `Görsel önerisi: ${s.gorsel}`,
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
    "",
    `Kontrol notu: ${plan.kontrolNotu}`,
  );
  return satirlar.join("\n");
}
