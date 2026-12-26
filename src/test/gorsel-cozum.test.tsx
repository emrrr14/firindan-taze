import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { SlaytYuzu } from "@/components/plan/SlaytYuzu";
import { cizimAciklamasi } from "@/lib/cizim-hesap";
import type { Cizim } from "@/lib/cizim-schema";
import {
  cevapMaddesi,
  gorselAciklamasi,
  kapsananMaddeler,
  maddeKosulu,
  slaytGorseli,
  veriGruplari,
} from "@/lib/gorsel-cozum";
import { sayiGruplari } from "@/lib/ifade-denetimi";
import {
  alanlariUygula,
  blokAlanlari,
  bosOnay,
  cevapNotu,
  gorselSecenekleri,
  gorseliAyarla,
  planMetni,
  yamaUygula,
} from "@/lib/plan-blocks";
import { planDenetle, planOnar } from "@/lib/plan-denetim";
import { kaydiOku } from "./gorsel-kayit";
import { GevsekPlanSema, type Plan, type Slayt, type Yama } from "@/lib/plan-schema";
import { slaytDuzeni } from "@/lib/slayt-duzeni";
import { matematikPlani } from "./ornek-plan";

afterEach(cleanup);

/** A slide of an older record: no `cizim` key at all. */
const slayt = (maddeler: string[], gorsel = "", ek: Partial<Slayt> = {}): Slayt => ({
  baslik: "Başlık",
  maddeler,
  gorsel,
  ogretmenNotu: "Not.",
  sureDk: 8,
  ...ek,
});
const cizimi = (s: Slayt, sira = 2): Cizim | undefined => slaytGorseli(s, sira).cizimler[0]?.cizim;
const degerler = (s: Slayt, sira = 2) =>
  slaytGorseli(s, sira).cizimler.map((c) =>
    c.cizim.tur === "sayi_dagilimi" ? c.cizim.degerler : [],
  );
const kartlar = (s: Slayt, sira: number) => {
  const { container } = render(<SlaytYuzu slayt={s} sira={sira} toplam={5} />);
  const l = [...container.querySelectorAll(".cizim-genis")].map((svg) =>
    [...svg.querySelectorAll("[data-kart] text")].map((t) => t.textContent),
  );
  cleanup();
  return l;
};

const OKUMA = slayt(
  [
    "Beş günde 10, 12, 8, 15, 5 dakika okundu.",
    "Küçükten büyüğe: 5, 8, 10, 12, 15.",
    "Ortanca 10 dakikadır.",
    "Ortalama 50 ÷ 5 = 10 dakikadır.",
  ],
  "10, 12, 8, 15, 5 yazılı beş renkli kart.",
);
const IKI_GRUP = slayt(
  [
    "1. grup: 7, 9, 9, 10, 15 dakika. Ortalamayı ve ortancayı bul.",
    "2. grup: 8, 8, 8, 20 dakika. Ortalamayı ve ortancayı bul.",
  ],
  "İki grubun sayılarını gösteren iki kart sırası.",
);

describe("sayı grupları", () => {
  it("birim, ondalık, eksi ve bağlaçla yazılan listeleri okur", () => {
    const oku = (m: string) => sayiGruplari(m).map((g) => [g.degerler, g.birim]);
    expect(oku("10, 12, 8 ve 5 dakika okundu.")).toEqual([[[10, 12, 8, 5], "dakika"]]);
    expect(oku("10 dk, 14 dk, 16 dk")).toEqual([[[10, 14, 16], "dakika"]]);
    expect(oku("7,5; 1.250; 3 kg")).toEqual([[[7.5, 1250, 3], "kg"]]);
    expect(oku("Sıcaklıklar −3, 0, 4 °C oldu.")).toEqual([[[-3, 0, 4], "°C"]]);
    expect(oku("8, 8, 8, 20 puan")).toEqual([[[8, 8, 8, 20], "puan"]]);
  });
  it("sınıf, soru numarası, kesir ve yıl veri sayılmaz", () => {
    expect(sayiGruplari("3, 4 ve 5. sınıf öğrencileri")).toEqual([]);
    expect(sayiGruplari("1, 2 ve 3 numaralı kutular")).toEqual([]);
    expect(sayiGruplari("1/3, 1/4 ve 1/5 kesirleri")).toEqual([]);
    expect(veriGruplari(["1919, 1920, 1922 ve 1923 yılları"])).toEqual([]);
  });
  it("sıralı yineleme aynı gruptur; tekrar sayısı farklıysa ayrı gruptur", () => {
    expect(veriGruplari(OKUMA.maddeler)).toHaveLength(1);
    expect(veriGruplari(["8, 8, 8, 20", "8, 8, 20, 20"])).toHaveLength(2);
  });
});

describe("eski kayıtta öneri kendiliğinden çizilir", () => {
  it("beş kart: sıralı liste ikinci grup sayılmaz, sonuçlar veri sanılmaz", () => {
    const g = slaytGorseli(OKUMA, 2);
    expect(g.kaynak).toBe("metin");
    expect(degerler(OKUMA)).toEqual([[10, 12, 8, 15, 5]]);
    expect(cizimi(OKUMA)).toMatchObject({ birim: "dakika", ortalama: true, ortanca: true });
    // Exactly five cards, in one drawing.
    expect(kartlar(OKUMA, 2).map((l) => l.length)).toEqual([5]);
  });
  it("iki veri grubu iki ayrı çizimdir ve kendi sorusuna bağlıdır", () => {
    const g = slaytGorseli(IKI_GRUP, 3);
    expect(degerler(IKI_GRUP, 3)).toEqual([
      [7, 9, 9, 10, 15],
      [8, 8, 8, 20],
    ]);
    expect(g.cizimler.map((c) => c.madde)).toEqual([0, 1]);
    expect(kartlar(IKI_GRUP, 3)).toEqual([
      ["7", "9", "9", "10", "15"],
      ["8", "8", "8", "20"],
    ]);
    expect(cevapNotu(IKI_GRUP, 3)).toMatch(/1\. grup: .*= 10 dakika.*9 dakika/);
    expect(cevapNotu(IKI_GRUP, 3)).toMatch(/2\. grup: .*= 11 dakika.*= 8 dakika/);
  });
  it.each<[string, Slayt, number, object]>([
    [
      "sayı doğrusu",
      slayt(["Sıcaklıklar −3, 0 ve 4 °C ölçüldü."], "Sayı doğrusu üzerinde üç nokta."),
      2,
      { tur: "sayi_dogrusu", degerler: [-3, 0, 4], birim: "°C" },
    ],
    [
      "kesir",
      slayt(["Pizzanın 1/3'ü ile 1/4'ünü karşılaştır."], "Aynı büyüklükte iki pizza."),
      2,
      {
        tur: "kesir",
        kesirler: [
          { pay: 1, payda: 3 },
          { pay: 1, payda: 4 },
        ],
      },
    ],
    [
      "sütun",
      slayt(["Elma: 5, armut: 8 ve muz: 3"], "Meyve sayılarını gösteren sütun grafiği."),
      2,
      {
        tur: "sutun",
        ogeler: [
          { ad: "Elma", deger: 5 },
          { ad: "Armut", deger: 8 },
          { ad: "Muz", deger: 3 },
        ],
      },
    ],
    [
      "su döngüsü",
      slayt(
        ["Buharlaşma, yoğuşma, yağış ve birikme birbirini izler."],
        "Su döngüsünün oklu şeması.",
      ),
      1,
      {
        tur: "akis",
        dongu: true,
        adimlar: ["Buharlaşma", "Yoğuşma", "Yağış", "Birikme"].map((ad) =>
          expect.objectContaining({ ad }),
        ),
      },
    ],
    [
      "tarih sırası",
      slayt(
        ["1923: Cumhuriyet ilan edildi.", "1919: Mustafa Kemal Samsun'a çıktı."],
        "Zaman çizelgesi.",
      ),
      2,
      { tur: "zaman", olaylar: [{ zaman: "1919" }, { zaman: "1923" }] },
    ],
    [
      "iki kavram",
      slayt(
        ["Gerçek anlam: Akla ilk gelen anlam.", "Mecaz anlam: Sonradan kazanılan anlam."],
        "İki kavramı karşılaştıran tablo.",
      ),
      1,
      { tur: "karsilastirma", sol: "Gerçek anlam", sag: "Mecaz anlam" },
    ],
  ])("%s", (_, s, sira, beklenen) => {
    expect(cizimi(s, sira)).toMatchObject(beklenen);
  });
  it("enerji dönüşümü metindeki sırasıyla akışa döner; sıra belli değilse çizilmez", () => {
    const maddeler = [
      "Yukarıdaki topun potansiyel enerjisi vardır.",
      "Düşerken kinetik enerjiye dönüşür.",
      "Yere çarpınca bir bölümü ısı ve sese dönüşür.",
    ];
    expect(cizimi(slayt(maddeler, "Enerji akışını gösteren oklar."))).toMatchObject({
      tur: "akis",
      dongu: false,
      adimlar: [{ ad: "Potansiyel enerji" }, { ad: "Kinetik enerji" }, { ad: "Isı ve ses" }],
    });
    const belirsiz = ["Hareketli cismin kinetik enerjisi vardır.", "Isı ve ses de enerjidir."];
    expect(cizimi(slayt(belirsiz, "Enerji akışını gösteren oklar."))).toBeUndefined();
  });
  it("çizilemeyen öneri uydurma veri üretmez, nedeni öğretmene söylenir", () => {
    const s = slayt(["Neden böyle oldu?", "Arkadaşınla konuş."], "Sınıfın bugünkü ruh hâli.");
    expect(slaytGorseli(s, 2)).toMatchObject({ cizimler: [], motifler: [], kaynak: "yok" });
    expect(gorselAciklamasi(s, 2)).toContain("otomatik çizilemedi");
    expect(slaytDuzeni(s, 2).bolgeler).toHaveLength(1);
  });
  it("fotoğraf önerisinin şematik karşılığı öğretmene açıklanır", () => {
    const s = slayt(["Süreler neden farklı?"], "Kitap ve saat fotoğrafı.");
    expect(slaytGorseli(s, 0).motifler).toEqual(["kitap", "saat"]);
    expect(gorselAciklamasi(s, 0)).toBe(
      "Fotoğraf yerine sade bir çizim gösteriliyor: kitap ve saat.",
    );
  });
  it("sınıf düzeyi, süre ve slayt numarası çizime karışmaz", () => {
    const s = slayt(
      ["7. sınıf öğrencileri 40 dakikalık derste 3 soru çözdü.", "Sonucu 2 cümleyle yaz."],
      "Renkli kartlar.",
      { baslik: "3. slayt" },
    );
    expect(cizimi(s)).toBeUndefined();
  });
});

describe("önceki veri grubuna dönen sorular", () => {
  const RAPOR = [
    "7, 9, 9, 10, 15 sayılarının ortalaması kaçtır?",
    "Aynı sayıların ortancası hangisidir?",
    "8, 8, 8, 20 sayılarında ortalama ile ortanca nasıl değişir?",
  ];
  const veri = (degerler: number[], ortalama = true, ortanca = false): Cizim => ({
    tur: "sayi_dagilimi",
    baslik: "Sayılar",
    birim: "",
    degerler,
    ortalama,
    ortanca,
  });
  const sirasi = (s: Slayt) =>
    slaytDuzeni(s, 3).bolgeler.flatMap((b) =>
      b.t === "metin"
        ? b.maddeler.map((m) => m.metin)
        : b.t === "cizim" && b.cizim.tur === "sayi_dagilimi"
          ? [b.cizim.degerler.join(" ")]
          : [],
    );
  const istenen = (s: Slayt) =>
    slaytGorseli(s, 3).cizimler.map((c) =>
      c.cizim.tur === "sayi_dagilimi" ? [c.cizim.ortalama, c.cizim.ortanca] : [],
    );

  it.each<[string, Partial<Slayt>]>([
    ["çizimsiz eski kayıt", {}],
    ["planla gelen tek çizim", { cizim: veri([7, 9, 9, 10, 15]) }],
    [
      "elle düzenlenmiş iki çizim",
      {
        gorselTercihi: "elle",
        cizim: veri([7, 9, 9, 10, 15]),
        ikinciCizim: veri([8, 8, 8, 20], true, true),
      },
    ],
  ])("%s: soru sırası korunur, iki grubun iki cevabı da vardır", (_, ek) => {
    const s = slayt(RAPOR, "İki sayı grubu.", ek);
    const once = JSON.stringify(s);
    expect(sirasi(s)).toEqual([RAPOR[0], RAPOR[1], "7 9 9 10 15", RAPOR[2], "8 8 8 20"]);
    const y = slaytDuzeni(s, 3).bolgeler.map((b) => b.kutu.y);
    expect(y).toEqual([...y].sort((a, b) => a - b));
    const [ilk, ikinci] = (cevapNotu(s, 3) ?? "").split("\n");
    expect(ilk).toMatch(/ortalama: .* = 10 · ortanca: .* 9$/);
    expect(ikinci).toMatch(/ortalama: .* = 11 · ortanca: .* = 8$/);
    // The class sees the questions in order and no answer.
    const { container } = render(<SlaytYuzu slayt={s} sira={3} toplam={5} />);
    expect([...container.querySelectorAll("li")].map((l) => l.textContent)).toEqual(RAPOR);
    expect(container.innerHTML).not.toMatch(/÷|Ortanca 9|sıralı/iu);
    expect(JSON.stringify(s)).toBe(once);
  });
  it.each([
    "Bu verilerin ortancası kaçtır?",
    "Bu grubun ortancasını bul.",
    "Bu sayıların ortancası nedir?",
    "Ortancası kaçtır?",
    "Peki ortancası kaç olur?",
  ])("“%s” önceki gruba bağlanır", (soru) => {
    const s = slayt([
      "4, 6, 8, 10 sayılarının ortalaması kaçtır?",
      soru,
      "3, 5, 7 sayılarını topla.",
    ]);
    expect(sirasi(s)[1]).toBe(soru);
    expect(istenen(s)[0]).toEqual([true, true]);
  });
  it("yalnızca bir gruba sorulan, öteki gruba eklenmez", () => {
    const s = slayt([
      "4, 6, 8, 10 sayılarının ortalaması kaçtır?",
      "3, 5, 7 sayılarının ortalaması kaçtır?",
      "Bu sayıların ortancası kaçtır?",
    ]);
    expect(istenen(s)).toEqual([
      [true, false],
      [true, true],
    ]);
  });
  it("adıyla anılan gruba dönülür; bütün grupları soran madde yerinde kalır", () => {
    const maddeler = [
      "1. grup: 4, 6, 8, 10. Ortalamayı bul.",
      "2. grup: 3, 5, 7. Ortalamayı bul.",
      "1. grubun ortancası kaçtır?",
    ];
    expect(istenen(slayt(maddeler))).toEqual([
      [true, true],
      [true, false],
    ]);
    const hepsi = [...maddeler.slice(0, 2), "Hangi grupta ortanca daha büyüktür?"];
    expect(istenen(slayt(hepsi))).toEqual([
      [true, true],
      [true, true],
    ]);
    expect(sirasi(slayt(hepsi)).filter((m) => hepsi.includes(m))).toEqual(hepsi);
  });
});

describe("öğretmenin kararı", () => {
  const plan = (): Plan => {
    const p = matematikPlani();
    p.slaytlar[2] = OKUMA;
    p.slaytlar[3] = IKI_GRUP;
    return p;
  };
  const onayli = { ...bosOnay(), slayt3: true, slayt4: true };

  it("kaldırılan görsel yeniden üretmede geri gelmez, “otomatiğe dön” geri getirir", () => {
    const k = gorseliAyarla(plan(), onayli, "slayt3", "kapali");
    expect(k.onay.slayt3).toBe(false);
    expect(cizimi(k.plan.slaytlar[2]!)).toBeUndefined();
    const yama: Yama = {
      slayt: { ...OKUMA, ogretmenNotu: "Yeni.", sureDk: 5, cizim: null },
    };
    const yeni = yamaUygula(k.plan, "slayt3", yama);
    expect(cizimi(yeni.slaytlar[2]!)).toBeUndefined();
    expect(gorselSecenekleri(yeni.slaytlar[2]!, 2).otomatigeDonebilir).toBe(true);
    const geri = gorseliAyarla(yeni, k.onay, "slayt3", "otomatik");
    expect(degerler(geri.plan.slaytlar[2]!)).toEqual([[10, 12, 8, 15, 5]]);
  });
  it("eski kayıttaki null'a dokunulmaz, ama seçenek sunulur", () => {
    const s = { ...OKUMA, cizim: null };
    expect(slaytGorseli(s, 2).kaynak).toBe("belirsiz");
    expect(cizimi(s)).toBeUndefined();
    expect(gorselSecenekleri(s, 2)).toEqual({ kaldirilabilir: false, otomatigeDonebilir: true });
    expect(gorselAciklamasi(s, 2)).toContain("otomatik görsel oluşturabilirsiniz");
  });
  it("yeni plan bu belirsizliği taşımaz", () => {
    const p = planOnar(
      { ...plan(), slaytlar: plan().slaytlar.map((s) => ({ ...s, cizim: null })) },
      "Okuma süreleri",
    );
    expect(p.slaytlar.every((s) => s.cizim !== null)).toBe(true);
    expect(degerler(p.slaytlar[3]!, 3)).toHaveLength(2);
  });
  it("elle düzenlenen çizim, metin değişse de aynı kalır ve uyuşmazlık söylenir", () => {
    const p = plan();
    const alanlar = blokAlanlari(p, "slayt3").map((a) => a.deger);
    alanlar[alanlar.length - 1] = "10; 12; 8; 15; 6";
    const elle = alanlariUygula(p, "slayt3", alanlar);
    expect(elle.slaytlar[2]).toMatchObject({ gorselTercihi: "elle" });
    expect(degerler(elle.slaytlar[2]!)).toEqual([[10, 12, 8, 15, 6]]);
    const uyari = planDenetle(elle, "Okuma süreleri").find((u) => u.kod === "cizim-veri");
    expect(uyari?.mesaj).toContain("Yalnızca çizim verisinde: 6.");
    expect(uyari?.mesaj).toContain("Yalnızca maddelerde: 5.");
    // Another edit of the text, and a new version of the section, leave the drawing alone.
    const d2 = blokAlanlari(elle, "slayt3").map((a) => a.deger);
    d2[1] = "Beş günde 1, 2, 3, 4, 5 dakika okundu.";
    const sonra = alanlariUygula(elle, "slayt3", d2);
    expect(degerler(sonra.slaytlar[2]!)).toEqual([[10, 12, 8, 15, 6]]);
    const yama: Yama = { slayt: { ...OKUMA, ogretmenNotu: "", sureDk: 5, cizim: null } };
    expect(degerler(yamaUygula(sonra, "slayt3", yama).slaytlar[2]!)).toEqual([[10, 12, 8, 15, 6]]);
  });
  it("20, 24 olunca ortalama 12, ortanca 8; kayıttan sonra da öyle", () => {
    const p = plan();
    const d = blokAlanlari(p, "slayt4").map((a) => a.deger);
    d[2] = (d[2] ?? "").replace("20", "24");
    const yeni = alanlariUygula(p, "slayt4", d);
    const geri = kaydiOku(yeni);
    expect(degerler(geri.slaytlar[3]!, 3)[1]).toEqual([8, 8, 8, 24]);
    expect(cevapNotu(geri.slaytlar[3]!, 3)).toMatch(/2\. grup: .*= 12 dakika.*= 8 dakika/);
    expect(kartlar(geri.slaytlar[3]!, 3)[1]).toEqual(["8", "8", "8", "24"]);
  });
  it("planla gelen çizim, metin değişince metni izler", () => {
    const p = matematikPlani();
    const d = blokAlanlari(p, "slayt3").map((a) => a.deger);
    d[1] = "10, 15, 20, 25 ve 90 dakika.";
    const yeni = alanlariUygula(p, "slayt3", d);
    expect(degerler(yeni.slaytlar[2]!)).toEqual([[10, 15, 20, 25, 90]]);
    expect(yeni.slaytlar[2]?.gorselTercihi).toBeUndefined();
  });
  it("okumak kaydı ve onayı değiştirmez; yeni alanlar kayıtta korunur", () => {
    const p = plan();
    const once = JSON.stringify(p);
    p.slaytlar.forEach((s, i) => slaytDuzeni(s, i));
    planMetni(p, onayli, { sinif: 7, konu: "x", sure: 40 });
    expect(JSON.stringify(p)).toBe(once);
    const elle = {
      ...p,
      slaytlar: p.slaytlar.map((s) => ({ ...s, gorselTercihi: "kapali" as const })),
    };
    expect(GevsekPlanSema.parse(elle).slaytlar[0]?.gorselTercihi).toBe("kapali");
    const bozuk = { ...p, slaytlar: p.slaytlar.map((s) => ({ ...s, gorselTercihi: "x" })) };
    expect(GevsekPlanSema.parse(bozuk).slaytlar[0]?.gorselTercihi).toBeUndefined();
  });
});

describe("planla gelen çizim denetlenir", () => {
  const veri = (ek: object): Cizim => ({
    tur: "sayi_dagilimi",
    baslik: "Süreler",
    birim: "dakika",
    degerler: [10, 12, 8, 15, 5],
    ortalama: true,
    ortanca: true,
    ...ek,
  });
  it("çelişen veri sınıfa gösterilmez, hangi değerin uymadığı söylenir", () => {
    const s = { ...OKUMA, cizim: veri({ degerler: [10, 12, 8, 15, 7] }) };
    expect(degerler(s)).toEqual([[10, 12, 8, 15, 5]]);
    expect(gorselAciklamasi(s, 2)).toContain("Yalnızca çizim verisinde: 7.");
  });
  it("yanlış birim düzeltilir ve söylenir", () => {
    const s = { ...OKUMA, cizim: veri({ birim: "sayfa" }) };
    expect(cizimi(s)).toMatchObject({ birim: "dakika" });
    expect(gorselAciklamasi(s, 2)).toContain("birim sayfa, maddelerde dakika");
  });
  it("eski kaydın çizimi söylemese de slaytta sorulan ortalama ve ortanca cevapta vardır", () => {
    const s = slayt(
      ["Süreler 10, 14, 16, 20 ve 30 dakikadır.", "Aritmetik ortalamayı bul.", "Ortancayı bul."],
      "Beş kutu.",
      { cizim: veri({ degerler: [10, 14, 16, 20, 30], ortalama: false, ortanca: false }) },
    );
    expect(cevapNotu(s, 3)).toMatch(/= 18 dakika.*16 dakika/);
    expect(cizimi(s, 3)).toMatchObject({ ortalama: true, ortanca: true });
  });
  // The next three come from a real plan of 26 December 2026.
  it("modelin not alanına yazdığı form cümlesi sınıfa gösterilmez, gerçek not kalır", () => {
    const s = (not: string) => ({ ...OKUMA, cizim: veri({ not }) });
    expect(cizimi(s("Bu alan şema şemasına göre kullanılacaktır."))?.not).toBeNull();
    expect(cizimi(s("Süreler birbirine yakın."))?.not).toBe("Süreler birbirine yakın.");
  });
  it("iki grubun toplamını gösteren sütun yerine iki kart sırası çizilir", () => {
    const s = slayt(
      [
        "1. grup: 8, 6, 10, 12, 4 dakikalık okuma süreleri.",
        "2. grup: 7, 14, 9, 11, 9 dakikalık okuma süreleri.",
        "Hangi grupta aritmetik ortalama daha büyüktür, hangi grupta ortanca daha büyüktür?",
      ],
      "İki ayrı sütunda yazılmış iki veri grubu.",
      {
        cizim: {
          tur: "sutun",
          baslik: "İki grup",
          birim: "dakika",
          ogeler: [
            { ad: "1. grup", deger: 40 },
            { ad: "2. grup", deger: 50 },
          ],
        },
      },
    );
    expect(degerler(s, 3)).toEqual([
      [8, 6, 10, 12, 4],
      [7, 14, 9, 11, 9],
    ]);
    expect(slaytDuzeni(s, 3).maddeler).toHaveLength(3);
    expect(cevapNotu(s, 3)).toMatch(/= 8 dakika[^]*= 10 dakika.*9 dakika/);
  });
  it("kart önerisine gelen sayı doğrusu, sorulan ortalama ve ortanca için kart olur", () => {
    const s = slayt(
      ["Süreler 12, 18, 15, 27 ve 18 dakikadır.", "Ortalama kaç dakika? Ortanca kaç dakika?"],
      "Beş kart üzerinde 12, 18, 15, 27 ve 18.",
      {
        cizim: {
          tur: "sayi_dogrusu",
          baslik: "Okuma süreleri",
          birim: "dakika",
          degerler: [12, 15, 18, 18, 27],
        },
      },
    );
    expect(degerler(s)).toEqual([[12, 18, 15, 27, 18]]);
  });
  it("tek çizimle gelen uygulamada ikinci grup da çizilir", () => {
    const s = { ...IKI_GRUP, cizim: veri({ degerler: [7, 9, 9, 10, 15] }) };
    expect(degerler(s, 3)).toHaveLength(2);
  });
  it("bir slaydın bozuk çizimi ötekileri durdurmaz", () => {
    const p = matematikPlani();
    const ham = {
      ...p,
      slaytlar: p.slaytlar.map((s, i) => (i === 1 ? { ...s, cizim: { tur: "3d", x: 1 } } : s)),
    };
    const okunan = GevsekPlanSema.parse(ham);
    expect(okunan.slaytlar).toHaveLength(5);
    expect(okunan.slaytlar[2]?.cizim?.tur).toBe("sayi_dagilimi");
  });
});

describe("maddeler ve çizim birbirini yinelemez", () => {
  const c = cizimi(OKUMA)!;
  it("sonraki adımı ele veren madde o adımı bekler", () => {
    expect(OKUMA.maddeler.map((m) => maddeKosulu(m, c))).toEqual([
      null,
      "sirali",
      "ortanca",
      "ortalama",
    ]);
    expect(slaytDuzeni(OKUMA, 2).maddeler).toEqual(["Beş günde 10, 12, 8, 15, 5 dakika okundu."]);
  });
  it("ek bilgi taşıyan sonuç cümlesi atılmaz", () => {
    const s = slayt([
      "Beş günde 10, 12, 8, 15, 5 dakika okundu.",
      "Ortanca 10 dakikadır; yarı günlerde bundan az okuduk.",
    ]);
    expect(slaytDuzeni(s, 2).maddeler).toHaveLength(2);
  });
  it("çizimin aynen söylediği maddeler ikinci kez yazılmaz", () => {
    const s = slayt(["1919: Samsun'a çıkıldı.", "1920: Meclis açıldı.", "Sıralama önemlidir."]);
    expect(kapsananMaddeler(s.maddeler, cizimi(s)!)).toEqual([0, 1]);
  });
  it("uygulamada cevabı söyleyen madde yüzde durmaz, öğretmende durur", () => {
    const s = slayt(["8, 8, 8, 20 dakika okundu. Ortancayı bul.", "Cevap: 8 dakika"]);
    expect(cevapMaddesi("Cevap: 8 dakika", [])).toBe(true);
    const { container } = render(<SlaytYuzu slayt={s} sira={3} toplam={5} />);
    expect(container.textContent).not.toContain("Cevap");
    expect(slaytDuzeni(s, 3).cevaplar).toEqual(["Cevap: 8 dakika"]);
  });
});

describe("yerleşim", () => {
  const icinde = (s: Slayt, sira: number) => {
    for (const b of slaytDuzeni(s, sira).bolgeler) {
      expect(b.kutu.x).toBeGreaterThanOrEqual(0);
      expect(b.kutu.x + b.kutu.w).toBeLessThanOrEqual(1000);
      expect(b.kutu.y).toBeGreaterThanOrEqual(0);
      expect(b.kutu.y + b.kutu.h).toBeLessThanOrEqual(562.5);
    }
  };
  it("orta uzunlukta metin çizimi düşürmez, düzen değişir", () => {
    const uzun =
      "Öğrencilerin beş günlük okuma süreleri aşağıdaki gibidir ve her gün aynı kitap okunmuştur.";
    for (let n = 1; n <= 3; n++) {
      const s = { ...OKUMA, maddeler: [OKUMA.maddeler[0]!, ...Array(n).fill(uzun)] };
      expect(slaytDuzeni(s, 2).cizim).not.toBeNull();
      expect(slaytDuzeni(s, 2).maddePunto).toBeGreaterThanOrEqual(16);
      icinde(s, 2);
    }
  });
  it("metin hiç yer bırakmazsa çizim sessizce kaybolmaz", () => {
    const cok = Array.from({ length: 4 }, () => "Çok uzun bir açıklama ".repeat(15).trim());
    const d = slaytDuzeni({ ...OKUMA, maddeler: [OKUMA.maddeler[0]!, ...cok] }, 2);
    expect(d.cizim).toBeNull();
    expect(d.cizimSigmadi).toBe(true);
    expect(d.maddeler).toHaveLength(5);
  });
  it("beş slaytın bütün parçaları slaydın içindedir", () => {
    const p = matematikPlani();
    p.slaytlar[3] = IKI_GRUP;
    p.slaytlar.forEach(icinde);
  });
});

describe("kapalı çizim cevabı hiçbir yerde söylemez", () => {
  it("erişilebilir ad yalnızca görünen kadarını söyler", () => {
    const { container } = render(<SlaytYuzu slayt={IKI_GRUP} sira={3} toplam={5} />);
    const adlar = [...container.querySelectorAll("svg[aria-label]")]
      .map((s) => s.getAttribute("aria-label"))
      .join(" ");
    expect(adlar).toContain("7; 9; 9; 10; 15");
    expect(adlar).not.toMatch(/ortalama|ortanca|sıralı/iu);
    expect(container.innerHTML).not.toMatch(/11 dakika|= 10|= 11/);
  });
  it("sıralama görevinde tarihler gizlidir", () => {
    const c: Cizim = {
      tur: "zaman",
      baslik: "Olaylar",
      olaylar: [
        { zaman: "1919", olay: "Samsun'a çıkış" },
        { zaman: "1920", olay: "Meclisin açılışı" },
      ],
    };
    const s = slayt(["Olayları oluş sırasına göre sırala."], "Zaman çizelgesi", { cizim: c });
    const { container } = render(<SlaytYuzu slayt={s} sira={3} toplam={5} />);
    expect(container.innerHTML).not.toMatch(/1919|1920/);
    expect(slaytDuzeni(s, 3).cevapVar).toBe(true);
    expect(cizimAciklamasi(c)).toContain("1919");
  });
});
