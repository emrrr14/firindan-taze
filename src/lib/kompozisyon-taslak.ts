import { z } from "zod";

import {
  OLCUT_TURLERI,
  dersinOlcutTuru,
  konununOlcutTuru,
  setinOlcutleri,
  type Olcut,
  type OlcutTuru,
} from "./olcutler";

// The essay form before it is sent: the student's text and the assignment prompt, kept as
// one draft in sessionStorage (it can hold student writing, so it never outlives the tab).

export const TASLAK_ANAHTARI = "firindan-taze:kompozisyon-taslak";
export const METIN_SINIRI = 6000;
export const YONERGE_SINIRI = 200;

/**
 * Who wrote the assignment prompt. `otomatik`: filled from the lesson, and follows it;
 * `ogretmen`: typed by the teacher, never replaced without asking; `ornek`: came with a
 * sample essay.
 */
export type YonergeKaynagi = "otomatik" | "ogretmen" | "ornek";

export type KompozisyonTaslagi = {
  metin: string;
  yonerge: string;
  kaynak: YonergeKaynagi;
  /** True while the text is a loaded sample the teacher has not touched. */
  ornekMetin: boolean;
  /** The lesson the draft was last matched with (its `dersAnahtari`). */
  anahtar: string | null;
  /** The criteria set the teacher picked; null while it follows the lesson's course. */
  olcutTuru: OlcutTuru | null;
  /** The four criteria as the teacher rewrote them; null while they are the set's own. */
  olcutler: Olcut[] | null;
};

export const BOS_TASLAK: KompozisyonTaslagi = {
  metin: "",
  yonerge: "",
  kaynak: "otomatik",
  ornekMetin: false,
  anahtar: null,
  olcutTuru: null,
  olcutler: null,
};

const TaslakSema = z.object({
  surum: z.literal(2),
  metin: z.string(),
  yonerge: z.string(),
  kaynak: z.enum(["otomatik", "ogretmen", "ornek"]),
  ornekMetin: z.boolean(),
  anahtar: z.string().nullable(),
  olcutTuru: z.enum(OLCUT_TURLERI).nullable().optional(),
  olcutler: z
    .array(z.object({ ad: z.string().max(200), aciklama: z.string().max(600) }))
    .length(4)
    .nullable()
    .optional(),
});

/** "Konu: Kuvvet ve Enerjiyi Keşfedelim": the prompt a lesson starts with. */
export function varsayilanYonerge(konu: string | undefined): string {
  return konu ? `Konu: ${konu}`.slice(0, YONERGE_SINIRI) : "";
}

/** Reads a saved draft. Before the prompt was saved the draft was the bare essay text. */
export function taslakCoz(ham: string | null): KompozisyonTaslagi | null {
  if (!ham) return null;
  try {
    const r = TaslakSema.safeParse(JSON.parse(ham));
    if (r.success) {
      return {
        metin: r.data.metin.slice(0, METIN_SINIRI),
        yonerge: r.data.yonerge.slice(0, YONERGE_SINIRI),
        kaynak: r.data.kaynak,
        ornekMetin: r.data.ornekMetin,
        anahtar: r.data.anahtar,
        olcutTuru: r.data.olcutTuru ?? null,
        olcutler: r.data.olcutler ?? null,
      };
    }
  } catch {
    // Not JSON: the older format, handled below.
  }
  if (ham.trimStart().startsWith("{")) return null;
  return { ...BOS_TASLAK, metin: ham.slice(0, METIN_SINIRI) };
}

/** What to save, or null when there is nothing of the teacher's to keep. */
export function taslakMetni(t: KompozisyonTaslagi): string | null {
  if (!t.metin && t.kaynak === "otomatik" && t.olcutTuru === null && t.olcutler === null) {
    return null;
  }
  return JSON.stringify({ surum: 2, ...t });
}

/** True when loading a sample would replace something the teacher wrote or pasted. */
export function ogretmeninMetniVar(t: KompozisyonTaslagi): boolean {
  const metin = t.metin.trim() !== "" && !t.ornekMetin;
  const yonerge = t.kaynak === "ogretmen" && t.yonerge.trim() !== "";
  return metin || yonerge;
}

/**
 * Matches the draft with the lesson in the strip. Only what the app wrote itself follows the
 * lesson: an automatic prompt is rewritten, and an untouched sample of another lesson is
 * dropped. A prompt or a text from the teacher always stays as it is.
 */
export function dersleEsitle(
  t: KompozisyonTaslagi,
  anahtar: string | null,
  varsayilan: string,
): KompozisyonTaslagi {
  let yeni = t;
  const dersDegisti = t.anahtar !== null && anahtar !== null && t.anahtar !== anahtar;
  if (dersDegisti && t.ornekMetin) {
    yeni = { ...yeni, metin: "", ornekMetin: false };
    if (yeni.kaynak === "ornek") yeni = { ...yeni, kaynak: "otomatik" };
  }
  if (yeni.kaynak === "otomatik" && yeni.yonerge !== varsayilan) {
    yeni = { ...yeni, yonerge: varsayilan };
  }
  if (yeni.anahtar !== anahtar) yeni = { ...yeni, anahtar };
  return yeni;
}

export function metinYaz(t: KompozisyonTaslagi, metin: string): KompozisyonTaslagi {
  if (metin === t.metin) return t;
  return { ...t, metin: metin.slice(0, METIN_SINIRI), ornekMetin: false };
}

/** Typing in the prompt field makes the prompt the teacher's. */
export function yonergeYaz(t: KompozisyonTaslagi, yonerge: string): KompozisyonTaslagi {
  if (yonerge === t.yonerge) return t;
  return { ...t, yonerge: yonerge.slice(0, YONERGE_SINIRI), kaynak: "ogretmen" };
}

/** Loads a sample into both fields together. The caller keeps the old draft for "Geri al". */
export function ornekYukle(
  t: KompozisyonTaslagi,
  ornek: { metin: string; yonerge: string },
): KompozisyonTaslagi {
  return {
    ...t,
    metin: ornek.metin.slice(0, METIN_SINIRI),
    yonerge: ornek.yonerge.slice(0, YONERGE_SINIRI),
    kaynak: "ornek",
    ornekMetin: true,
  };
}

/**
 * After an evaluation or "Yeni değerlendirme": an empty form for the same lesson. The criteria
 * stay, because a teacher usually marks a pile of answers against the same four.
 */
export function taslakSifirla(t: KompozisyonTaslagi, varsayilan: string): KompozisyonTaslagi {
  return {
    ...BOS_TASLAK,
    yonerge: varsayilan,
    anahtar: t.anahtar,
    olcutTuru: t.olcutTuru,
    olcutler: t.olcutler,
  };
}

/**
 * The criteria the evaluation will use: the teacher's choice, or the lesson's own set. A
 * typed topic (`konu`) has no course: its set is suggested from its words, and `onerilen`
 * says so until the teacher picks one.
 */
export function etkinOlcutler(
  t: Pick<KompozisyonTaslagi, "olcutTuru" | "olcutler">,
  dersKodu: string | undefined,
  konu?: string,
): { tur: OlcutTuru; olcutler: Olcut[]; ozel: boolean; onerilen: boolean } {
  const konudan = dersKodu === undefined ? konununOlcutTuru(konu) : "genel";
  const tur = t.olcutTuru ?? (dersKodu === undefined ? konudan : dersinOlcutTuru(dersKodu));
  return {
    tur,
    olcutler: t.olcutler ?? setinOlcutleri(tur),
    ozel: t.olcutler !== null,
    onerilen: t.olcutTuru === null && t.olcutler === null && konudan !== "genel",
  };
}

/** Picking another set starts from that set's own four criteria. */
export function olcutTuruSec(t: KompozisyonTaslagi, tur: OlcutTuru): KompozisyonTaslagi {
  return { ...t, olcutTuru: tur, olcutler: null };
}

export function olcutleriYaz(t: KompozisyonTaslagi, olcutler: Olcut[]): KompozisyonTaslagi {
  return { ...t, olcutler: olcutler.map((o) => ({ ad: o.ad, aciklama: o.aciklama })) };
}

/** Back to the criteria of the lesson's own course. */
export function olcutleriSifirla(t: KompozisyonTaslagi): KompozisyonTaslagi {
  return t.olcutTuru === null && t.olcutler === null
    ? t
    : { ...t, olcutTuru: null, olcutler: null };
}

// Sample essays, one per lesson, so that a second click costs nothing. sessionStorage: the
// samples are made up, but they need not outlive the visit either.
export const ORNEK_ANAHTARI = "firindan-taze:ornek-kompozisyonlar";
export const ORNEK_SINIRI = 8;

export type OrnekKompozisyon = { yonerge: string; metin: string };
const OrneklerSema = z.array(
  z.object({ anahtar: z.string(), yonerge: z.string(), metin: z.string().min(1) }),
);
type OrnekKaydi = z.infer<typeof OrneklerSema>[number];

function ornekleriCoz(ham: string | null): OrnekKaydi[] {
  if (!ham) return [];
  try {
    const r = OrneklerSema.safeParse(JSON.parse(ham));
    return r.success ? r.data : [];
  } catch {
    return [];
  }
}

export function ornekBul(ham: string | null, anahtar: string): OrnekKompozisyon | null {
  const k = ornekleriCoz(ham).find((o) => o.anahtar === anahtar);
  return k ? { yonerge: k.yonerge, metin: k.metin } : null;
}

/** The saved list with this lesson's sample added; the oldest drop out past the limit. */
export function ornekEkle(ham: string | null, anahtar: string, ornek: OrnekKompozisyon): string {
  const digerleri = ornekleriCoz(ham).filter((o) => o.anahtar !== anahtar);
  return JSON.stringify([...digerleri, { anahtar, ...ornek }].slice(-ORNEK_SINIRI));
}
