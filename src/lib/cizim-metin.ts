import { sayiOku } from "./ifade-denetimi";
import { CizimSema, type Cizim } from "./cizim-schema";
import { sahneMi, sahneTanimi } from "./sahne-turleri";

// A drawing as plain text the teacher can edit in one field, and back. Titles, units and
// symbols keep their old values; what cannot be read is refused, never guessed.

export function cizimAlanEtiketi(c: Cizim): string {
  if (sahneMi(c)) return sahneTanimi(c).etiket;
  switch (c.tur) {
    case "sayi_dagilimi":
    case "sayi_dogrusu":
      return "Çizimdeki sayılar (aralarına noktalı virgül koyun)";
    case "sutun":
      return "Çizimdeki sütunlar (her satır: ad: değer)";
    case "kesir":
      return "Çizimdeki kesirler (her satır: 3/4)";
    case "akis":
      return "Çizimdeki adımlar (her satır: adım: kısa açıklama)";
    case "karsilastirma":
      return `Çizimdeki karşılaştırma (her satır: özellik | ${c.sol} | ${c.sag})`;
    case "zaman":
      return "Çizimdeki olaylar (her satır: zaman: olay)";
  }
}

const sayiMetni = (n: number) => String(n).replace(".", ",");

export function cizimMetni(c: Cizim): string {
  if (sahneMi(c)) return sahneTanimi(c).metin(c);
  switch (c.tur) {
    case "sayi_dagilimi":
    case "sayi_dogrusu":
      return c.degerler.map(sayiMetni).join("; ");
    case "sutun":
      return c.ogeler.map((o) => `${o.ad}: ${sayiMetni(o.deger)}`).join("\n");
    case "kesir":
      return c.kesirler.map((k) => `${k.pay}/${k.payda}`).join("\n");
    case "akis":
      return c.adimlar.map((a) => (a.aciklama ? `${a.ad}: ${a.aciklama}` : a.ad)).join("\n");
    case "karsilastirma":
      return c.satirlar.map((s) => `${s.ozellik} | ${s.sol} | ${s.sag}`).join("\n");
    case "zaman":
      return c.olaylar.map((o) => `${o.zaman}: ${o.olay}`).join("\n");
  }
}

function sayi(ham: string): number {
  const t = ham.trim().replace(/^[−–]/, "-");
  if (!/^-?(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?$/.test(t)) return NaN;
  return t.startsWith("-") ? -sayiOku(t.slice(1)) : sayiOku(t);
}

/** Splits at the first colon: "Potansiyel enerji: top yüksekte". */
function ikiye(satir: string): [string, string] {
  const i = satir.indexOf(":");
  return i === -1 ? [satir.trim(), ""] : [satir.slice(0, i).trim(), satir.slice(i + 1).trim()];
}

/** The edited text as a drawing of the same kind, or null when it does not fit the kind. */
export function cizimOku(metin: string, eski: Cizim): Cizim | null {
  const satirlar = metin
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
  const aday = (() => {
    if (sahneMi(eski)) return { ...eski, ...(sahneTanimi(eski).oku(satirlar, eski) as object) };
    switch (eski.tur) {
      case "sayi_dagilimi":
      case "sayi_dogrusu":
        // "10, 15, 20" is accepted too: a comma followed by a space separates numbers.
        return {
          ...eski,
          degerler: metin
            .split(/;|\n|,\s+/)
            .filter((s) => s.trim())
            .map(sayi),
        };
      case "sutun":
        return {
          ...eski,
          ogeler: satirlar.map((s) => {
            const i = s.lastIndexOf(":");
            return { ad: s.slice(0, Math.max(0, i)).trim(), deger: sayi(s.slice(i + 1)) };
          }),
        };
      case "kesir":
        return {
          ...eski,
          kesirler: satirlar.map((s) => {
            const [pay, payda] = s.split("/").map((x) => Number(x.trim() || NaN));
            return { pay, payda };
          }),
        };
      case "akis":
        return {
          ...eski,
          adimlar: satirlar.map((s, i) => {
            const [ad, aciklama] = ikiye(s);
            // A step that kept its name keeps its symbol, wherever it moved.
            const once = eski.adimlar.find((a) => a.ad === ad) ?? eski.adimlar[i];
            return { ad, aciklama: aciklama || null, simge: once?.simge ?? "yok" };
          }),
        };
      case "karsilastirma":
        return {
          ...eski,
          satirlar: satirlar.map((s) => {
            const p = s.split("|").map((x) => x.trim());
            return p.length === 3 ? { ozellik: p[0], sol: p[1], sag: p[2] } : {};
          }),
        };
      case "zaman":
        return {
          ...eski,
          olaylar: satirlar.map((s) => {
            const [zaman, olay] = ikiye(s);
            return { zaman, olay };
          }),
        };
    }
  })();
  const r = CizimSema.safeParse(aday);
  return r.success ? r.data : null;
}
