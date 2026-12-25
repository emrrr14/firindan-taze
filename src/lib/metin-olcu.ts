// How much room a text takes, estimated from the letter widths of Lexend (weight 500, in em).
// Used to choose a size that fits before drawing: the same answer in the browser, in tests and
// in the PowerPoint file (whose font is narrower, so a text that fits here fits there).

const GENISLIK: Record<string, number> = {};
for (const [en, harfler] of [
  [0.25, "ıl.,;:!’'·"],
  [0.3, "ij "],
  [0.35, "()"],
  [0.4, "frt-"],
  [0.45, '“”"'],
  [0.5, "szI1?×şİ"],
  [0.55, "cç23679–/−"],
  [0.6, "ehknoöuüvyxEFLT58+=÷≈"],
  [0.65, "abdgpqJPSYZ04ğŞ"],
  [0.7, "ABCÇRVX"],
  [0.75, "DGHKUÜĞ"],
  [0.8, "wNOÖQ"],
  [0.85, "M"],
  [0.9, "%"],
  [0.95, "m"],
  [1, "W"],
] as const) {
  for (const h of harfler) GENISLIK[h] = en;
}

/** Width in em. */
export function metinEni(metin: string): number {
  let en = 0;
  for (const h of metin) en += GENISLIK[h] ?? 0.65;
  return en;
}

/** Breaks a text into lines no wider than `en` (in the same unit as `punto`). */
export function satirlaraBol(metin: string, punto: number, en: number): string[] {
  const satirlar: string[] = [];
  let satir = "";
  for (const kelime of metin.trim().split(/\s+/)) {
    const aday = satir ? `${satir} ${kelime}` : kelime;
    if (metinEni(aday) * punto <= en) {
      satir = aday;
      continue;
    }
    if (satir) satirlar.push(satir);
    // A single word wider than the box is cut into pieces rather than running out of it.
    let kalan = kelime;
    while (metinEni(kalan) * punto > en && kalan.length > 1) {
      let k = kalan.length - 1;
      while (k > 1 && metinEni(`${kalan.slice(0, k)}-`) * punto > en) k--;
      satirlar.push(`${kalan.slice(0, k)}-`);
      kalan = kalan.slice(k);
    }
    satir = kalan;
  }
  if (satir) satirlar.push(satir);
  return satirlar;
}

/** The largest size (from `enBuyuk` down to `enKucuk`) at which the text fits the box. */
export function sigdir(
  metin: string,
  kutu: { en: number; boy: number },
  enBuyuk: number,
  enKucuk: number,
  satirBoyu = 1.25,
): { punto: number; satirlar: string[] } {
  for (let punto = enBuyuk; punto > enKucuk; punto--) {
    const satirlar = satirlaraBol(metin, punto, kutu.en);
    const bolundu = satirlar.some((s) => s.endsWith("-") && !metin.includes(s));
    if (!bolundu && satirlar.length * punto * satirBoyu <= kutu.boy) return { punto, satirlar };
  }
  return { punto: enKucuk, satirlar: satirlaraBol(metin, enKucuk, kutu.en) };
}

/** Whether a list of paragraphs fits its box at this size. */
export function listeSigar(
  maddeler: string[],
  kutu: { en: number; boy: number },
  punto: number,
  ara = 0.5,
  satirBoyu = 1.3,
): boolean {
  const satir = maddeler.reduce((t, m) => t + satirlaraBol(m, punto, kutu.en).length, 0);
  return satir * punto * satirBoyu + Math.max(0, maddeler.length - 1) * punto * ara <= kutu.boy;
}

/** One size for a list of paragraphs that share a box, with `ara` between them (in em). */
export function listeOlcusu(
  maddeler: string[],
  kutu: { en: number; boy: number },
  adimlar: readonly number[],
  ara = 0.5,
  satirBoyu = 1.3,
): number {
  for (const punto of adimlar) {
    if (listeSigar(maddeler, kutu, punto, ara, satirBoyu)) return punto;
  }
  return adimlar[adimlar.length - 1] ?? 16;
}
