import { dersSatiri } from "./ders";
import { BLOK_IDLERI, type Plan } from "./plan-schema";
import type { OnayDurumu, PlanBasligi } from "./plan-blocks";

// Browser-side PowerPoint export. `pptxgenjs` is loaded only when the teacher asks for the
// file, so it stays out of the main bundle and never runs on the server.

const ZEMIN = "FAF8F5";
const METIN = "1F2937";
const VURGU = "B85634";
const IKINCIL = "70645E";
const YAZI_TIPI = "Calibri";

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

/** The speaker notes of one slide; an unapproved slide starts with "(taslak)". */
export function konusmaciNotu(slayt: Plan["slaytlar"][number], onayli: boolean): string {
  const satirlar = [
    ...(slayt.ogretmenNotu ? [`Öğretmen notu: ${slayt.ogretmenNotu}`] : []),
    `Görsel önerisi: ${slayt.gorsel}`,
  ];
  return `${onayli ? "" : "(taslak) "}${satirlar.join("\n")}`;
}

/** A cover slide and the plan's five slides, 16:9. */
export async function planSunumu(plan: Plan, onay: OnayDurumu, girdi: PlanBasligi) {
  const { default: PptxGenJS } = await import("pptxgenjs");
  const sunum = new PptxGenJS();
  sunum.layout = "LAYOUT_16x9"; // 10 x 5.625 in
  sunum.title = `Ders planı: ${dersSatiri(girdi)}`;

  const kapak = sunum.addSlide();
  kapak.background = { color: ZEMIN };
  kapak.addShape("rect", { x: 0.6, y: 1.55, w: 1.2, h: 0.08, fill: { color: VURGU } });
  kapak.addText(dersSatiri(girdi), {
    x: 0.6,
    y: 1.8,
    w: 8.8,
    h: 1.7,
    fontFace: YAZI_TIPI,
    fontSize: 34,
    bold: true,
    color: METIN,
    valign: "top",
    fit: "shrink",
  });
  kapak.addText(`${girdi.sure} dk`, {
    x: 0.6,
    y: 3.6,
    w: 8.8,
    h: 0.5,
    fontFace: YAZI_TIPI,
    fontSize: 20,
    color: VURGU,
  });
  kapak.addText("Fırından Taze ile hazırlanan taslak", {
    x: 0.6,
    y: 4.85,
    w: 8.8,
    h: 0.4,
    fontFace: YAZI_TIPI,
    fontSize: 12,
    color: IKINCIL,
  });

  plan.slaytlar.forEach((s, i) => {
    const id = BLOK_IDLERI[i + 2];
    const slayt = sunum.addSlide();
    slayt.background = { color: ZEMIN };
    slayt.addText(s.baslik, {
      x: 0.5,
      y: 0.35,
      w: 9,
      h: 0.9,
      fontFace: YAZI_TIPI,
      fontSize: 30,
      bold: true,
      color: METIN,
      valign: "middle",
      fit: "shrink",
    });
    slayt.addShape("rect", { x: 0.5, y: 1.3, w: 1.2, h: 0.06, fill: { color: VURGU } });
    slayt.addText(
      s.maddeler.map((m) => ({
        text: m,
        options: { bullet: true, breakLine: true, paraSpaceAfter: 10 },
      })),
      {
        x: 0.5,
        y: 1.6,
        w: 5.5,
        h: 3.5,
        fontFace: YAZI_TIPI,
        fontSize: 20,
        color: METIN,
        valign: "top",
        fit: "shrink",
      },
    );
    slayt.addText(`Görsel önerisi: ${s.gorsel}`, {
      x: 6.3,
      y: 1.6,
      w: 3.2,
      h: 3.2,
      shape: "rect",
      line: { color: IKINCIL, width: 1, dashType: "dash" },
      margin: 10,
      fontFace: YAZI_TIPI,
      fontSize: 12,
      color: IKINCIL,
      align: "center",
      valign: "middle",
    });
    slayt.addText(`${i + 2} / ${plan.slaytlar.length + 1}`, {
      x: 8.5,
      y: 5.1,
      w: 1,
      h: 0.3,
      fontFace: YAZI_TIPI,
      fontSize: 10,
      color: IKINCIL,
      align: "right",
    });
    slayt.addNotes(konusmaciNotu(s, id ? onay[id] : false));
  });

  return sunum;
}

/** Builds the file in the browser and hands it to the teacher as a download. */
export async function pptxIndir(plan: Plan, onay: OnayDurumu, girdi: PlanBasligi): Promise<void> {
  const sunum = await planSunumu(plan, onay, girdi);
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
