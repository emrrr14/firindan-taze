/**
 * What of a drawing is open. A worked example starts from its data and is solved step by step
 * in the presentation; a practice slide keeps its answers closed until the teacher asks.
 */
export type CizimDurumu = {
  /** A practice slide: closed parts are the students' work. */
  uygulama: boolean;
  /** The task is to find the order, so the given order must not be the answer. */
  siralat: boolean;
  /** Fractions the students shade or compare themselves. */
  boyat: boolean;
  /** The slide's question is what the drawing itself would tell: the fraction, the net force. */
  adSor?: boolean;
  /** The opening slide: names of what is seen are given, results are not. */
  giris?: boolean;
  /** Round wholes (pizza, cake) instead of bars. */
  daire: boolean;
  sirali: boolean;
  ortanca: boolean;
  ortalama: boolean;
  /** The conclusion of the other kinds: the comparison, the difference, the right order. */
  sonuc: boolean;
  /** How many steps, events or rows are shown. */
  gorunen: number;
};

const ACIK = { sirali: true, ortanca: true, ortalama: true, sonuc: true, gorunen: 99 };
const KAPALI = { sirali: false, ortanca: false, ortalama: false, sonuc: false, gorunen: 99 };
const YALIN = { uygulama: false, siralat: false, boyat: false, daire: false };

/** The finished worked example: the preview in the plan and the PowerPoint file. */
export const COZULMUS: CizimDurumu = { ...YALIN, ...ACIK };
/** The worked example as the presentation opens it. */
export const VERILEN: CizimDurumu = { ...YALIN, ...KAPALI };
/** The opening slide, which only asks. */
export const GIRIS: CizimDurumu = { ...VERILEN, giris: true };
/** A practice slide before the answers. */
export const SORULAN: CizimDurumu = { ...YALIN, ...KAPALI, uygulama: true };
/** A practice slide after "Cevabı göster". */
export const YANITLANMIS: CizimDurumu = { ...YALIN, ...ACIK, uygulama: true };
