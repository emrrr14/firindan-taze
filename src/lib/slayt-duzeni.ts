import type { Cizim } from "./cizim-schema";
import type { Slayt } from "./plan-schema";
import { listeOlcusu, listeSigar, sigdir } from "./metin-olcu";

// How a slide is composed, decided once for the page preview, the presentation and the
// PowerPoint file. Lengths are in thousandths of the slide's width (a slide is 1000 x 562,5).

export const SLAYT_EN = 1000;
export const SLAYT_BOY = 562.5;

export type SlaytTuru = "giris" | "kavram" | "ornek" | "uygulama" | "cikis";
const TURLER: readonly SlaytTuru[] = ["giris", "kavram", "ornek", "uygulama", "cikis"];

export type SlaytDuzeni = {
  tur: SlaytTuru;
  baslik: string;
  maddeler: string[];
  /** The exit question, shown on its own panel. */
  cikisSorusu: string | null;
  cizim: Cizim | null;
  /** A practice slide: its drawing hides the answers. */
  cevapsiz: boolean;
  baslikPunto: number;
  maddePunto: number;
  cikisPunto: number;
};

/** Drawings belong to the three middle slides; the first and the last are built on a question. */
export const cizimYeri = (sira: number): boolean => sira >= 1 && sira <= 3;

export function slaytCizimi(s: Pick<Slayt, "cizim">, sira: number): Cizim | null {
  return cizimYeri(sira) ? (s.cizim ?? null) : null;
}

export const soruMu = (m: string) => /\?["”’)\s]*$/u.test(m);

/** Boxes of the parts, shared with the PowerPoint export. */
export const KUTULAR = {
  kenar: 56,
  baslik: { y: 34, h: 100 },
  govde: { y: 156, h: 350 },
  /** With a drawing: the text column and the drawing's place. */
  metinEni: 322,
  cizim: { x: 404, y: 134, w: 544, h: 392 },
  /** The opening slide: one large question. */
  giris: { baslikY: 120, baslikH: 190, maddeY: 336, maddeH: 170 },
  /** The last slide: the summary, then the exit question on a panel. */
  cikis: { govdeH: 176, panelY: 352, panelH: 156 },
} as const;

const ADIM_GENIS = [40, 38, 36, 34, 32, 30, 28, 26, 24, 22, 20, 18, 16, 14, 12] as const;
const EN_AZ_YAN_PUNTO = 15;
const ADIM_DAR = [30, 28, 26, 24, 22, 20, 18, 16, EN_AZ_YAN_PUNTO] as const;

export function slaytDuzeni(s: Slayt, sira: number): SlaytDuzeni {
  const tur = TURLER[sira] ?? "kavram";
  const ham = slaytCizimi(s, sira);
  // The same title twice on one slide says nothing new.
  const ayni = (a: string, b: string) =>
    a.trim().toLocaleLowerCase("tr") === b.trim().toLocaleLowerCase("tr");
  // Text too long to read beside a drawing takes the whole slide.
  const dar = { en: KUTULAR.metinEni - 40, boy: KUTULAR.govde.h };
  const yanSigar = listeSigar(s.maddeler, dar, EN_AZ_YAN_PUNTO);
  const cizim =
    ham && yanSigar ? (ayni(ham.baslik, s.baslik) ? { ...ham, baslik: "" } : ham) : null;
  const cizimVar = cizim !== null;
  const son = s.maddeler[s.maddeler.length - 1];
  const cikisSorusu = tur === "cikis" && son !== undefined && soruMu(son) ? son : null;
  const maddeler = cikisSorusu === null ? s.maddeler : s.maddeler.slice(0, -1);

  const tamEn = SLAYT_EN - 2 * KUTULAR.kenar;
  const giris = tur === "giris";
  const baslikPunto = giris
    ? sigdir(s.baslik, { en: tamEn * 0.94, boy: KUTULAR.giris.baslikH }, 76, 24, 1.12).punto
    : sigdir(s.baslik, { en: tamEn, boy: KUTULAR.baslik.h }, 48, 20, 1.12).punto;
  // The marker and its gap take 1,3 em of the line.
  const en = (cizimVar ? KUTULAR.metinEni : tamEn) - 40;
  const boy = giris
    ? KUTULAR.giris.maddeH
    : cikisSorusu !== null
      ? KUTULAR.cikis.govdeH
      : KUTULAR.govde.h;
  return {
    tur,
    baslik: s.baslik,
    maddeler,
    cikisSorusu,
    cizim,
    cevapsiz: tur === "uygulama",
    baslikPunto,
    maddePunto: listeOlcusu(
      maddeler,
      { en, boy },
      cizimVar ? ADIM_DAR : giris ? ADIM_GENIS.slice(4) : ADIM_GENIS,
    ),
    cikisPunto:
      cikisSorusu === null
        ? 0
        : sigdir(cikisSorusu, { en: tamEn - 70, boy: KUTULAR.cikis.panelH - 62 }, 38, 14, 1.25)
            .punto,
  };
}
