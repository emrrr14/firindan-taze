import { describe, expect, it } from "vitest";

import { baslangicSorulari } from "@/lib/baslangic-sorulari";
import { hesapHatalari, ifadeyiHesapla, sayiListeleri } from "@/lib/ifade-denetimi";
import { matematikYaz } from "@/lib/matematik-yazi";
import { alanlariUygula, blokAlanlari, planMetni, bosOnay } from "@/lib/plan-blocks";
import {
  cizimTuret,
  ogretmenDiliVar,
  planDenetle,
  planOnar,
  veriAdediUyusmazligi,
  yabanciHarfliSozcuk,
  yenilenecekBolum,
} from "@/lib/plan-denetim";
import { PlanSema, GevsekPlanSema, type Plan } from "@/lib/plan-schema";
import { FEN_KONUSU, MATEMATIK_KONUSU, OKUMA_CIZIMI, fenPlani, matematikPlani } from "./ornek-plan";

const degis = (p: Plan, i: number, d: Partial<Plan["slaytlar"][number]>): Plan => ({
  ...p,
  slaytlar: p.slaytlar.map((s, k) => (k === i ? { ...s, ...d } : s)),
});
const kodlar = (p: Plan, konu = MATEMATIK_KONUSU, serbest = false) =>
  planDenetle(p, konu, serbest).map((u) => `${u.blok}:${u.kod}`);

describe("işlem denetimi", () => {
  it.each([
    ["(10 + 15 + 20 + 25 + 80) / 5", 30],
    ["7,5 × 2 − 1", 14],
    ["1.250 ÷ 5", 250],
    ["-3 + 5", 2],
  ])("%s = %s", (ifade, deger) => expect(ifadeyiHesapla(ifade)).toBe(deger));
  it("yanlış sonucu bulur", () => {
    expect(hesapHatalari("Ortalama: (10 + 15 + 25 + 70) / 4 = 35 dakika.")).toMatchObject([
      { yazilan: "35", dogru: 30 },
    ]);
  });
  it.each([
    "Ortalama: (2 + 4 + 6 + 8 + 100) / 5 = 24",
    "10 ÷ 3 ≈ 3,33",
    "10 / 3 = 3,33",
    "x + 5 = 8 denklemini çöz.",
    "2x + 3 = 7",
    "10 dk + 15 dk = 25 dk",
    "7 ÷ 2 = 3 kalan 1",
    "E = m × g × h",
    "3/4 = 6/8",
    "3² + 4² = 25",
    "2. 3 + 4 = 7",
    "1920 - 1923 yılları arasında",
    "Saat 10.30 = teneffüs",
    "2 × 3 = 6 cm",
  ])("doğru ya da okunamayan ifadeye dokunmaz: %s", (m) => expect(hesapHatalari(m)).toEqual([]));
  it("sayı listesini okur", () => {
    expect(sayiListeleri("Süreler 10, 15, 20, 25 ve 80 dakika.")).toEqual([[10, 15, 20, 25, 80]]);
  });
});

describe("plan denetimi", () => {
  it("iyi iki planda uyarı yok", () => {
    expect(kodlar(matematikPlani(), MATEMATIK_KONUSU, true)).toEqual([]);
    expect(kodlar(fenPlani(), FEN_KONUSU, true)).toEqual([]);
  });
  it("kavram ve örnek slaytı yalnızca soru soruyorsa bölüm yeniden istenir", () => {
    const soru = ["Yol uzarsa iş nasıl değişir?", "Kuvvet artarsa ne olur?", "İlişki nedir?"];
    for (const i of [1, 2]) {
      const p = degis(fenPlani(), i, { maddeler: soru });
      expect(kodlar(p, FEN_KONUSU)).toContain(`slayt${i + 1}:bilgi`);
      expect(yenilenecekBolum(planDenetle(p, FEN_KONUSU))?.blok).toBe(`slayt${i + 1}`);
    }
    const iyi = ["Yol uzarsa iş artar.", "Kuvvet artarsa iş artar.", "Sence neden?"];
    expect(kodlar(degis(fenPlani(), 1, { maddeler: iyi }), FEN_KONUSU)).not.toContain(
      "slayt2:bilgi",
    );
    expect(kodlar(degis(fenPlani(), 3, { maddeler: soru }), FEN_KONUSU)).not.toContain(
      "slayt4:bilgi",
    );
  });
  it("çıkış sorusu yoksa söyler; başka yerdeyse sona alır", () => {
    const p = degis(matematikPlani(), 4, { maddeler: ["Sence neden?", "Ortanca ortadadır."] });
    expect(kodlar(p)).toContain("slayt5:cikis");
    expect(planOnar(p, "").slaytlar[4]?.maddeler).toEqual(["Ortanca ortadadır.", "Sence neden?"]);
    const yok = degis(matematikPlani(), 4, { maddeler: ["Bir.", "İki."] });
    expect(yenilenecekBolum(planDenetle(yok, ""))?.blok).toBe("slayt5");
  });
  it("yanlış işlem, yanlış ortanca ve çizimle uyuşmayan veri", () => {
    expect(
      kodlar(degis(matematikPlani(), 2, { maddeler: ["(10 + 20) / 2 = 25", "Bak."], cizim: null })),
    ).toContain("slayt3:hesap");
    expect(
      kodlar(degis(matematikPlani(), 2, { maddeler: ["Ortanca 25 dakika.", "Bak."] })),
    ).toContain("slayt3:istatistik");
    expect(
      kodlar(degis(matematikPlani(), 2, { maddeler: ["10, 15, 20, 25 ve 90 dakika.", "Bak."] })),
    ).toContain("slayt3:cizim-veri");
  });
  it("çift sayıda veri anlatılmadan alıştırmada kullanılırsa uyarır", () => {
    const p = matematikPlani();
    p.kavramlar[1] = { terim: "Ortanca", tanim: "Sıralı verinin ortasındaki değerdir." };
    expect(kodlar(p)).toContain("slayt4:cift-veri");
  });
  it("okuma süresi sayfa sayısına dönerse uyarır", () => {
    const p = degis(matematikPlani(), 2, {
      maddeler: ["Ali 10 sayfa, Ece 15 sayfa okudu.", "Karşılaştır."],
      cizim: null,
    });
    expect(kodlar(p)).toContain("slayt3:birim");
  });
  it("belirsiz ortalama tanımını yakalar", () => {
    const p = matematikPlani();
    p.kavramlar[0] = {
      terim: "Aritmetik ortalama",
      tanim: "Aritmetik ortalama tüm değerlerin paylaşılan sonucudur.",
    };
    expect(kodlar(p)).toContain("kavramlar:tanim");
  });
  it("enerjinin yok olduğunu söyleyen slaytı yakalar; soruyu ve olumsuzu yakalamaz", () => {
    const e = (m: string) => kodlar(degis(fenPlani(), 2, { maddeler: [m, "Bak."] }), FEN_KONUSU);
    expect(e("Top durunca enerji yok olur.")).toContain("slayt3:enerji");
    expect(e("Top durunca enerji yok olur mu?")).toEqual([]);
    expect(e("Enerji yok olmaz, ısıya dönüşür.")).toEqual([]);
  });
  it("öğretmene yönelik maddeyi nota taşır", () => {
    const yonerge = "Öğrencilerden enerji dönüşümünü tartışmalarını isteyin.";
    expect(ogretmenDiliVar(yonerge)).toBe(true);
    expect(ogretmenDiliVar("Top durduğunda enerjisi nereye gider?")).toBe(false);
    expect(ogretmenDiliVar("Dört öğrenci 15, 70, 10 ve 25 dakika okudu.")).toBe(false);
    const p = degis(fenPlani(), 3, { maddeler: ["Fren yaptı.", yonerge, "Ne oldu?"] });
    const s = planOnar(p, FEN_KONUSU).slaytlar[3];
    expect(s?.maddeler).toEqual(["Fren yaptı.", "Ne oldu?"]);
    expect(s?.ogretmenNotu).toContain(yonerge);
  });
  it("uydurma kazanım kodu ve konudan kopuk serbest plan", () => {
    const p = fenPlani();
    p.hedefler[0] = "F.7.3.1.2. Enerjiyi açıklar.";
    expect(kodlar(p, FEN_KONUSU)).toContain("hedefler:kod");
    expect(kodlar(fenPlani(), "Osmanlı mimarisinde kubbe", true)).toContain("hedefler:konu");
  });
  it("sayıları olan slayta hesaplanan çizimi türetir, başka derse türetmez", () => {
    const s = { ...matematikPlani().slaytlar[2]!, cizim: null };
    expect(cizimTuret(s, 2, MATEMATIK_KONUSU)).toMatchObject({
      tur: "sayi_dagilimi",
      degerler: [10, 15, 20, 25, 80],
      birim: "dakika",
    });
    expect(
      cizimTuret(
        { ...s, maddeler: ["1919, 1920, 1922, 1923", "Sırala"], baslik: "Tarih" },
        2,
        "Milli Mücadele",
      ),
    ).toBeNull();
    expect(cizimTuret(s, 0, MATEMATIK_KONUSU)).toBeNull();
  });
});

describe("şema ve düzenleme", () => {
  it("bozuk çizim planı düşürmez, çizimsiz planlar okunur", () => {
    const p = matematikPlani();
    const ham = { ...p, slaytlar: p.slaytlar.map((s) => ({ ...s, cizim: { tur: "x" } })) };
    expect(PlanSema.parse(ham).slaytlar[2]?.cizim).toBeNull();
    const eski = { ...p, slaytlar: p.slaytlar.map(({ cizim: _c, ...s }) => s) };
    expect(GevsekPlanSema.parse(eski).slaytlar[2]?.baslik).toBe("Okuma süreleri");
  });
  it("çizimin verisi bölümle birlikte düzenlenir; okunamayan veri eskisini bırakır", () => {
    const p = matematikPlani();
    const d = blokAlanlari(p, "slayt3").map((a) => a.deger);
    expect(d[d.length - 1]).toBe("10; 15; 20; 25; 80");
    const yaz = (v: string) =>
      alanlariUygula(p, "slayt3", [...d.slice(0, -1), v]).slaytlar[2]?.cizim;
    expect(yaz("10; 15; 25; 70")).toMatchObject({ degerler: [10, 15, 25, 70] });
    expect(yaz("bozuk")).toEqual(OKUMA_CIZIMI);
  });
  it("kopya metninde çizim ve hesaplanan cevap var", () => {
    const m = planMetni(matematikPlani(), bosOnay(), { sinif: 7, konu: "x", sure: 40 });
    expect(m).toContain("Çizim: Sıralı veriler: 10; 15; 20; 25; 80 dakika.");
    expect(m).toContain("(15 + 25) ÷ 2 = 20 dakika");
  });
});

describe("sohbet metni", () => {
  it("matematik işaretleri okunur yazılır, sözcükler değişmez", () => {
    expect(matematikYaz("1/2 * m * v^2")).toBe("1/2 × m × v²");
    expect(matematikYaz("3 x 4 = 12 ve x >= 2")).toBe("3 × 4 = 12 ve x ≥ 2");
    expect(matematikYaz("e-posta, su-buz *önemli*")).toBe("e-posta, su-buz *önemli*");
  });
  it("başlangıç soruları yalnızca seçili dersten gelir", () => {
    const s = (konu: string) => baslangicSorulari({ sinif: 7, serbest: true, konu }).join(" ");
    expect(s("Enerji dönüşümü")).toContain("Enerji neden kaybolmaz?");
    expect(s(MATEMATIK_KONUSU)).toContain("Ortanca");
    expect(s("Hikâye unsurları")).not.toMatch(/Enerji|Ortanca/);
  });
});

// Found by reading plans the live model wrote on 26 December 2026.
describe("canlı modelin yanlışları", () => {
  it("başka alfabeden harfi bulur, Yunan harfli simgeyi bırakır", () => {
    expect(yabanciHarfliSozcuk("büyüğe ya da մեծükten küçüğe")).toBe("մեծükten");
    expect(yabanciHarfliSozcuk("πr², ΔT = 5 °C, α açısı, kâğıt, ığüşöç")).toBeNull();
    const p = matematikPlani();
    p.kavramlar[2] = { terim: "Veri", tanim: "Сayılardır." };
    expect(kodlar(p)).toContain("kavramlar:alfabe");
    expect(kodlar(matematikPlani()).some((k) => k.endsWith("alfabe"))).toBe(false);
  });
  it("söylenen adet ile verilen sayıları karşılaştırır", () => {
    const cumle = "Bir öğrencinin üç günde okuma süreleri 10, 14, 16, 20 ve 30 dakikadır.";
    expect(veriAdediUyusmazligi(cumle)).toEqual({ soylenen: 3, verilen: 5 });
    for (const m of [
      "Beş öğrencinin süreleri 10, 14, 16, 20 ve 30 dakikadır.",
      "3 öğrencinin 5 günlük toplamı: 10, 14, 16, 20 ve 30.",
      "Bir grubun süreleri 10, 14, 16, 20 ve 30 dakikadır.",
      "7. sınıfta süreler 10, 14, 16, 20 ve 30 dakikadır.",
      "Üç günde 45 dakika okudu.",
    ])
      expect(veriAdediUyusmazligi(m)).toBeNull();
  });
  it("bağlamı olmayan çıkış sorusunu işaretler", () => {
    const son = (soru: string) =>
      kodlar(degis(matematikPlani(), 4, { maddeler: ["Ortalama topla ve böl.", soru] }));
    expect(son("Hangisi daha uygun olabilir?")).toContain("slayt5:cikis");
    expect(son("Bugün ne öğrendin?")).not.toContain("slayt5:cikis");
    expect(son("Ortanca nasıl bulunur?")).not.toContain("slayt5:cikis");
    expect(son("Uç değer varsa hangi ölçüyü seçersin, neden?")).not.toContain("slayt5:cikis");
  });
  it("istenen ortalama ve ortanca cevap anahtarına girer", () => {
    const p = degis(matematikPlani(), 3, {
      maddeler: ["Süreler 10, 15, 20, 25 ve 80 dakika.", "Ortalamayı bul.", "Ortancayı bul."],
      cizim: { ...OKUMA_CIZIMI, ortalama: false, ortanca: false },
    });
    expect(planOnar(p, MATEMATIK_KONUSU).slaytlar[3]?.cizim).toMatchObject({
      ortalama: true,
      ortanca: true,
    });
  });
  const isKarsilastirma = {
    tur: "karsilastirma" as const,
    baslik: "İş için iki durum",
    not: null,
    sol: "1. durum",
    sag: "2. durum",
    satirlar: [
      { ozellik: "Kuvvet", sol: "6 newton", sag: "9 newton" },
      { ozellik: "Yol", sol: "4 metre", sag: "2 metre" },
      { ozellik: "İş", sol: "24 joule", sag: "18 joule" },
    ],
  };
  const isMaddeleri = [
    "6 newton kuvvet uygulanan bir cisim 4 metre gidiyor.",
    "9 newton kuvvet uygulanan bir cisim 2 metre gidiyor.",
    "Hangisinde yapılan iş daha büyüktür?",
  ];
  it("alıştırma çizimindeki cevabı gizler, öğretmen notuna taşır", () => {
    const yap = (i: number) =>
      planOnar(degis(fenPlani(), i, { maddeler: isMaddeleri, cizim: isKarsilastirma }), FEN_KONUSU)
        .slaytlar[i];
    const alistirma = yap(3);
    expect(alistirma?.cizim).toMatchObject({
      satirlar: [{ sol: "6 newton" }, { sol: "4 metre" }, { sol: "?", sag: "?" }],
    });
    expect(alistirma?.ogretmenNotu).toContain("24 joule");
    // On the worked example the result belongs on the slide.
    expect(yap(2)?.cizim).toMatchObject({ satirlar: [{}, {}, { sol: "24 joule" }] });
  });
  it("sayısı olmayan karşılaştırmaya dokunmaz", () => {
    const cizim = {
      ...isKarsilastirma,
      satirlar: [{ ozellik: "Bağlı olduğu", sol: "Hız", sag: "Yükseklik" }],
    };
    const p = degis(fenPlani(), 3, { maddeler: isMaddeleri, cizim });
    expect(planOnar(p, FEN_KONUSU).slaytlar[3]?.cizim).toEqual(cizim);
  });
  it("hedefte olup slaytlarda işlenmeyen kavramı söyler", () => {
    const p: Plan = {
      ...matematikPlani(),
      hedefler: ["Ortancayı bulur.", "Tepe değeri açıklar.", "Uç değerin etkisini açıklar."],
    };
    expect(kodlar(p)).not.toContain("hedefler:hedef");
    p.kavramlar = [...p.kavramlar, { terim: "Tepe değer", tanim: "En çok yinelenen değerdir." }];
    expect(planDenetle(p, MATEMATIK_KONUSU).find((u) => u.kod === "hedef")?.mesaj).toContain(
      "“Tepe değer”",
    );
    expect(kodlar(fenPlani(), FEN_KONUSU)).not.toContain("hedefler:hedef");
  });
});
