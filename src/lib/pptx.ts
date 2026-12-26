import type PptxGenJS from "pptxgenjs";

import { cizimiYerlestir, RENK, type Sekil } from "./cizim-yerlesim";
import { dersSatiri } from "./ders";
import { matematikYaz } from "./matematik-yazi";
import { BLOK_IDLERI, type Ek, type Plan } from "./plan-schema";
import {
  bolumSayisi,
  cizimNotlari,
  ekBasligi,
  onayliSayisi,
  type OnayDurumu,
  type PlanBasligi,
} from "./plan-blocks";
import { motifCiz, motifSahnesi } from "./gorsel-motif";
import {
  KUTULAR,
  durumla,
  fikirKutulari,
  sahneZemini,
  slaytDuzeni,
  varsayilanDurum,
  type Bolge,
  type Kutu,
  type SlaytTuru,
} from "./slayt-duzeni";
import { ekSuresi, sureEtiketi, sureOzeti } from "./sure";

// Browser-side PowerPoint export. `pptxgenjs` is loaded only when the teacher asks for the
// file, so it stays out of the main bundle and never runs on the server.

const hex = (renk: string) => renk.replace("#", "");
const ZEMIN = hex(RENK.krem);
const METIN = hex(RENK.kabuk);
const VURGU = hex(RENK.cini);
const IKINCIL = hex(RENK.ikincil);
const YAZI_TIPI = "Calibri";

// A slide is 1000 units wide on the page (see slayt-duzeni.ts) and 10 in here.
const inc = (u: number) => u / 100;
/** Units to points; Calibri is narrower and looks smaller than Lexend, so it gets a little more. */
const nokta = (u: number) => Math.round(u * 0.72 * 1.06 * 10) / 10;

const HARFLER: Record<string, string> = {
  ç: "c",
  ğ: "g",
  ı: "i",
  ö: "o",
  ş: "s",
  ü: "u",
  â: "a",
  î: "i",
  û: "u",
};

/** "ders-plani-7-sinif-kuvvet-ve-enerjiyi-kesfedelim.pptx": the topic in ASCII, hyphenated. */
export function pptxDosyaAdi(sinif: number, konu: string): string {
  const sade = konu
    .toLocaleLowerCase("tr")
    .replace(/[çğıöşüâîû]/g, (h) => HARFLER[h] ?? h)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 60)
    .replace(/^-+|-+$/g, "");
  return `ders-plani-${sinif}-sinif-${sade || "konu"}.pptx`;
}

/**
 * The speaker notes of one slide: everything meant for the teacher only (minutes, what to do,
 * which visual to show). An unapproved slide starts with "(taslak)".
 */
export function konusmaciNotu(
  slayt: Plan["slaytlar"][number],
  onayli: boolean,
  sira = 0,
  ders?: Plan["slaytlar"],
): string {
  const cizimler = cizimNotlari(slayt, sira, ders);
  const satirlar = [
    ...(slayt.sureDk ? [`Süre: ${slayt.sureDk} dk`] : []),
    ...(slayt.ogretmenNotu ? [`Öğretmen notu: ${slayt.ogretmenNotu}`] : []),
    ...cizimler,
    `Görsel önerisi: ${slayt.gorsel}`,
    // The file travels: whoever opens it can read the notes.
    ...(cizimler.some((n) => n.startsWith("Cevap"))
      ? ["Dikkat: Cevaplar bu notlarda. Dosyayı öğrencilerle paylaşacaksanız notları silin."]
      : []),
  ];
  return `${onayli ? "" : "(taslak) "}${satirlar.join("\n")}`;
}

/** The added activities, for the notes of the last slide: they follow the lesson. */
export function ekNotlari(ekler: Ek[]): string {
  return ekler
    .map(
      (e, i) =>
        `${e.onayli ? "" : "(taslak) "}${ekBasligi(i, ekler.length)} (${ekSuresi(e)} dk): ${e.etkinlik}`,
    )
    .join("\n");
}

type SlaytNesnesi = PptxGenJS.Slide;

/** One shape of a drawing as a native, editable PowerPoint shape. `o`: inches per unit. */
function sekilEkle(slayt: SlaytNesnesi, s: Sekil, x0: number, y0: number, o: number) {
  const cizgi = (renk: string | undefined, kalinlik: number | undefined, kesik?: boolean) =>
    renk
      ? {
          line: {
            color: hex(renk),
            width: Math.max(0.5, (kalinlik ?? 1) * o * 72),
            ...(kesik ? { dashType: "dash" as const } : {}),
          },
        }
      : {};
  const dolgu = (renk: string | undefined) => (renk ? { fill: { color: hex(renk) } } : {});
  switch (s.t) {
    case "kutu":
      slayt.addShape(s.r ? "roundRect" : "rect", {
        x: x0 + s.x * o,
        y: y0 + s.y * o,
        w: s.w * o,
        h: s.h * o,
        ...(s.r ? { rectRadius: s.r * o } : {}),
        ...dolgu(s.dolgu),
        ...cizgi(s.cizgi, s.kalinlik, s.kesik),
      });
      return;
    case "elips":
      slayt.addShape("ellipse", {
        x: x0 + s.x * o,
        y: y0 + s.y * o,
        w: s.w * o,
        h: s.h * o,
        ...dolgu(s.dolgu),
        ...cizgi(s.cizgi, s.kalinlik),
      });
      return;
    case "cizgi":
      // A line is a box with a diagonal: the flips give it its direction.
      slayt.addShape("line", {
        x: x0 + Math.min(s.x1, s.x2) * o,
        y: y0 + Math.min(s.y1, s.y2) * o,
        w: Math.abs(s.x2 - s.x1) * o,
        h: Math.abs(s.y2 - s.y1) * o,
        flipH: s.x2 < s.x1,
        flipV: s.y2 < s.y1,
        line: {
          color: hex(s.renk),
          width: Math.max(0.5, s.kalinlik * o * 72),
          ...(s.ok ? { endArrowType: "triangle" as const } : {}),
          ...(s.kesik ? { dashType: "dash" as const } : {}),
        },
      });
      return;
    case "yol": {
      const xler = s.noktalar.map(([x]) => x);
      const yler = s.noktalar.map(([, y]) => y);
      const enAzX = Math.min(...xler);
      const enAzY = Math.min(...yler);
      // PowerPoint needs a box with some width and height, even for a straight stroke.
      const w = Math.max(0.01, (Math.max(...xler) - enAzX) * o);
      const h = Math.max(0.01, (Math.max(...yler) - enAzY) * o);
      const noktalar = s.noktalar.map(([x, y], i) => ({
        x: (x - enAzX) * o,
        y: (y - enAzY) * o,
        ...(i === 0 ? { moveTo: true } : {}),
      }));
      slayt.addShape("custGeom" as PptxGenJS.SHAPE_NAME, {
        x: x0 + enAzX * o,
        y: y0 + enAzY * o,
        w,
        h,
        points: s.kapali ? [...noktalar, { close: true as const }] : noktalar,
        ...dolgu(s.dolgu),
        ...cizgi(s.cizgi, s.kalinlik),
      });
      return;
    }
    case "yazi":
      slayt.addText(s.metin, {
        x: x0 + s.x * o,
        y: y0 + s.y * o,
        w: s.w * o,
        h: s.h * o,
        margin: 0,
        fontFace: YAZI_TIPI,
        fontSize: Math.round(s.punto * o * 72 * 1.06 * 10) / 10,
        bold: s.kalin === true,
        color: hex(s.renk),
        align: s.hiza === "sol" ? "left" : s.hiza === "sag" ? "right" : "center",
        valign: s.dikey === "ust" ? "top" : s.dikey === "alt" ? "bottom" : "middle",
      });
      return;
  }
}

const yerlestir = (k: Kutu) => ({ x: inc(k.x), y: inc(k.y), w: inc(k.w), h: inc(k.h) });

/** One part of a slide's face; the same parts, places and sizes as on the page. */
function bolgeEkle(slayt: SlaytNesnesi, b: Bolge, tur: SlaytTuru, renk: string) {
  const o = inc(1);
  const yazi = { fontFace: YAZI_TIPI, margin: 0 } as const;
  switch (b.t) {
    case "metin": {
      const pay = b.panelli ? 36 : 0;
      if (b.panelli) {
        slayt.addShape("roundRect", {
          ...yerlestir(b.kutu),
          rectRadius: 0.18,
          fill: { color: hex(RENK.beyaz) },
          line: { color: hex(RENK.cizgi), width: 1.4 },
        });
      }
      slayt.addText(
        b.maddeler.map((m, i) => ({
          text: matematikYaz(m.metin),
          options: {
            ...(b.isaretli ? { bullet: { indent: Math.round(nokta(b.punto) * 0.95) } } : {}),
            breakLine: i < b.maddeler.length - 1,
            paraSpaceAfter: i < b.maddeler.length - 1 ? Math.round(nokta(b.punto) * 0.45) : 0,
          },
        })),
        {
          ...yazi,
          ...yerlestir({ ...b.kutu, x: b.kutu.x + pay, w: b.kutu.w - 2 * pay }),
          fontSize: nokta(b.punto),
          color: renk,
          align: b.ortali ? "center" : "left",
          valign: b.panelli ? "middle" : "top",
          fit: "shrink",
        },
      );
      return;
    }
    case "cizim": {
      const durum = durumla(varsayilanDurum({ tur }), b.secenek);
      const c = cizimiYerlestir(b.cizim, { en: b.kutu.w, boy: b.kutu.h }, durum);
      for (const s of c.sekiller) sekilEkle(slayt, s, inc(b.kutu.x), inc(b.kutu.y), o);
      return;
    }
    case "panel":
      slayt.addShape("rect", {
        ...yerlestir(b.kutu),
        fill: { color: ZEMIN },
      });
      return;
    case "motif":
      for (const s of motifSahnesi(b.adlar, b.kutu.w, b.kutu.h, sahneZemini(tur))) {
        sekilEkle(slayt, s, inc(b.kutu.x), inc(b.kutu.y), o);
      }
      return;
    case "fikir": {
      const ic = fikirKutulari(b.kutu, b.simge !== null);
      slayt.addShape("roundRect", {
        ...yerlestir(b.kutu),
        rectRadius: 0.18,
        fill: { color: hex(RENK.beyaz) },
        line: { color: hex(RENK.cizgi), width: 1.4 },
      });
      if (ic.simge && b.simge) {
        for (const s of motifCiz(b.simge, ic.simge.w)) {
          sekilEkle(slayt, s, inc(b.kutu.x + ic.simge.x), inc(b.kutu.y + ic.simge.y), o);
        }
      }
      slayt.addText(matematikYaz(b.metin), {
        ...yazi,
        ...yerlestir({ ...ic.metin, x: b.kutu.x + ic.metin.x, y: b.kutu.y + ic.metin.y }),
        fontSize: nokta(b.punto),
        color: renk,
        valign: "middle",
        fit: "shrink",
      });
      return;
    }
  }
}

/** "Taslak: 3/10 bölüm onaylandı", or that the teacher approved all of it. */
function durumSatiri(onay: OnayDurumu, ekler: Ek[]): string {
  const onayli = onayliSayisi(onay, ekler);
  const toplam = bolumSayisi(ekler);
  return onayli === toplam
    ? "Fırından Taze ile hazırlandı; bütün bölümlerini öğretmen onayladı"
    : `Fırından Taze ile hazırlanan taslak: ${onayli}/${toplam} bölüm onaylandı`;
}

/**
 * A cover slide and the plan's five slides, 16:9, composed like the slides on the page. The
 * faces carry only what students read, as editable text and native shapes; minutes, teacher
 * notes, the drawing in words and answers go to the speaker notes.
 */
export async function planSunumu(
  plan: Plan,
  onay: OnayDurumu,
  girdi: PlanBasligi,
  ekler: Ek[] = [],
) {
  const { default: Pptx } = await import("pptxgenjs");
  const sunum = new Pptx();
  sunum.layout = "LAYOUT_16x9"; // 10 x 5.625 in
  sunum.title = `Ders planı: ${dersSatiri(girdi)}`;
  const yazi = { fontFace: YAZI_TIPI, margin: 0 } as const;

  const kapak = sunum.addSlide();
  kapak.background = { color: ZEMIN };
  kapak.addText(girdi.konu, {
    ...yazi,
    x: 0.6,
    y: 1.1,
    w: 8.8,
    h: 1.7,
    fontSize: girdi.konu.length > 60 ? 30 : 40,
    bold: true,
    color: METIN,
    valign: "bottom",
    fit: "shrink",
  });
  kapak.addText(`${girdi.sinif}. sınıf${girdi.ders ? `, ${girdi.ders}` : ""}`, {
    ...yazi,
    x: 0.6,
    y: 2.95,
    w: 8.8,
    h: 0.5,
    fontSize: 22,
    color: METIN,
  });
  kapak.addText(sureEtiketi(sureOzeti(plan, ekler, girdi.sure)), {
    ...yazi,
    x: 0.6,
    y: 3.5,
    w: 8.8,
    h: 0.45,
    fontSize: 18,
    color: VURGU,
  });
  kapak.addText(durumSatiri(onay, ekler), {
    ...yazi,
    x: 0.6,
    y: 4.85,
    w: 8.8,
    h: 0.4,
    fontSize: 12,
    color: IKINCIL,
  });

  plan.slaytlar.forEach((s, i) => {
    const id = BLOK_IDLERI[i + 2];
    const d = slaytDuzeni(s, i, plan.slaytlar);
    const giris = d.tur === "giris";
    const on = giris ? ZEMIN : METIN;
    const slayt = sunum.addSlide();
    slayt.background = { color: giris ? METIN : ZEMIN };

    slayt.addText(matematikYaz(d.baslik), {
      ...yazi,
      ...yerlestir(d.baslikKutusu),
      fontSize: nokta(d.baslikPunto),
      bold: true,
      color: on,
      align: d.baslikOrtali ? "center" : "left",
      valign: "middle",
      fit: "shrink",
    });
    for (const b of d.bolgeler) bolgeEkle(slayt, b, d.tur, on);
    if (d.cikisSorusu) {
      const p = d.cikisKutusu;
      const dar = p.h < KUTULAR.panel.h;
      slayt.addShape("roundRect", {
        ...yerlestir(p),
        rectRadius: 0.18,
        fill: { color: hex(RENK.hamur) },
      });
      slayt.addText("Çıkış sorusu", {
        ...yazi,
        ...yerlestir({ x: p.x + 30, y: p.y + (dar ? 8 : 14), w: p.w - 60, h: 28 }),
        fontSize: 15,
        bold: true,
        color: hex(RENK.karamel),
      });
      slayt.addText(matematikYaz(d.cikisSorusu), {
        ...yazi,
        ...yerlestir({
          x: p.x + 30,
          y: p.y + (dar ? 36 : 44),
          w: p.w - 60,
          h: p.h - (dar ? 42 : 56),
        }),
        fontSize: nokta(d.cikisPunto),
        bold: true,
        color: METIN,
        valign: "middle",
        fit: "shrink",
      });
    }
    slayt.addText(`${i + 1} / ${plan.slaytlar.length}`, {
      ...yazi,
      x: 8.7,
      y: 5.2,
      w: 1,
      h: 0.25,
      fontSize: 11,
      color: giris && !d.bolgeler.some((b) => b.t === "panel") ? "C9D0DA" : IKINCIL,
      align: "right",
    });
    const sonSlayt = i === plan.slaytlar.length - 1;
    slayt.addNotes(
      [
        konusmaciNotu(s, id ? onay[id] : false, i, plan.slaytlar),
        ...(sonSlayt && ekler.length ? [ekNotlari(ekler)] : []),
      ].join("\n"),
    );
  });

  return sunum;
}

/** Builds the file in the browser and hands it to the teacher as a download. */
export async function pptxIndir(
  plan: Plan,
  onay: OnayDurumu,
  girdi: PlanBasligi,
  ekler: Ek[] = [],
): Promise<void> {
  const sunum = await planSunumu(plan, onay, girdi, ekler);
  const veri = await sunum.write({ outputType: "blob" });
  const blob =
    veri instanceof Blob
      ? veri
      : new Blob([veri as BlobPart], {
          type: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = pptxDosyaAdi(girdi.sinif, girdi.konu);
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
