// @vitest-environment node
import JSZip from "jszip";
import { describe, expect, it } from "vitest";

import { bosOnay } from "@/lib/plan-blocks";
import type { Plan } from "@/lib/plan-schema";
import { planSunumu, pptxDosyaAdi } from "@/lib/pptx";

const plan: Plan = {
  hedefler: ["Kuvveti açıklar.", "İş ile enerjiyi karşılaştırır.", "Basit bir iş hesaplar."],
  kavramlar: [
    { terim: "Kuvvet", tanim: "İtme ya da çekme." },
    { terim: "İş", tanim: "Kuvvetin yol boyunca etkisi." },
    { terim: "Enerji", tanim: "İş yapabilme yeteneği." },
    { terim: "Sürtünme", tanim: "Harekete karşı koyan kuvvet." },
  ],
  slaytlar: [
    "Güçlü çocuk çığlığı: İş nedir?",
    "Kuvvet ve yol",
    "Örnek: Şişeyi iten öğrenci",
    "Uygulama",
    "Özet ve çıkış",
  ].map((baslik, i) => ({
    baslik,
    maddeler: ["Ağır çantayı kim taşıdı?", "Ölçüp karşılaştıralım"],
    gorsel: `Görsel ${i + 1}: yokuşta itilen araba`,
    ogretmenNotu: `${i + 6} dk. Tabloyu birlikte okuyun.`,
  })),
  sorular: [
    { soru: "Soru bir?", dusundurur: "Not bir" },
    { soru: "Soru iki?", dusundurur: "Not iki" },
  ],
  yanilgi: { yanilgi: "Yanlış fikir", cozum: "Deneyle gösterin" },
  kontrolNotu: "Birimleri kontrol edin.",
};
const girdi = {
  sinif: 7,
  ders: "Fen Bilimleri",
  konu: "Kuvvet ve Enerjiyi Keşfedelim",
  sure: 40,
};

describe("pptxDosyaAdi", () => {
  it("konuyu ASCII'ye çevirip tireler", () => {
    expect(pptxDosyaAdi(7, "Kuvvet ve Enerjiyi Keşfedelim")).toBe(
      "ders-plani-7-sinif-kuvvet-ve-enerjiyi-kesfedelim.pptx",
    );
    expect(pptxDosyaAdi(5, "  IŞIK, Gölge & ÇİÇEK: öğüt? ")).toBe(
      "ders-plani-5-sinif-isik-golge-cicek-ogut.pptx",
    );
  });
});

describe("planSunumu", () => {
  it("kapak ve 5 slayt üretir; Türkçe metin ve konuşmacı notları yerindedir", async () => {
    const onay = { ...bosOnay(), slayt1: true };
    const sunum = await planSunumu(plan, onay, girdi);
    const veri = (await sunum.write({ outputType: "uint8array" })) as Uint8Array;
    const zip = await JSZip.loadAsync(veri);
    const oku = async (yol: string) => (await zip.file(yol)?.async("string")) ?? "";

    const slaytlar = Object.keys(zip.files).filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f));
    expect(slaytlar).toHaveLength(6);

    expect(await oku("ppt/slides/slide1.xml")).toContain(
      "7. sınıf, Fen Bilimleri · Kuvvet ve Enerjiyi Keşfedelim",
    );
    const ikinci = await oku("ppt/slides/slide2.xml");
    expect(ikinci).toContain("Güçlü çocuk çığlığı: İş nedir?");
    expect(ikinci).toContain("Ağır çantayı kim taşıdı?");
    expect(ikinci).toContain("Görsel önerisi: Görsel 1: yokuşta itilen araba");
    expect(ikinci).toContain("Calibri");

    // Slide 2 is the approved first plan slide; slide 3 is still a draft.
    const onayliNot = await oku("ppt/notesSlides/notesSlide2.xml");
    expect(onayliNot).toContain("Öğretmen notu: 6 dk. Tabloyu birlikte okuyun.");
    expect(onayliNot).toContain("Görsel önerisi");
    expect(onayliNot).not.toContain("(taslak)");
    const taslakNot = await oku("ppt/notesSlides/notesSlide3.xml");
    expect(taslakNot).toContain("(taslak) Öğretmen notu: 7 dk.");
  });
});
