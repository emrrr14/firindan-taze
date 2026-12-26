import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CizimSvg } from "@/components/plan/CizimSvg";
import { SlaytYuzu } from "@/components/plan/SlaytYuzu";
import { COZULMUS, SORULAN, VERILEN, YANITLANMIS } from "@/lib/cizim-durum";
import {
  cevapAnahtari,
  cizimAciklamasi,
  istatistik,
  ortalamaIslemi,
  ortancaIslemi,
  sayiYaz,
  ucDegerCumlesi,
} from "@/lib/cizim-hesap";
import { cizimMetni, cizimOku } from "@/lib/cizim-metin";
import {
  CIZIM_ADLARI,
  CIZIM_JSON_SEMASI,
  CizimSema,
  SIMGELER,
  SlaytCizimiSema,
  type Cizim,
} from "@/lib/cizim-schema";
import { TUVAL, cizimiYerlestir, darTuval, eksen } from "@/lib/cizim-yerlesim";
import { metinEni, satirlaraBol, sigdir } from "@/lib/metin-olcu";
import { slaytDuzeni, varsayilanDurum } from "@/lib/slayt-duzeni";
import { ENERJI_CIZIMI, OKUMA_CIZIMI, matematikPlani } from "./ornek-plan";

describe("istatistik", () => {
  it("2, 4, 6, 8, 100: toplam 120, ortalama 24, ortanca 6", () => {
    const i = istatistik([100, 4, 2, 8, 6]);
    expect([i.toplam, i.ortalama, i.ortanca]).toEqual([120, 24, 6]);
    expect(i.ucDegerler.map((k) => i.sirali[k])).toEqual([100]);
  });
  it("10, 15, 25, 70: toplam 120, ortalama 30, ortanca 20 (çift sayıda veri)", () => {
    const i = istatistik([10, 15, 25, 70]);
    expect([i.toplam, i.ortalama, i.ortanca]).toEqual([120, 30, 20]);
    expect(i.ortadakiler).toEqual([1, 2]);
    expect(ortancaIslemi(i)).toBe("(15 + 25) ÷ 2 = 20");
  });
  it("10, 15, 20, 25, 80: ortalama 30, ortanca 20, uç değer 80", () => {
    const i = istatistik([10, 15, 20, 25, 80]);
    expect(ortalamaIslemi(i)).toBe("(10 + 15 + 20 + 25 + 80) ÷ 5 = 30");
    expect(i.ortanca).toBe(20);
    expect(ucDegerCumlesi(i)).toContain("(80) ortalamayı yukarı");
  });
  it("ikili kesir gürültüsü yok, devirli sonuç ≈ ile yazılır", () => {
    expect(istatistik([0.1, 0.2, 0.3]).toplam).toBe(0.6);
    expect(ortalamaIslemi(istatistik([1, 1, 2]))).toBe("(1 + 1 + 2) ÷ 3 ≈ 1,33");
    expect(sayiYaz(-1250.5)).toBe("−1.250,5");
  });
  it("eşit değerlerde uç değer aranmaz", () => {
    expect(istatistik([5, 5, 5, 5, 9]).ucDegerler).toEqual([]);
  });
});

const HEPSI: Cizim[] = [
  OKUMA_CIZIMI,
  ENERJI_CIZIMI,
  { ...OKUMA_CIZIMI, degerler: [1e6, -1e6, 3, 3, 3, 4, 5, 6, 7, 8, 9, 10] },
  { tur: "sayi_dogrusu", baslik: "Sıcaklık", birim: "°C", degerler: [-7, -3, 0, 1.5, 2, 4] },
  { tur: "sayi_dogrusu", baslik: "Aynı", birim: "", degerler: [5, 5] },
  {
    tur: "sutun",
    baslik: "Kitaplar",
    birim: "kitap",
    ogeler: [
      { ad: "Pazartesi", deger: 0 },
      { ad: "Karşılaştırılabilirlik", deger: 0 },
    ],
  },
  {
    tur: "kesir",
    baslik: "Kesirler",
    kesirler: [
      { pay: 3, payda: 4 },
      { pay: 0, payda: 12 },
    ],
  },
  {
    ...ENERJI_CIZIMI,
    dongu: true,
    adimlar: SIMGELER.slice(1, 6).map((simge) => ({ ad: simge, simge })),
  },
  {
    tur: "karsilastirma",
    baslik: "Kütle ve ağırlık",
    sol: "Kütle",
    sag: "Ağırlık",
    satirlar: Array.from({ length: 4 }, () => ({
      ozellik: "Neyle ölçülür?",
      sol: "Eşit kollu terazi ile laboratuvarda dikkatlice ölçülür ve kaydedilir",
      sag: "Dinamometre",
    })),
  },
  {
    tur: "zaman",
    baslik: "Cumhuriyet",
    olaylar: [
      { zaman: "1920", olay: "TBMM açıldı." },
      { zaman: "1923", olay: "Cumhuriyet ilan edildi." },
    ],
  },
];

describe("çizim yerleşimi", () => {
  it.each(HEPSI.map((c, i) => [`${i} ${c.tur}`, c] as const))(
    "%s: her şekil tuvalin içinde, her sayı sonlu, yazılar kutusuna sığar",
    (_, c) => {
      for (const tuval of [TUVAL.genis, darTuval(c)]) {
        for (const cevapsiz of [false, true]) {
          const { sekiller } = cizimiYerlestir(c, tuval, cevapsiz);
          expect(sekiller.length).toBeGreaterThan(2);
          expect(JSON.stringify(sekiller)).not.toMatch(/null|NaN/);
          for (const s of sekiller) {
            if (s.t === "yazi" || s.t === "kutu") {
              expect(s.x).toBeGreaterThanOrEqual(-1);
              expect(s.x + s.w).toBeLessThanOrEqual(tuval.en + 1);
              expect(s.y).toBeGreaterThanOrEqual(-1);
              expect(s.y + s.h).toBeLessThanOrEqual(tuval.boy + 1);
            }
            if (s.t === "yazi") {
              // Two pixels of slack: line height includes the space around the letters.
              expect(s.satirlar.length * s.punto * 1.1).toBeLessThanOrEqual(s.h + 2);
            }
          }
        }
      }
    },
  );
  it.each(HEPSI.map((c, i) => [`${i} ${c.tur}`, c] as const))(
    "%s: slaydın geniş alanında her adımda taşmaz",
    (_, c) => {
      const adimli = { ...VERILEN, gorunen: 1 };
      const sirala = { ...SORULAN, siralat: true, boyat: true };
      for (const tuval of [
        { en: 888, boy: 376 },
        { en: 888, boy: 300 },
        { en: 888, boy: 252 },
        { en: 528, boy: 376 },
      ]) {
        for (const durum of [
          COZULMUS,
          VERILEN,
          YANITLANMIS,
          adimli,
          sirala,
          { ...COZULMUS, daire: true },
        ]) {
          const { sekiller } = cizimiYerlestir(c, tuval, durum);
          expect(JSON.stringify(sekiller)).not.toMatch(/null|NaN/);
          for (const s of sekiller) {
            if (s.t !== "yazi" && s.t !== "kutu") continue;
            expect(s.x).toBeGreaterThanOrEqual(-1);
            expect(s.x + s.w).toBeLessThanOrEqual(tuval.en + 1);
            expect(s.y).toBeGreaterThanOrEqual(-1);
            expect(s.y + s.h).toBeLessThanOrEqual(tuval.boy + 1);
            if (s.t === "yazi") {
              expect(s.satirlar.length * s.punto * 1.1).toBeLessThanOrEqual(s.h + 2);
            }
          }
        }
      }
    },
  );
  it("alıştırmada cevap görünmez: sıra, ortalama ve ortanca yok", () => {
    const c: Cizim = { ...OKUMA_CIZIMI, degerler: [15, 70, 10, 25] };
    const yazilar = cizimiYerlestir(c, TUVAL.genis, true).sekiller.flatMap((s) =>
      s.t === "yazi" ? [s.metin] : [],
    );
    expect(yazilar.slice(2, 6)).toEqual(["15", "70", "10", "25"]);
    expect(yazilar).toContain("Ortalama = ?");
    expect(yazilar.join(" ")).not.toMatch(/30|20/);
    expect(cizimAciklamasi(c, true)).not.toMatch(/30|20/);
    expect(cevapAnahtari(c)).toContain("= 30 dakika");
    expect(cevapAnahtari(c)).toContain("= 20 dakika");
  });
  it("eksen değerleri kapsar", () => {
    const e = eksen([10, 80]);
    expect(e.bas).toBeLessThanOrEqual(10);
    expect(e.son).toBeGreaterThanOrEqual(80);
  });
});

describe("çizim şeması", () => {
  it("bilinmeyen tür, kod ve bozuk veri çizimsiz slayta düşer", () => {
    for (const kotu of [
      { tur: "uc_boyutlu", html: "<script>alert(1)</script>" },
      { ...OKUMA_CIZIMI, degerler: [1, "2", 3] },
      { ...OKUMA_CIZIMI, degerler: [1, 2] },
      { ...OKUMA_CIZIMI, degerler: [1, 2, Infinity] },
      { tur: "kesir", baslik: "x", kesirler: [{ pay: 5, payda: 4 }] },
      "metin",
      42,
    ]) {
      expect(SlaytCizimiSema.parse(kotu)).toBeNull();
    }
    expect(SlaytCizimiSema.parse(undefined)).toBeUndefined();
  });
  it("modele verilen şema her türü ve strict kuralını taşır", () => {
    const secenekler = CIZIM_JSON_SEMASI["anyOf"] as Record<string, unknown>[];
    // Null and one entry for every kind the app can draw.
    expect(secenekler).toHaveLength(1 + Object.keys(CIZIM_ADLARI).length);
    for (const s of secenekler.slice(1)) {
      expect(s["additionalProperties"]).toBe(false);
      expect(s["required"]).toEqual(Object.keys(s["properties"] as object));
    }
  });
  it.each(HEPSI.map((c, i) => [`${i} ${c.tur}`, c] as const))(
    "%s: metne çevrilip geri okununca aynı kalır",
    (_, c) => {
      expect(CizimSema.safeParse(c).success).toBe(true);
      const geri = cizimOku(cizimMetni(c), c);
      expect(geri && cizimAciklamasi(geri)).toBe(cizimAciklamasi(c));
    },
  );
  it("okunamayan düzenleme reddedilir, tahmin edilmez", () => {
    expect(cizimOku("10; on beş; 20", OKUMA_CIZIMI)).toBeNull();
    expect(cizimOku("10; 20", OKUMA_CIZIMI)).toBeNull();
    expect(cizimOku("7,5; 1.250; 3", OKUMA_CIZIMI)).toMatchObject({ degerler: [7.5, 1250, 3] });
    expect(cizimOku("10, 15, 20", OKUMA_CIZIMI)).toMatchObject({ degerler: [10, 15, 20] });
  });
});

describe("slayt yüzü", () => {
  const plan = matematikPlani();
  it("öğretmen notu, süre ve görsel önerisi yüzde yok; çizim açıklamasıyla var", () => {
    const { container } = render(
      <SlaytYuzu slayt={plan.slaytlar[2]!} sira={2} toplam={5} sunumda />,
    );
    expect(screen.getByRole("heading", { name: "Okuma süreleri" })).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/tahmin alın|Tahta çizimi|8 dk/);
    expect(container.querySelector("svg[role=img]")?.getAttribute("aria-label")).toContain(
      "Aritmetik ortalama 30 dakika",
    );
  });
  it("son slaytta çıkış sorusu kendi panelinde", () => {
    const d = slaytDuzeni(plan.slaytlar[4]!, 4);
    expect(d.cikisSorusu).toBe("80 çıkarsa hangisi daha çok değişir?");
    expect(d.maddeler).toHaveLength(1);
  });
  it("çizilecek verisi olmayan eski slayt metin düzeniyle gösterilir", () => {
    // A slide with data now gets its drawing by itself (gorsel-cozum.test.tsx).
    const { cizim: _c, ...ilk } = plan.slaytlar[2]!;
    const eski = { ...ilk, maddeler: ["Süreler farklı.", "Neden farklı olduğunu konuşalım."] };
    const { container } = render(<SlaytYuzu slayt={eski} sira={2} toplam={5} />);
    expect(container.querySelector(".slayt-cizim")).toBeNull();
    expect(container.textContent).toContain("Neden farklı olduğunu konuşalım.");
  });
  // Until 2026.12.26-9 the first and the last slide could not carry a drawing at all; the
  // teacher's suggestion for them was lost. The question still comes first, unanswered.
  it("ilk slayta konan çizim gösterilir, sonucu kapalı kalır", () => {
    const d = slaytDuzeni({ ...plan.slaytlar[0]!, cizim: OKUMA_CIZIMI }, 0);
    expect(d.cizim?.tur).toBe("sayi_dagilimi");
    expect(varsayilanDurum(d)).toMatchObject({ ortalama: false, ortanca: false, sonuc: false });
  });
  it("uzun metin çizimin yanına sıkıştırılmaz: slaytın tamamını alır", () => {
    const uzun = Array.from({ length: 4 }, () => "Çok uzun bir açıklama ".repeat(15).trim());
    const d = slaytDuzeni({ ...plan.slaytlar[2]!, maddeler: uzun }, 2);
    expect(d.cizim).toBeNull();
    expect(d.maddePunto).toBeGreaterThanOrEqual(14);
  });
  it("çizim metni işaretleme olarak yorumlanmaz", () => {
    const { container } = render(
      <CizimSvg cizim={{ ...ENERJI_CIZIMI, baslik: "<img src=x onerror=alert(1)>" }} />,
    );
    expect(container.querySelector("img")).toBeNull();
  });
});

describe("metin ölçüsü", () => {
  it("sığan en büyük boyu seçer, uzun sözcüğü taşırmaz", () => {
    expect(sigdir("Kısa", { en: 500, boy: 60 }, 40, 12).punto).toBe(40);
    for (const s of satirlaraBol("Karşılaştırılabilirliklerindenmişçesine", 20, 120)) {
      expect(metinEni(s) * 20).toBeLessThanOrEqual(120);
    }
  });
});
