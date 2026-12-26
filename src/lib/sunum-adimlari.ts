import { COZULMUS, SORULAN, VERILEN, YANITLANMIS, type CizimDurumu } from "./cizim-durum";
import { kesirKarsilastir, sutunFarki } from "./cizim-hesap";
import type { SlaytDuzeni } from "./slayt-duzeni";

// What the teacher can open on a slide during the lesson. The steps live only on the screen:
// they change neither the plan nor its approvals, and every slide starts closed again.

export type SunumAdimi = {
  id: string;
  ad: string;
  /** The step is open: pressing again closes it. */
  acik: boolean;
  uygula: (d: CizimDurumu) => CizimDurumu;
};

/** How a slide stands when the class first sees it. */
export function sunumBaslangici(d: SlaytDuzeni): CizimDurumu {
  if (d.tur === "uygulama") return SORULAN;
  const tur = d.cizim?.tur;
  // Data first, its results by steps; a flow, a timeline or a table is there as a whole.
  return tur === "sayi_dagilimi" || tur === "kesir" || tur === "sutun" ? VERILEN : COZULMUS;
}

const satirSayisi = (d: SlaytDuzeni): number => {
  const c = d.cizim;
  if (c?.tur === "akis") return c.adimlar.length;
  if (c?.tur === "zaman") return c.olaylar.length;
  if (c?.tur === "karsilastirma") return c.satirlar.length;
  return 0;
};

/** The steps of a worked example or a concept; a practice slide has its own buttons. */
export function sunumAdimlari(d: SlaytDuzeni, durum: CizimDurumu): SunumAdimi[] {
  const c = d.cizim;
  if (!c || d.tur === "uygulama") return [];
  if (c.tur === "sayi_dagilimi") {
    return [
      {
        id: "sirala",
        ad: "Sırala",
        acik: durum.sirali || durum.ortanca,
        // The middle has no meaning in an unsorted row.
        uygula: (x) =>
          x.sirali || x.ortanca ? { ...x, sirali: false, ortanca: false } : { ...x, sirali: true },
      },
      ...(c.ortanca
        ? [
            {
              id: "ortanca",
              ad: "Ortancayı göster",
              acik: durum.ortanca,
              uygula: (x: CizimDurumu) =>
                x.ortanca ? { ...x, ortanca: false } : { ...x, sirali: true, ortanca: true },
            },
          ]
        : []),
      ...(c.ortalama
        ? [
            {
              id: "ortalama",
              ad: "Ortalamayı göster",
              acik: durum.ortalama,
              uygula: (x: CizimDurumu) => ({ ...x, ortalama: !x.ortalama }),
            },
          ]
        : []),
    ];
  }
  const sonucAdi =
    c.tur === "kesir" && kesirKarsilastir(c.kesirler) !== null
      ? "Karşılaştır"
      : c.tur === "sutun" && sutunFarki(c) !== null
        ? "Farkı göster"
        : null;
  if (sonucAdi) {
    return [
      {
        id: "sonuc",
        ad: sonucAdi,
        acik: durum.sonuc,
        uygula: (x) => ({ ...x, sonuc: !x.sonuc }),
      },
    ];
  }
  const n = satirSayisi(d);
  if (n < 2) return [];
  const bitti = durum.gorunen >= n;
  return [
    {
      id: "adim",
      ad: bitti ? "Adım adım göster" : "Sonraki adım",
      acik: false,
      uygula: (x) => ({ ...x, gorunen: x.gorunen >= n ? 1 : x.gorunen + 1 }),
    },
  ];
}

export const cevapDurumu = (acik: boolean): CizimDurumu => (acik ? YANITLANMIS : SORULAN);
