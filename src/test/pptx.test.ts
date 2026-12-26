// @vitest-environment node
import JSZip from "jszip";
import { describe, expect, it } from "vitest";

import { bosOnay } from "@/lib/plan-blocks";
import type { Plan } from "@/lib/plan-schema";
import { ekNotlari, konusmaciNotu, planSunumu, pptxDosyaAdi } from "@/lib/pptx";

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

    const kapak = await oku("ppt/slides/slide1.xml");
    expect(kapak).toContain("7. sınıf, Fen Bilimleri");
    expect(kapak).toContain("Kuvvet ve Enerjiyi Keşfedelim");
    const ikinci = await oku("ppt/slides/slide2.xml");
    expect(ikinci).toContain("Güçlü çocuk çığlığı: İş nedir?");
    expect(ikinci).toContain("Ağır çantayı kim taşıdı?");
    // What is meant for the teacher only is not on the slide the students see.
    expect(ikinci).not.toContain("Görsel önerisi");
    expect(ikinci).not.toContain("Tabloyu birlikte okuyun");
    expect(ikinci).toContain("Calibri");

    // Slide 2 is the approved first plan slide; slide 3 is still a draft.
    const onayliNot = await oku("ppt/notesSlides/notesSlide2.xml");
    expect(onayliNot).toContain("Öğretmen notu: 6 dk. Tabloyu birlikte okuyun.");
    expect(onayliNot).toContain("Görsel önerisi: Görsel 1: yokuşta itilen araba");
    expect(onayliNot).not.toContain("(taslak)");
    const taslakNot = await oku("ppt/notesSlides/notesSlide3.xml");
    expect(taslakNot).toContain("(taslak) Öğretmen notu: 7 dk.");
  });

  it("süreyi ve pekiştirme etkinliğini konuşmacı notlarına, toplamı kapağa yazar", async () => {
    const sureli: Plan = {
      ...plan,
      slaytlar: plan.slaytlar.map((s, i) => ({
        ...s,
        ogretmenNotu: "Tabloyu birlikte okuyun.",
        sureDk: [5, 7, 8, 13, 7][i] ?? 8,
      })),
    };
    const ekler = [
      { id: "s1", yanilgi: "Enerji yok olur.", etkinlik: "Fren deneyi.", onayli: false, sureDk: 5 },
    ];
    expect(konusmaciNotu(sureli.slaytlar[3]!, true)).toBe(
      "Süre: 13 dk\nÖğretmen notu: Tabloyu birlikte okuyun.\nGörsel önerisi: Görsel 4: yokuşta itilen araba",
    );
    expect(ekNotlari(ekler)).toBe("(taslak) Pekiştirme etkinliği (5 dk): Fren deneyi.");

    const sunum = await planSunumu(sureli, bosOnay(), girdi, ekler);
    const veri = (await sunum.write({ outputType: "uint8array" })) as Uint8Array;
    const zip = await JSZip.loadAsync(veri);
    const oku = async (yol: string) => (await zip.file(yol)?.async("string")) ?? "";
    expect(await oku("ppt/slides/slide1.xml")).toContain("45 dk: 40 dk ders + 5 dk pekiştirme");
    expect(await oku("ppt/notesSlides/notesSlide2.xml")).toContain("Süre: 5 dk");
    const sonNot = await oku("ppt/notesSlides/notesSlide6.xml");
    expect(sonNot).toContain("Süre: 7 dk");
    expect(sonNot).toContain("Pekiştirme etkinliği (5 dk): Fren deneyi.");
    // Without activities the cover shows the lesson itself.
    const yalin = await planSunumu(sureli, bosOnay(), girdi);
    const yalinZip = await JSZip.loadAsync(
      (await yalin.write({ outputType: "uint8array" })) as Uint8Array,
    );
    expect(await yalinZip.file("ppt/slides/slide1.xml")?.async("string")).toContain(">40 dk<");
  });

  it("çizimler düzenlenebilir yerel şekillerdir; hesaplanan değerler ve cevaplar doğru yerde", async () => {
    const { matematikPlani } = await import("./ornek-plan");
    const { bosOnay } = await import("@/lib/plan-blocks");
    const sunum = await planSunumu(matematikPlani(), bosOnay(), {
      sinif: 7,
      konu: "Veri",
      sure: 40,
    });
    const { default: JSZip } = await import("jszip");
    const zip = await JSZip.loadAsync(
      (await sunum.write({ outputType: "arraybuffer" })) as ArrayBuffer,
    );
    const oku = async (yol: string) => (await zip.file(yol)?.async("string")) ?? "";
    const ornek = await oku("ppt/slides/slide4.xml");
    expect(ornek).toContain("Ortalama 30 dakika");
    expect(ornek).toContain("Ortanca 20 dakika");
    expect(ornek).toContain("roundRect");
    expect(Object.keys(zip.files).some((f) => /media\/.+\.(png|jpe?g|svg)$/.test(f))).toBe(false);
    // The practice slide hides the answers; the teacher finds them in the notes.
    const alistirma = await oku("ppt/slides/slide5.xml");
    expect(alistirma).toContain("Ortanca = ?");
    expect(alistirma).not.toMatch(/Ortanca 20|= 30/);
    expect(await oku("ppt/notesSlides/notesSlide5.xml")).toContain("= 30 dakika");
    expect(await oku("ppt/slides/slide6.xml")).toContain("Çıkış sorusu");
  });

  it("öneriden çizilen kartlar yerel şekildir; uygulamanın cevabı slaytta hiçbir yerde yok", async () => {
    const { matematikPlani } = await import("./ornek-plan");
    const p = matematikPlani();
    const { cizim: _a, ...ornek } = p.slaytlar[2]!;
    const { cizim: _b, ...uygulama } = p.slaytlar[3]!;
    p.slaytlar[0] = { ...p.slaytlar[0]!, gorsel: "Kitap ve saat." };
    p.slaytlar[2] = {
      ...ornek,
      maddeler: ["Beş günde 10, 12, 8, 15, 5 dakika okundu.", "Sıralı: 5, 8, 10, 12, 15."],
      gorsel: "10, 12, 8, 15, 5 yazılı beş renkli kart.",
      baslik: "Ortalama ve ortanca",
    };
    p.slaytlar[3] = {
      ...uygulama,
      maddeler: [
        "1. grup: 7, 9, 9, 10, 15 dakika. Ortalamayı ve ortancayı bul.",
        "2. grup: 8, 8, 8, 24 dakika. Ortalamayı ve ortancayı bul.",
        "Cevap: 12 ve 8",
      ],
    };
    const sunum = await planSunumu(p, bosOnay(), { sinif: 7, konu: "Veri", sure: 40 });
    const zip = await JSZip.loadAsync(
      (await sunum.write({ outputType: "arraybuffer" })) as ArrayBuffer,
    );
    const oku = async (yol: string) => (await zip.file(yol)?.async("string")) ?? "";
    const metinler = (xml: string) => [...xml.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((m) => m[1]);
    const tam = (l: (string | undefined)[], d: string) => l.filter((m) => m === d).length;

    // The worked example is finished: five sorted cards and both results.
    const uc = metinler(await oku("ppt/slides/slide4.xml"));
    expect(uc.filter((m) => /^\d+$/.test(m ?? ""))).toEqual(["5", "8", "10", "12", "15"]);
    expect(uc).toContain("50 ÷ 5 = 10 dakika");
    expect(uc).toContain("Ortanca 10 dakika");

    // The practice slide: nine cards as given, no answer in text, names or descriptions.
    const dortXml = await oku("ppt/slides/slide5.xml");
    const dort = metinler(dortXml);
    expect(dort.filter((m) => /^\d+$/.test(m ?? ""))).toHaveLength(9);
    expect(tam(dort, "24")).toBe(1);
    expect(dortXml).not.toMatch(/Cevap|÷|Ortalama 1|Ortanca \d|12 dakika/);
    const not = await oku("ppt/notesSlides/notesSlide5.xml");
    expect(not).toContain("= 12 dakika");
    expect(not).toContain("paylaşacaksanız notları silin");

    // The scene is drawn with shapes as well; no picture file is in the package.
    expect(await oku("ppt/slides/slide2.xml")).toContain("custGeom");
    expect(Object.keys(zip.files).some((f) => /media\/.+/.test(f))).toBe(false);
  });

  it("“aynı sayılar” sorusu: PPTX'te sıra korunur, notta iki grubun iki cevabı vardır", async () => {
    const { matematikPlani } = await import("./ornek-plan");
    const p = matematikPlani();
    const { cizim: _c, ...eski } = p.slaytlar[3]!;
    const sorular = [
      "7, 9, 9, 10, 15 sayılarının ortalaması kaçtır?",
      "Aynı sayıların ortancası hangisidir?",
      "8, 8, 8, 20 sayılarında ortalama ile ortanca nasıl değişir?",
    ];
    p.slaytlar[3] = { ...eski, maddeler: sorular };
    const sunum = await planSunumu(p, bosOnay(), { sinif: 7, konu: "Veri", sure: 40 });
    const zip = await JSZip.loadAsync(
      (await sunum.write({ outputType: "arraybuffer" })) as ArrayBuffer,
    );
    const oku = async (yol: string) => (await zip.file(yol)?.async("string")) ?? "";
    const yuz = await oku("ppt/slides/slide5.xml");
    const metinler = [...yuz.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((m) => m[1] ?? "");
    expect(metinler.filter((m) => sorular.includes(m))).toEqual(sorular);
    expect(yuz).not.toMatch(/÷|Ortanca \d|Ortalama \d/);
    const not = await oku("ppt/notesSlides/notesSlide5.xml");
    expect(not).toMatch(/1\. grup: [^<]*= 10 · ortanca: ortadaki değer 9/);
    expect(not).toMatch(/2\. grup: [^<]*= 11 · ortanca: [^<]*= 8/);
  });
});
