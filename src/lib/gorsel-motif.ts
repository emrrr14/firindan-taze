import { RENK, yay, type Sekil } from "./sekiller";

// Small original drawings of everyday things, for the opening scene and for suggestions that
// name a thing instead of data ("a book and a clock"). Each is drawn on a 100 x 100 field with
// plain shapes, so the PowerPoint file gets the same picture as editable shapes. A motif never
// carries a value: the numbers of a lesson belong to the data drawings.

const C = {
  altin: RENK.bal,
  krem: "#FFF7E6",
  turuncu: RENK.cini,
  lacivert: "#24344D",
  mavi: "#7FA6C9",
  acikMavi: "#CFE0EE",
  yesil: "#6E9B6B",
  koyuYesil: "#4C7750",
  toprak: "#B98A5A",
  gri: "#A9B4C2",
} as const;

const kutu = (x: number, y: number, w: number, h: number, dolgu: string, r = 0): Sekil => ({
  t: "kutu",
  x,
  y,
  w,
  h,
  dolgu,
  ...(r ? { r } : {}),
});
const daire = (mx: number, my: number, r: number, dolgu: string, cizgi?: string, k = 3): Sekil => ({
  t: "elips",
  x: mx - r,
  y: my - r,
  w: 2 * r,
  h: 2 * r,
  dolgu,
  ...(cizgi ? { cizgi, kalinlik: k } : {}),
});
const cizgi = (x1: number, y1: number, x2: number, y2: number, renk: string, k = 3): Sekil => ({
  t: "cizgi",
  x1,
  y1,
  x2,
  y2,
  renk,
  kalinlik: k,
});
const alan = (noktalar: [number, number][], dolgu: string, kenar?: string, k = 2): Sekil => ({
  t: "yol",
  kapali: true,
  noktalar,
  dolgu,
  ...(kenar ? { cizgi: kenar, kalinlik: k } : {}),
});
const egri = (noktalar: [number, number][], renk: string, k = 3): Sekil => ({
  t: "yol",
  kapali: false,
  noktalar,
  cizgi: renk,
  kalinlik: k,
});

const bulutYolu = (x: number, y: number, o: number): [number, number][] => [
  ...yay(x + 18 * o, y + 34 * o, 16 * o, 90, 260, 10),
  ...yay(x + 42 * o, y + 22 * o, 21 * o, 190, 340, 12),
  ...yay(x + 68 * o, y + 34 * o, 16 * o, 280, 450, 10),
];
const damlaYolu = (mx: number, my: number, r: number): [number, number][] => [
  [mx, my - 2 * r],
  ...yay(mx, my, r, -30, 210, 16),
];
const dalga = (y: number, renk: string, k = 3) =>
  egri(
    Array.from({ length: 41 }, (_, i): [number, number] => [
      4 + i * 2.3,
      y + 3 * Math.sin((i / 40) * Math.PI * 6),
    ]),
    renk,
    k,
  );

type Motif = {
  /** What the teacher is told is drawn. */
  ad: string;
  sozcuk: RegExp;
  /** It belongs to the sky: drawn above the others. */
  gok?: boolean;
  sekiller: () => Sekil[];
};

const MOTIFLER = {
  kitap: {
    ad: "kitap",
    sozcuk: /kitap|kitab|okuma|hikâye|hikaye|roman|sayfa|defter|sözlük/u,
    sekiller: () => [
      alan(
        [
          [2, 32],
          [50, 40],
          [98, 32],
          [98, 82],
          [50, 90],
          [2, 82],
        ],
        C.turuncu,
      ),
      alan(
        [
          [7, 24],
          [28, 22],
          [50, 32],
          [50, 82],
          [28, 73],
          [7, 75],
        ],
        C.krem,
      ),
      alan(
        [
          [93, 24],
          [72, 22],
          [50, 32],
          [50, 82],
          [72, 73],
          [93, 75],
        ],
        "#FFFFFF",
      ),
      cizgi(50, 32, 50, 82, C.gri, 2),
      ...[36, 46, 56].flatMap((y) => [
        cizgi(14, y, 42, y + 5, C.gri, 2.5),
        cizgi(58, y + 5, 86, y, C.gri, 2.5),
      ]),
    ],
  },
  saat: {
    ad: "saat",
    sozcuk: /saat|süre(?![çk])|dakika|kronometre/u,
    sekiller: () => [
      daire(50, 50, 46, C.krem, C.altin, 7),
      ...[0, 90, 180, 270].map((a) => {
        const r = (a * Math.PI) / 180;
        return cizgi(
          50 + 33 * Math.cos(r),
          50 + 33 * Math.sin(r),
          50 + 38 * Math.cos(r),
          50 + 38 * Math.sin(r),
          C.lacivert,
          3.5,
        );
      }),
      cizgi(50, 50, 50, 24, C.lacivert, 5),
      cizgi(50, 50, 69, 60, C.turuncu, 5),
      daire(50, 50, 4.5, C.lacivert),
    ],
  },
  pizza: {
    ad: "pizza",
    sozcuk: /pizza|turta|pasta|börek|kek\b|dilim/u,
    sekiller: () => [
      daire(50, 50, 48, C.toprak),
      daire(50, 50, 41, C.altin),
      ...[
        [36, 30],
        [64, 34],
        [70, 60],
        [44, 68],
        [27, 54],
      ].map(([x, y]) => daire(x ?? 0, y ?? 0, 6.5, C.turuncu)),
      ...[0, 45, 90, 135].map((a) => {
        const r = (a * Math.PI) / 180;
        const dx = 48 * Math.cos(r);
        const dy = 48 * Math.sin(r);
        return cizgi(50 - dx, 50 - dy, 50 + dx, 50 + dy, C.krem, 3);
      }),
    ],
  },
  gunes: {
    ad: "güneş",
    sozcuk: /güneş/u,
    gok: true,
    sekiller: () => [
      daire(50, 50, 24, C.altin),
      ...Array.from({ length: 8 }, (_, i) => {
        const a = (i * Math.PI) / 4;
        return cizgi(
          50 + 33 * Math.cos(a),
          50 + 33 * Math.sin(a),
          50 + 46 * Math.cos(a),
          50 + 46 * Math.sin(a),
          C.altin,
          5,
        );
      }),
    ],
  },
  yagmur: {
    ad: "yağmur bulutu",
    sozcuk: /yağmur|bulut|yağış/u,
    gok: true,
    sekiller: () => [
      alan(bulutYolu(6, 6, 1.02), C.acikMavi),
      ...[
        [24, 72],
        [48, 82],
        [72, 72],
      ].map(([x, y]) => alan(damlaYolu(x ?? 0, y ?? 0, 6), C.mavi)),
    ],
  },
  deniz: {
    ad: "deniz",
    sozcuk: /deniz|göl|okyanus|ırmak|nehir|akarsu/u,
    sekiller: () => [
      alan(
        [
          ...Array.from({ length: 41 }, (_, i): [number, number] => [
            i * 2.5,
            44 + 5 * Math.sin((i / 40) * Math.PI * 5),
          ]),
          [100, 92],
          [0, 92],
        ],
        C.mavi,
      ),
      dalga(60, C.acikMavi),
      dalga(75, C.acikMavi),
    ],
  },
  damla: {
    ad: "su damlası",
    sozcuk: /damla/u,
    sekiller: () => [
      alan(damlaYolu(50, 62, 31), C.mavi),
      egri(yay(50, 62, 20, 100, 175, 10), C.acikMavi, 5),
    ],
  },
  pencere: {
    ad: "pencere",
    sozcuk: /pencere|buğu/u,
    sekiller: () => [
      kutu(8, 6, 84, 80, C.toprak, 4),
      kutu(15, 13, 33, 31, C.acikMavi),
      kutu(52, 13, 33, 31, C.acikMavi),
      kutu(15, 48, 33, 31, C.acikMavi),
      kutu(52, 48, 33, 31, C.acikMavi),
      ...[
        [24, 32],
        [40, 27],
        [62, 34],
        [76, 28],
        [28, 68],
        [68, 66],
        [79, 71],
      ].map(([x, y]) => alan(damlaYolu(x ?? 0, y ?? 0, 3), C.mavi)),
      kutu(2, 86, 96, 7, C.toprak, 2),
    ],
  },
  harita: {
    ad: "harita",
    sozcuk: /harita/u,
    sekiller: () => [
      alan(
        [
          [4, 22],
          [34, 12],
          [34, 78],
          [4, 88],
        ],
        C.krem,
      ),
      alan(
        [
          [34, 12],
          [66, 22],
          [66, 88],
          [34, 78],
        ],
        "#F3E3C0",
      ),
      alan(
        [
          [66, 22],
          [96, 12],
          [96, 78],
          [66, 88],
        ],
        C.krem,
      ),
      ...[
        [14, 70],
        [25, 58],
        [38, 56],
        [50, 62],
        [61, 52],
      ].map(([x, y]) => daire(x ?? 0, y ?? 0, 2.4, C.turuncu)),
      alan([[78, 56], ...yay(78, 36, 10, 150, 390, 16)], C.turuncu),
      daire(78, 36, 4, C.krem),
    ],
  },
  pusula: {
    ad: "pusula",
    sozcuk: /pusula|yön bul/u,
    sekiller: () => [
      daire(50, 50, 46, C.krem, C.altin, 7),
      alan(
        [
          [50, 14],
          [59, 50],
          [41, 50],
        ],
        C.turuncu,
      ),
      alan(
        [
          [50, 86],
          [59, 50],
          [41, 50],
        ],
        C.lacivert,
      ),
      daire(50, 50, 4.5, C.altin),
    ],
  },
  konusma: {
    ad: "konuşma balonları",
    sozcuk: /konuş|diyalog|balon|cümle|tartış|söz(?:cük|\b)/u,
    sekiller: () => [
      alan(
        [
          [22, 58],
          [38, 58],
          [20, 76],
        ],
        C.krem,
      ),
      kutu(4, 12, 66, 48, C.krem, 12),
      ...[26, 37, 48].map((y, i) => cizgi(15, y, i === 2 ? 42 : 58, y, C.gri, 4)),
      alan(
        [
          [68, 80],
          [84, 80],
          [86, 95],
        ],
        C.altin,
      ),
      kutu(44, 52, 52, 32, C.altin, 11),
      ...[58, 70, 82].map((x) => daire(x, 68, 3.6, C.lacivert)),
    ],
  },
  kalem: {
    ad: "kalem",
    sozcuk: /kalem|yazı yaz/u,
    sekiller: () => [
      alan(
        [
          [68, 8],
          [88, 28],
          [36, 80],
          [16, 60],
        ],
        C.altin,
      ),
      alan(
        [
          [16, 60],
          [36, 80],
          [6, 90],
        ],
        C.krem,
      ),
      alan(
        [
          [11, 75],
          [21, 85],
          [6, 90],
        ],
        C.lacivert,
      ),
      alan(
        [
          [68, 8],
          [76, 2],
          [94, 20],
          [88, 28],
        ],
        C.turuncu,
      ),
    ],
  },
  rampa: {
    ad: "eğik düzlem ve top",
    sozcuk: /rampa|yokuş|eğik|\btop\b|topu/u,
    sekiller: () => [
      alan(
        [
          [4, 34],
          [96, 88],
          [4, 88],
        ],
        C.toprak,
      ),
      daire(33, 31, 17, C.turuncu),
      egri(yay(33, 31, 10, 190, 280, 10), C.krem, 3),
      cizgi(60, 36, 80, 48, C.altin, 5),
      alan(
        [
          [88, 53],
          [74, 52],
          [81, 41],
        ],
        C.altin,
      ),
    ],
  },
  bisiklet: {
    ad: "bisiklet",
    sozcuk: /bisiklet/u,
    sekiller: () => [
      daire(22, 66, 19, "#FFFFFF", C.lacivert, 5),
      daire(78, 66, 19, "#FFFFFF", C.lacivert, 5),
      egri(
        [
          [22, 66],
          [38, 36],
          [66, 36],
          [48, 66],
          [22, 66],
        ],
        C.turuncu,
        5,
      ),
      cizgi(36, 30, 48, 66, C.turuncu, 5),
      cizgi(78, 66, 64, 26, C.turuncu, 5),
      cizgi(64, 26, 76, 22, C.lacivert, 5),
      cizgi(28, 28, 44, 28, C.lacivert, 6),
      daire(48, 66, 5, C.altin),
    ],
  },
  salincak: {
    ad: "salıncak",
    sozcuk: /salıncak|sarkaç/u,
    sekiller: () => [
      cizgi(10, 92, 28, 10, C.toprak, 6),
      cizgi(90, 92, 72, 10, C.toprak, 6),
      cizgi(22, 11, 78, 11, C.toprak, 6),
      cizgi(42, 12, 58, 66, C.gri, 3),
      cizgi(58, 12, 74, 61, C.gri, 3),
      cizgi(55, 69, 78, 62, C.turuncu, 7),
      egri(yay(50, 12, 74, 100, 118, 8), C.altin, 4),
    ],
  },
  bitki: {
    ad: "filizlenen bitki",
    sozcuk: /bitki|filiz|tohum|yaprak|fidan|çiçek|fotosentez/u,
    sekiller: () => [
      cizgi(50, 74, 50, 30, C.koyuYesil, 5),
      alan([...yay(33, 42, 18, 20, 200, 14), [48, 50]], C.yesil),
      alan([...yay(67, 28, 18, -20, 160, 14), [52, 38]], C.yesil),
      alan(
        [
          [24, 70],
          [76, 70],
          [69, 95],
          [31, 95],
        ],
        C.turuncu,
      ),
      kutu(20, 64, 60, 10, C.toprak, 2),
    ],
  },
  agac: {
    ad: "ağaç",
    sozcuk: /ağaç|orman/u,
    sekiller: () => [
      kutu(44, 56, 12, 36, C.toprak),
      daire(32, 46, 21, C.koyuYesil),
      daire(68, 46, 21, C.koyuYesil),
      daire(50, 28, 25, C.yesil),
    ],
  },
  ampul: {
    ad: "ampul",
    sozcuk: /ampul|lamba|\bfikir/u,
    sekiller: () => [
      alan([...yay(50, 38, 31, 125, 415, 28), [62, 76], [38, 76]], C.altin),
      egri(
        [
          [40, 70],
          [40, 46],
          [50, 54],
          [60, 46],
          [60, 70],
        ],
        C.krem,
        3.5,
      ),
      kutu(38, 78, 24, 6, C.gri, 2),
      kutu(41, 86, 18, 6, C.gri, 2),
    ],
  },
  devre: {
    ad: "pil",
    sozcuk: /\bpil|batarya|elektrik devre/u,
    sekiller: () => [
      kutu(6, 34, 78, 36, C.lacivert, 6),
      kutu(6, 34, 28, 36, C.altin, 6),
      kutu(84, 45, 9, 14, C.gri, 2),
      cizgi(52, 52, 70, 52, C.krem, 4),
      cizgi(61, 43, 61, 61, C.krem, 4),
      cizgi(13, 52, 25, 52, C.lacivert, 4),
    ],
  },
  dunya: {
    ad: "Dünya",
    sozcuk: /dünya|gezegen|küre/u,
    sekiller: () => [
      daire(50, 50, 45, C.mavi),
      alan(
        [
          [24, 24],
          [44, 18],
          [54, 30],
          [42, 44],
          [30, 50],
          [18, 40],
        ],
        C.yesil,
      ),
      alan(
        [
          [54, 50],
          [76, 44],
          [84, 58],
          [68, 82],
          [56, 72],
        ],
        C.yesil,
      ),
    ],
  },
  terazi: {
    ad: "terazi",
    sozcuk: /terazi|kütle|tartı/u,
    sekiller: () => [
      cizgi(50, 16, 50, 84, C.altin, 6),
      cizgi(14, 26, 86, 26, C.altin, 5),
      daire(50, 15, 6, C.turuncu),
      ...[14, 86].flatMap((x) => [
        cizgi(x, 26, x - 12, 56, C.gri, 2.5),
        cizgi(x, 26, x + 12, 56, C.gri, 2.5),
        alan(yay(x, 56, 14, 0, 180, 14), C.krem),
      ]),
      kutu(30, 84, 40, 8, C.altin, 3),
    ],
  },
  termometre: {
    ad: "termometre",
    sozcuk: /termometre|sıcaklık/u,
    sekiller: () => [
      kutu(38, 4, 24, 70, C.krem, 12),
      daire(50, 78, 18, C.krem),
      kutu(45, 34, 10, 44, C.turuncu, 4),
      daire(50, 78, 12, C.turuncu),
      ...[16, 28, 40, 52].map((y) => cizgi(67, y, 78, y, C.gri, 3)),
    ],
  },
  miknatis: {
    ad: "mıknatıs",
    sozcuk: /mıknatıs|manyet/u,
    sekiller: () => [
      egri([[20, 82], [20, 46], ...yay(50, 46, 30, 180, 360, 20), [80, 82]], C.turuncu, 18),
      kutu(11, 74, 18, 16, C.krem),
      kutu(71, 74, 18, 16, C.krem),
    ],
  },
  bina: {
    ad: "kamu binası",
    sozcuk: /meclis|kongre|belediye|okul bina|müze/u,
    sekiller: () => [
      alan(
        [
          [4, 34],
          [50, 8],
          [96, 34],
        ],
        C.turuncu,
      ),
      kutu(8, 34, 84, 8, C.krem),
      ...[16, 34, 56, 74].map((x) => kutu(x, 44, 10, 36, C.krem)),
      kutu(4, 82, 92, 8, C.toprak),
    ],
  },
  ev: {
    ad: "ev",
    sozcuk: /\bev(?:i|in|de|ler)?\b/u,
    sekiller: () => [
      kutu(18, 44, 64, 46, C.krem),
      alan(
        [
          [8, 48],
          [50, 12],
          [92, 48],
        ],
        C.turuncu,
      ),
      kutu(43, 62, 16, 28, C.toprak),
      kutu(25, 56, 12, 12, C.mavi),
      kutu(65, 56, 12, 12, C.mavi),
    ],
  },
  para: {
    ad: "madenî paralar",
    sozcuk: /\bpara\b|harçlık|bütçe|kumbara/u,
    sekiller: () => [
      ...[82, 70, 58].map((y): Sekil => kutu(8, y, 46, 10, C.altin, 5)),
      ...[82, 70].map((y): Sekil => kutu(58, y, 36, 10, C.altin, 5)),
      daire(62, 34, 24, C.altin, C.toprak, 4),
      daire(62, 34, 14, C.krem),
    ],
  },
  // Two ideas the summary can point at; no word brings them, the composer asks for them.
  ortalama: {
    ad: "eşit sütunlar",
    sozcuk: /(?!)/u,
    sekiller: () => [
      ...[12, 40, 68].map((x) => kutu(x, 30, 20, 54, C.turuncu, 3)),
      cizgi(6, 85, 94, 85, RENK.kabuk, 4),
    ],
  },
  ortanca: {
    ad: "ortadaki kart",
    sozcuk: /(?!)/u,
    sekiller: () =>
      [0, 1, 2, 3, 4].map((i): Sekil => ({
        t: "kutu",
        x: 3 + i * 19.4,
        y: i === 2 ? 34 : 40,
        w: 16.5,
        h: i === 2 ? 36 : 24,
        r: 3,
        dolgu: i === 2 ? C.altin : RENK.krem,
        cizgi: i === 2 ? RENK.kabuk : RENK.ikincil,
        kalinlik: i === 2 ? 3 : 2,
      })),
  },
} satisfies Record<string, Motif>;

export type MotifAdi = keyof typeof MOTIFLER;
const HEPSI = Object.entries(MOTIFLER) as [MotifAdi, Motif][];

/** The things named in a text, in the order they are named; at most `enCok`. */
export function motifBul(metin: string, enCok = 2): MotifAdi[] {
  const m = metin.toLocaleLowerCase("tr");
  return HEPSI.map(([ad, x]) => ({ ad, yer: m.search(x.sozcuk) }))
    .filter((x) => x.yer !== -1)
    .sort((a, b) => a.yer - b.yer)
    .slice(0, enCok)
    .map((x) => x.ad);
}

/** "kitap ve saat": for the teacher and for screen readers. */
export function motifMetni(adlar: MotifAdi[]): string {
  const l = adlar.map((a) => MOTIFLER[a].ad);
  return l.length < 2 ? (l[0] ?? "") : `${l.slice(0, -1).join(", ")} ve ${l[l.length - 1]}`;
}

function tasi(s: Sekil, dx: number, dy: number, o: number): Sekil {
  const k = "kalinlik" in s && s.kalinlik !== undefined ? { kalinlik: s.kalinlik * o } : {};
  switch (s.t) {
    case "kutu":
      return {
        ...s,
        ...k,
        x: dx + s.x * o,
        y: dy + s.y * o,
        w: s.w * o,
        h: s.h * o,
        ...(s.r ? { r: s.r * o } : {}),
      };
    case "elips":
    case "yazi":
      return { ...s, ...k, x: dx + s.x * o, y: dy + s.y * o, w: s.w * o, h: s.h * o };
    case "cizgi":
      return {
        ...s,
        kalinlik: s.kalinlik * o,
        x1: dx + s.x1 * o,
        y1: dy + s.y1 * o,
        x2: dx + s.x2 * o,
        y2: dy + s.y2 * o,
      };
    case "yol":
      return {
        ...s,
        ...k,
        noktalar: s.noktalar.map(([x, y]): [number, number] => [dx + x * o, dy + y * o]),
      };
  }
}

/** One thing filling a square field. */
export const motifCiz = (ad: MotifAdi, boy: number): Sekil[] =>
  MOTIFLER[ad].sekiller().map((s) => tasi(s, 0, 0, boy / 100));

/** One to three things on a round field that ties them together. */
export function motifSahnesi(adlar: MotifAdi[], en: number, boy: number, zemin: string): Sekil[] {
  const cap = Math.min(en, boy);
  const x0 = (en - cap) / 2;
  const y0 = (boy - cap) / 2;
  const koy = (ad: MotifAdi, x: number, y: number, o: number) =>
    MOTIFLER[ad].sekiller().map((s) => tasi(s, x0 + x * cap, y0 + y * cap, (o * cap) / 100));
  const gok = (a: MotifAdi) => (MOTIFLER[a] as Motif).gok === true;
  const alanDairesi: Sekil = { t: "elips", x: x0, y: y0, w: cap, h: cap, dolgu: zemin };
  const [a, b, c] = [...adlar].sort((x, y) => Number(gok(x)) - Number(gok(y)));
  if (!a) return [];
  if (!b) return [alanDairesi, ...koy(a, 0.19, 0.19, 0.62)];
  if (!c) return [alanDairesi, ...koy(a, 0.1, 0.38, 0.54), ...koy(b, 0.55, 0.12, 0.34)];
  return [
    alanDairesi,
    ...koy(a, 0.26, 0.46, 0.48),
    ...koy(b, 0.16, 0.13, 0.3),
    ...koy(c, 0.53, 0.13, 0.32),
  ];
}
