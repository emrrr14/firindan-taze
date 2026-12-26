import { COZULMUS, GIRIS, SORULAN, VERILEN, YANITLANMIS, type CizimDurumu } from "./cizim-durum";
import { karsilastirilir, sutunFarki } from "./cizim-hesap";
import type { Cizim } from "./cizim-schema";
import { sahneMi, sahneTanimi } from "./sahne-turleri";
import { soruMu, type SlaytDuzeni } from "./slayt-duzeni";

// What the teacher can open on a slide during the lesson. The steps live only on the screen:
// they change neither the plan nor its approvals, and every slide starts closed again.

export type SunumAdimi = {
  id: string;
  ad: string;
  /** The step is open: pressing again closes it. */
  acik: boolean;
  uygula: (d: CizimDurumu) => CizimDurumu;
};

/** The button that opens what a drawing holds back, or null when it holds nothing back. */
function sonucAdi(c: Cizim): string | null {
  if (sahneMi(c)) return sahneTanimi(c).sonucAdi(c);
  if (c.tur === "kesir") return karsilastirilir(c) ? "Karşılaştır" : null;
  if (c.tur === "sutun") return sutunFarki(c) !== null ? "Farkı göster" : null;
  return null;
}

/** Only a worked example holds its names back; a concept slide is there to give them. */
const soruyor = (d: SlaytDuzeni) => d.tur === "ornek" && [d.baslik, ...d.maddeler].some(soruMu);
/** A line that tells the answer waits on the slide for the teacher. */
const bekleyenMadde = (d: SlaytDuzeni) =>
  d.bolgeler.some((b) => b.t === "metin" && b.maddeler.some((m) => m.kosul === "sonuc"));

/** How a slide stands when the class first sees it. */
export function sunumBaslangici(d: SlaytDuzeni): CizimDurumu {
  if (d.tur === "uygulama") return SORULAN;
  // The opening question stays open; the summary shows what the lesson has found.
  if (d.tur === "giris") return GIRIS;
  if (d.tur === "cikis") return COZULMUS;
  const tur = d.cizim?.tur;
  // A question over a table of answers: the rows come one by one.
  if (d.cizim?.tur === "karsilastirma" && d.cizim.satirlar.length > 1 && soruMu(d.baslik)) {
    return { ...COZULMUS, sonuc: false, gorunen: 0 };
  }
  if (bekleyenMadde(d)) {
    return tur === "sayi_dagilimi" ? VERILEN : { ...VERILEN, sirali: false };
  }
  if (d.cizimler.some((c) => sahneMi(c) && sonucAdi(c) !== null) && soruyor(d)) return VERILEN;
  // Data first, its results by steps; a flow, a timeline or a table is there as a whole.
  return tur === "sayi_dagilimi" || tur === "kesir" || tur === "sutun" ? VERILEN : COZULMUS;
}

const satirSayisi = (d: SlaytDuzeni): number => {
  const c = d.cizim;
  if (c?.tur === "akis") return c.adimlar.length;
  if (c?.tur === "zaman") return c.olaylar.length;
  if (c?.tur === "karsilastirma" || c?.tur === "diyalog") return c.satirlar.length;
  return 0;
};

/** The steps of a worked example or a concept; a practice slide has its own buttons. */
export function sunumAdimlari(d: SlaytDuzeni, durum: CizimDurumu): SunumAdimi[] {
  const c = d.cizim;
  if (d.tur !== "kavram" && d.tur !== "ornek") return [];
  const sonuc = (ad: string): SunumAdimi => ({
    id: "sonuc",
    ad,
    acik: durum.sonuc,
    uygula: (x) => ({ ...x, sonuc: !x.sonuc }),
  });
  const bekleyen = bekleyenMadde(d);
  if (!c) return bekleyen ? [sonuc("Sonucu göster")] : [];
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
  const adlar = d.cizimler.flatMap((x) => {
    // A scene that nobody asks about is open from the start.
    const ad = sahneMi(x) && !soruyor(d) && !bekleyen ? null : sonucAdi(x);
    return ad ? [ad] : [];
  });
  const ad = adlar[0] ?? (bekleyen ? "Sonucu göster" : null);
  if (ad && c.tur !== "karsilastirma" && c.tur !== "akis" && c.tur !== "zaman") {
    return [
      // Single pieces first get back the equal wholes they were cut from.
      ...(c.tur === "kesir" && c.bicim === "dilim"
        ? [
            {
              id: "butun",
              ad: "Eş bütünleri göster",
              acik: durum.sirali || durum.sonuc,
              uygula: (x: CizimDurumu) =>
                x.sirali || x.sonuc
                  ? { ...x, sirali: false, sonuc: false }
                  : { ...x, sirali: true },
            },
          ]
        : []),
      sonuc(ad),
    ];
  }
  const n = satirSayisi(d);
  if (n < 2) return bekleyen ? [sonuc("Sonucu göster")] : [];
  const bitti = durum.gorunen >= n;
  return [
    {
      id: "adim",
      ad: bitti ? "Adım adım göster" : "Sonraki adım",
      acik: false,
      uygula: (x) => ({ ...x, gorunen: x.gorunen >= n ? 1 : x.gorunen + 1 }),
    },
    ...(bekleyen ? [sonuc("Sonucu göster")] : []),
  ];
}

export const cevapDurumu = (acik: boolean): CizimDurumu => (acik ? YANITLANMIS : SORULAN);
