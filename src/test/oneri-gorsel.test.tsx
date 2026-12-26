import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CizimSvg } from "@/components/plan/CizimSvg";
import { SlaytYuzu } from "@/components/plan/SlaytYuzu";
import { COZULMUS, GIRIS, SORULAN, YANITLANMIS, type CizimDurumu } from "@/lib/cizim-durum";
import { cevapAnahtari, cizimAciklamasi } from "@/lib/cizim-hesap";
import { cizimMetni, cizimOku } from "@/lib/cizim-metin";
import { CIZIM_JSON_SEMASI, CizimSema, type Cizim } from "@/lib/cizim-schema";
import { cizimiYerlestir } from "@/lib/cizim-yerlesim";
import { gorselAciklamasi, gorselDurumu, slaytGorseli } from "@/lib/gorsel-cozum";
import { motifBul } from "@/lib/gorsel-motif";
import { cevapNotu } from "@/lib/plan-blocks";
import { konusmaciNotu } from "@/lib/pptx";
import type { Slayt } from "@/lib/plan-schema";
import { suAsamalari } from "@/lib/su-dongusu";
import { ayIsigi } from "@/lib/sahne-turleri";
import { durumla, slaytDuzeni, varsayilanDurum } from "@/lib/slayt-duzeni";
import gercek from "./gercek-planlar.json";

// What a suggestion asks for is what the class sees. The cases are the brief's own examples in
// different words and numbers, and eight plans the real model wrote (gercek-planlar.json).

const slayt = (gorsel: string, maddeler: string[] = ["Bir bilgi."], ek: Partial<Slayt> = {}) =>
  ({
    baslik: "Başlık",
    maddeler,
    gorsel,
    ogretmenNotu: "Not.",
    sureDk: 8,
    ...ek,
  }) satisfies Slayt;
const sekilleri = (c: Cizim, en: number, boy: number, d: CizimDurumu) =>
  cizimiYerlestir(c, { en, boy }, d).sekiller;
const cizimleri = (s: Slayt, sira = 2, ders?: Slayt[]) =>
  slaytGorseli(s, sira, ders).cizimler.map((c) => c.cizim);
const tek = <T extends Cizim["tur"]>(s: Slayt, tur: T, sira = 2) => {
  const l = cizimleri(s, sira);
  expect(l.map((c) => c.tur)).toEqual([tur]);
  return l[0] as Extract<Cizim, { tur: T }>;
};
const kesirMetni = (c: Extract<Cizim, { tur: "kesir" | "kesir_dogrusu" }>) =>
  c.kesirler.map((k) => `${k.pay}/${k.payda}`).join(" ");

describe("kesirler: parça sayısı ve biçim öneriden gelir", () => {
  it.each([
    ["Aynı büyüklükte iki pizza; biri üç, diğeri dört eş parçaya bölünmüş.", [3, 4], "pizza"],
    ["Beş ve altı eş parçaya bölünmüş iki pizza.", [5, 6], "pizza"],
    ["Biri ikiye, öteki sekize bölünmüş iki pizza.", [2, 8], "pizza"],
    ["İki eşit çikolata modeli: biri 2 parçaya, biri 4 parçaya bölünmüş.", [2, 4], "serit"],
  ])("%s", (oneri, paydalar, bicim) => {
    const c = tek(slayt(oneri), "kesir");
    expect(c.kesirler.map((k) => k.payda)).toEqual(paydalar);
    expect(c.bicim).toBe(bicim);
  });

  it("dilimler: üçte bir ve dörtte bir ayrı açılarda, bütünleri aynı boyda", () => {
    const c = tek(slayt("Yan yana iki pizza dilimi: biri üçte bir, biri dörtte bir."), "kesir");
    expect([kesirMetni(c), c.bicim]).toEqual(["1/3 1/4", "dilim"]);
    // One wedge each: its outline spans 120 and 90 degrees of circles of one size.
    const butun = sekilleri(c, 900, 320, COZULMUS).flatMap((s) =>
      s.t === "yol" && s.kapali && s.noktalar.length > 55
        ? [Math.max(...s.noktalar.map((n) => n[0])) - Math.min(...s.noktalar.map((n) => n[0]))]
        : [],
    );
    expect(butun).toHaveLength(2);
    expect(butun[0]).toBeCloseTo(butun[1] ?? 0, 3);
  });

  it("boyanan ve eksik parçalar sayılır", () => {
    expect(
      kesirMetni(tek(slayt("Altı eş parçaya bölünüp beş parçası boyanmış şerit."), "kesir")),
    ).toBe("5/6");
    expect(kesirMetni(tek(slayt("Üç dilimi eksik sekiz dilimlik pizza."), "kesir"))).toBe("5/8");
  });

  it("“yarım ve çeyrek” kesirdir; maddedeki öteki kesirler çizime karışmaz", () => {
    const s = slayt("Yan yana iki kesir modeli: yarım ve çeyrek.", ["1/3, 1/5'ten büyüktür."]);
    expect(kesirMetni(tek(s, "kesir"))).toBe("1/2 1/4");
  });

  it("dilim sayısı kadar parça çizilir, sabit sekiz dilim yok", () => {
    for (const [soz, n] of [
      ["üç", 3],
      ["beş", 5],
      ["yedi", 7],
    ] as const) {
      const c = tek(slayt(`${soz} eş parçaya bölünmüş bir pizza.`), "kesir");
      const parcalar = sekilleri(c, 900, 320, COZULMUS).filter(
        (s) => s.t === "yol" && s.kapali && s.noktalar.length > 6 && s.noktalar.length < 60,
      );
      expect(parcalar).toHaveLength(n);
    }
  });

  it("0 ile 1 arası: her kesir tam yerinde", () => {
    const s = slayt("0 ile 1 arasında sayı doğrusu.", ["1/3, 2/5 ve 7/8 kesirlerini işaretle."]);
    const c = tek(s, "kesir_dogrusu");
    expect(kesirMetni(c)).toBe("1/3 2/5 7/8");
    const sekiller = sekilleri(c, 900, 260, COZULMUS);
    const x = (m: string) => {
      const y = sekiller.find((q) => q.t === "yazi" && q.metin === m);
      return y?.t === "yazi" ? y.x + y.w / 2 : NaN;
    };
    const [sifir, bir] = [x("0"), x("1")];
    const noktalar = sekiller
      .flatMap((q) => (q.t === "elips" ? [(q.x + q.w / 2 - sifir) / (bir - sifir)] : []))
      .filter((v) => v > 0.01 && v < 0.99)
      .sort((a, b) => a - b);
    const tekil = noktalar.filter((v, i) => i === 0 || v - (noktalar[i - 1] ?? 0) > 1e-6);
    [1 / 3, 2 / 5, 7 / 8].forEach((d, i) => expect(tekil[i]).toBeCloseTo(d, 4));
  });

  it("yalnız sayı doğrusu istenince yanına şerit çizilmez", () => {
    const s = slayt("2/5, 1/2 ve 3/4 kesirlerini sayı doğrusu üzerinde gösteren çizim.");
    expect(cizimleri(s).map((c) => c.tur)).toEqual(["kesir_dogrusu"]);
  });

  it("“zaman dilimi” pizza, “gölge” deniz değildir", () => {
    expect(motifBul("Zaman dilimi gösteren çizim")).not.toContain("pizza");
    expect(motifBul("Ağacın gölgesi")).not.toContain("deniz");
  });
});

describe("nesneler: sayı, boy, renk ve yer", () => {
  it("farklı uzunluklarda beş kalem: verilen uzunluklar oranıyla", () => {
    const s = slayt("Farklı uzunluklarda beş kalem.", ["Kalemler 6, 8, 10, 12 ve 15 cm."]);
    const c = tek(s, "nesneler");
    expect(c.gruplar[0]?.boylar).toEqual([6, 8, 10, 12, 15]);
    expect(c.birim).toBe("cm");
  });
  it("uzunluk yazmıyorsa örnek boylar; sayılar uyuşmazsa öğretmene söylenir", () => {
    expect(tek(slayt("Farklı uzunluklarda dört kalem."), "nesneler").gruplar[0]).toMatchObject({
      adet: 4,
      farkliBoy: true,
    });
    const s = slayt("Farklı uzunluklarda beş kalem.", ["Kalemler 6, 8 ve 10 cm."]);
    expect(slaytGorseli(s, 2).eksikler.join(" ")).toMatch(/5 nesne, maddelerde 3 uzunluk/);
    expect(gorselDurumu(s, 2)).toBe("Kısmen uygulandı");
  });
  it("üç uzun, iki kısa: beş kalem", () => {
    expect(tek(slayt("Üç uzun, iki kısa kalem."), "nesneler").gruplar[0]?.boylar).toEqual([
      10, 10, 10, 6, 6,
    ]);
  });
  it("renk ve sayı iki dilde aynı okunur", () => {
    for (const o of [
      "İki kırmızı elma ve üç yeşil elma.",
      "Two red apples and three green apples.",
    ])
      expect(tek(slayt(o), "nesneler").gruplar.map((g) => [g.adet, g.nesne, g.renk])).toEqual([
        [2, "elma", "kirmizi"],
        [3, "elma", "yesil"],
      ]);
  });
});

describe("konum: nesne, ilişki ve sıra korunur", () => {
  const konum = (o: string, maddeler?: string[], sira = 2) =>
    tek(slayt(o, maddeler), "konum", sira).sahneler.map(
      (k) => `${k.nesne} ${k.iliski} ${k.referans}`,
    );
  it.each([
    ["A cat under the table.", ["kedi altinda masa"]],
    [
      "Üç küçük resim: top kutunun içinde, üstünde ve altında.",
      ["top icinde kutu", "top ustunde kutu", "top altinda kutu"],
    ],
    [
      "The cat in the box, on the box and behind the box.",
      ["kedi icinde kutu", "kedi ustunde kutu", "kedi arkasinda kutu"],
    ],
    ["Köpek evin yanında, kedi kutuların arasında.", ["kopek yaninda ev", "kedi arasinda kutu"]],
    ["Kutunun arkasında duran kırmızı bir elma.", ["elma arkasinda kutu"]],
  ])("%s", (o, beklenen) => expect(konum(o)).toEqual(beklenen));

  it("adı söylenmeyen nesneler için örnek konur ve söylenir (gerçek model önerisi)", () => {
    const s = slayt("Masa üzerinde, altında ve yanında duran üç nesnenin çizimi.");
    expect(tek(s, "konum", 0).sahneler.map((k) => k.iliski)).toEqual([
      "ustunde",
      "altinda",
      "yaninda",
    ]);
    expect(gorselAciklamasi(s, 0)).toMatch(/örnek nesneler/);
  });

  it("çizimi olmayan hayvanın yerine başka hayvan konmaz", () => {
    const s = slayt("Zürafa evin yanında, kedi kutunun içinde.");
    expect(tek(s, "konum").sahneler.map((k) => k.nesne)).toEqual(["kedi"]);
    expect(gorselAciklamasi(s, 2)).toMatch(/“zürafa” için hazır çizim yok/);
    expect(cizimleri(slayt("A giraffe next to the house."))).toEqual([]);
  });
});

describe("fen, Türkçe ve sosyal", () => {
  it.each([
    ["Güneş ortada, Dünya ve Ay'ın yörüngeleri.", "yorunge"],
    ["Güneş tutulmasında sıralanış.", "gunes_tutulmasi"],
    ["Ay tutulmasını gösteren şema.", "ay_tutulmasi"],
    ["Ay'ın evrelerini gösteren sıra.", "ay_evreleri"],
    ["Dünya üzerinde dönme oku, yanında gece ile gündüz.", "gece_gunduz"],
  ])("%s", (o, durum) => expect(tek(slayt(o), "gok").durum).toBe(durum));

  it("Ay büyürken sağdan, küçülürken soldan aydınlıktır; ilk dördün tam yarımdır", () => {
    const alan = (k: number) => {
      const n = ayIsigi(0, 0, 1, k);
      const a = n.reduce((t, [x, y], i) => {
        const [u, v] = n[(i + 1) % n.length] ?? [0, 0];
        return t + x * v - u * y;
      }, 0);
      return Math.abs(a / 2) / Math.PI;
    };
    expect(alan(2)).toBeCloseTo(0.5, 2);
    expect(alan(4)).toBeCloseTo(1, 1);
    expect(alan(1)).toBeLessThan(alan(3));
    expect(Math.max(...ayIsigi(0, 0, 1, 2).map((n) => n[0]))).toBeCloseTo(1, 5);
    expect(Math.min(...ayIsigi(0, 0, 1, 6).map((n) => n[0]))).toBeCloseTo(-1, 5);
  });

  it("bitki ve hayvan hücresi; hayvan hücresinde duvar ve kloroplast yok", () => {
    const c = tek(slayt("Bitki ve hayvan hücresini karşılaştıran etiketli çizim."), "hucre");
    expect(c.hucreler).toBe("ikisi");
    const hayvan = cizimAciklamasi(c).split("Hayvan hücresi:")[1] ?? "";
    expect(hayvan).not.toMatch(/duvar|kloroplast/);
  });

  it("su döngüsü başa döner", () => {
    const s = slayt("Buharlaşma, yoğuşma, yağış ve birikmenin oklarla bağlandığı çizim.");
    const c = tek(s, "akis");
    expect([c.dongu, c.adimlar.map((a) => a.ad)]).toEqual([
      true,
      ["Buharlaşma", "Yoğuşma", "Yağış", "Birikme"],
    ]);
  });

  it("cümlenin parçaları cümledeki sırasıyla ve adlarıyla", () => {
    const s = slayt("Özneyi ve yüklemi gösteren cümle.", [
      "Cümle: Küçük kedi sütü içti.",
      "Özne: Küçük kedi",
      "Yüklem: içti",
    ]);
    expect(tek(s, "cumle").parcalar.map((p) => [p.metin, p.oge])).toEqual([
      ["Küçük kedi", "Özne"],
      ["sütü", null],
      ["içti", "Yüklem"],
    ]);
  });

  it("kuvvetler: aynı yöndeki iki kuvvet de çizilir, net kuvvet ayrıca sayılmaz", () => {
    const c = tek(slayt("Kutuya sağa doğru 5 N ve 4 N iki kuvvet oku."), "kuvvet");
    expect(c.kuvvetler.map((k) => [k.yon, k.buyukluk])).toEqual([
      ["sag", 5],
      ["sag", 4],
    ]);
    const s = slayt("Zıt yönlü iki kuvvet oku.", ["Sağa 10 N, sola 6 N.", "Net kuvvet sağa 4 N."]);
    expect(tek(s, "kuvvet").kuvvetler).toHaveLength(2);
  });

  it("molekül: listede olmayan başka molekülle değiştirilmez", () => {
    expect(tek(slayt("Oksijen ve su moleküllerinin modelleri."), "molekul").molekuller).toEqual([
      "O2",
      "H2O",
    ]);
    const s = slayt("Glikoz molekülünün modeli.", ["Su molekülü küçüktür."]);
    expect(cizimleri(s)).toEqual([]);
    expect(gorselAciklamasi(s, 2)).toMatch(/doğrulanmış modeli yok/);
  });

  it("harita, kesit ve piramit çizilmez, nedeni söylenir; yanıltan bir simge de konmaz", () => {
    for (const o of [
      "Kurtuluş Savaşı cephelerini gösteren harita.",
      "Dünya'nın katmanlarını gösteren kesit.",
      "Yönetim piramidi.",
      "Kalbin bölümlerini gösteren çizim.",
    ]) {
      const g = slaytGorseli(slayt(o), 2);
      expect([o, g.cizimler.length, g.motifler]).toEqual([o, 0, []]);
      expect(gorselDurumu(slayt(o), 2)).toBe("Çizilemedi");
      expect(gorselAciklamasi(slayt(o), 2)).toMatch(/doğrulanmış/);
    }
  });

  it("çizilemeyen konunun kavramları varsa kavram haritası olur", () => {
    const s = slayt("Kalbin bölümlerini gösteren çizim.", [
      "Kulakçık: Kanı toplar.",
      "Karıncık: Kanı pompalar.",
    ]);
    expect(tek(s, "kavram_haritasi").dallar.map((d) => d.ad)).toEqual(["Kulakçık", "Karıncık"]);
    expect(gorselDurumu(s, 2)).toBe("Kısmen uygulandı");
  });
});

describe("denetim: karşılanmayan sayı sessiz kalmaz", () => {
  it("çizimde olmayan sayı öğretmene bildirilir", () => {
    const s = slayt("Dört adımı gösteren akış şeması.", ["Isıt → Karıştır → Süz"]);
    expect(slaytGorseli(s, 2).eksikler.join(" ")).toMatch(/Önerideki 4 sayısı/);
  });
  it("sayılar yerindeyse uyarı yok; İngilizce “on” on değildir", () => {
    for (const o of ["A book on the table.", "Three books on the left, two books on the right."])
      expect([o, slaytGorseli(slayt(o), 2).eksikler]).toEqual([o, []]);
  });
});

// ---- What is closed stays closed ----

const ORNEKLER: Cizim[] = [
  {
    tur: "kesir_dogrusu",
    baslik: "Örnek",
    kesirler: [
      { pay: 1, payda: 3 },
      { pay: 1, payda: 4 },
    ],
  },
  {
    tur: "nesneler",
    baslik: "Örnek",
    birim: "",
    gruplar: [{ nesne: "elma", adet: 7, renk: "kirmizi", etiket: "7 kırmızı elma" }],
  },
  {
    tur: "nesneler",
    baslik: "Örnek",
    birim: "cm",
    gruplar: [{ nesne: "kalem", adet: 3, boylar: [9, 4, 6] }],
  },
  {
    tur: "konum",
    baslik: "Örnek",
    sahneler: [{ nesne: "kedi", iliski: "altinda", referans: "masa", etiket: "under the table" }],
  },
  {
    tur: "cumle",
    baslik: "Örnek",
    parcalar: [
      { metin: "Ali", oge: "Özne" },
      { metin: "koştu", oge: "Yüklem" },
    ],
  },
  { tur: "gok", baslik: "Örnek", durum: "yorunge" },
  { tur: "gok", baslik: "Örnek", durum: "ay_evreleri" },
  { tur: "gok", baslik: "Örnek", durum: "iki_dolanma" },
  { tur: "gok", baslik: "Örnek", durum: "donme_dolanma" },
  { tur: "gok", baslik: "Örnek", durum: "gece_gunduz" },
  { tur: "hucre", baslik: "Örnek", hucreler: "ikisi" },
  { tur: "golge", baslik: "Örnek", kaynak: "El feneri", cisim: "Top", perde: "Duvar" },
  { tur: "devre", baslik: "Örnek", anahtar: "acik" },
  {
    tur: "kuvvet",
    baslik: "Örnek",
    cisim: "Kutu",
    birim: "N",
    kuvvetler: [
      { ad: "İtme", yon: "sag", buyukluk: 10 },
      { ad: "Sürtünme", yon: "sol", buyukluk: 4 },
    ],
  },
  { tur: "molekul", baslik: "Örnek", molekuller: ["H2O", "CO2"] },
  {
    tur: "kavram_haritasi",
    baslik: "Örnek",
    merkez: "Sözcük türleri",
    dallar: [
      { ad: "İsim", aciklama: "Varlık adı" },
      { ad: "Fiil", aciklama: null },
    ],
  },
  {
    tur: "diyalog",
    baslik: "Örnek",
    satirlar: [
      { kisi: "Ayşe", soz: "Merhaba!" },
      { kisi: "Can", soz: "Nasılsın?" },
    ],
  },
  {
    tur: "tablo",
    baslik: "Örnek",
    basliklar: ["Şehir", "Yağış"],
    satirlar: [["Rize", "2300"]],
  },
  {
    tur: "kartlar",
    baslik: "Örnek",
    kartlar: [
      { ust: "book", alt: "kitap", nesne: "kitap" },
      { ust: "cat", alt: "kedi", nesne: "kedi" },
    ],
  },
  {
    tur: "geometri",
    baslik: "Örnek",
    birim: "cm",
    sekiller: [
      { sekil: "ucgen_yukseklik", olculer: [6, 4] },
      { sekil: "aci", olculer: [60] },
    ],
  },
];

describe("yeni çizim türleri", () => {
  it.each(ORNEKLER.map((c) => [`${c.tur} ${JSON.stringify(c).length}`, c] as const))(
    "%s: şemadan, metinden ve ekrandan geçer",
    (_ad, c) => {
      expect(CizimSema.parse(c)).toEqual(c);
      // The teacher's text form gives the same drawing back.
      const geri = cizimOku(cizimMetni(c), c);
      expect(geri && cizimAciklamasi(geri)).toBe(cizimAciklamasi(c));
      for (const [en, boy] of [
        [900, 300],
        [420, 200],
        [330, 420],
      ] as const)
        for (const d of [COZULMUS, SORULAN, YANITLANMIS, GIRIS])
          for (const s of sekilleri(c, en, boy, d)) {
            const sayilar = Object.values(s)
              .flat(3)
              .filter((x): x is number => typeof x === "number");
            expect(sayilar.every(Number.isFinite)).toBe(true);
          }
    },
  );

  it("uygulama slaytında cevap ne ekranda ne erişilebilir adda", () => {
    const gizli: Partial<Record<Cizim["tur"], RegExp>> = {
      nesneler: /7/,
      konum: /under/,
      cumle: /Özne|Yüklem/,
      gok: /Güneş|Dolunay|Gündüz/,
      hucre: /Bitki|Kloroplast|duvarı/,
      kuvvet: /Net|6 N/,
      molekul: /Su \(|H₂O/,
      devre: /yanıyor|yanmıyor/,
    };
    for (const c of ORNEKLER) {
      // Turning and going round are named on the slide; how long each takes is the question.
      const r = c.tur === "gok" && c.durum === "donme_dolanma" ? /1 gün|1 yıl/ : gizli[c.tur];
      if (!r || (c.tur === "nesneler" && c.birim)) continue;
      const { container } = render(<CizimSvg cizim={c} durum={SORULAN} />);
      // Coordinates are numbers too, so only what can be read or heard is looked at.
      const okunan = [
        container.textContent,
        ...[...container.querySelectorAll("[aria-label]")].map((e) => e.getAttribute("aria-label")),
      ].join(" ");
      expect([c.tur, r.test(okunan)]).toEqual([c.tur, false]);
      expect(cevapAnahtari(c)).not.toBeNull();
    }
  });

  it("modelin şeması katı: her alan zorunlu, fazlası yasak", () => {
    const gez = (x: unknown): void => {
      if (Array.isArray(x)) return x.forEach(gez);
      if (!x || typeof x !== "object") return;
      const o = x as Record<string, unknown>;
      if (o["type"] === "object") {
        expect(o["additionalProperties"]).toBe(false);
        expect(o["required"]).toEqual(Object.keys(o["properties"] as object));
      }
      Object.values(o).forEach(gez);
    };
    gez(CIZIM_JSON_SEMASI);
  });
});

describe("cevap erken görünmez", () => {
  it("“Kalan kesir kaçtır?”: kesrin adı soru işareti, cevap öğretmende", () => {
    const s = slayt("Üç dilimi eksik sekiz dilimlik pizza.", ["Kalan kesir kaçtır?"]);
    const g = slaytGorseli(s, 3);
    const c = g.cizimler[0]?.cizim as Cizim;
    expect(cizimAciklamasi(c, durumla(SORULAN, g.secenek))).not.toContain("5/8");
    expect(cevapAnahtari(c, false, true)).toContain("5/8");
    expect(slaytDuzeni(s, 3).cevapVar).toBe(true);
  });
  it("“Kim öttü? Mavi kuş.” uygulamada cevaptır, yüzde durmaz", () => {
    const [d] = [
      slaytDuzeni(
        slayt("Özne ve yüklemi gösteren cümle.", [
          "Mavi kuş sabah öttü.",
          "Kim öttü? Mavi kuş.",
          "Ne yaptı? Öttü.",
        ]),
        3,
      ),
    ];
    expect(d?.cevaplar).toEqual(["Kim öttü? Mavi kuş.", "Ne yaptı? Öttü."]);
    // The sentence stands once on the slide: in the drawing.
    expect(d?.maddeler).toEqual([]);
    expect(
      d?.cizimler[0]?.tur === "cumle" && d.cizimler[0].parcalar.map((p) => p.metin).join(" "),
    ).toBe("Mavi kuş sabah öttü");
  });
  it.each(["Ampul yanar mı? Nedenini yaz.", "Kaç elma var? Söyleyin.", "Where is it? Write it."])(
    "yönerge cevap sayılmaz, slaytta kalır: %s",
    (m) => {
      const d = slaytDuzeni(slayt("Pil, anahtar ve ampulden oluşan devre.", ["Bir bilgi.", m]), 3);
      expect(d.cevaplar).toEqual([]);
      expect(d.maddeler).toContain(m);
    },
  );
  it("çıkış sorusu net kuvveti soruyorsa son slaytta net kuvvet yazmaz", () => {
    const s = slayt("İki kuvvet: sağa 5 N, sola 5 N.", ["Bilgi.", "Net kuvvet kaçtır?"]);
    const g = slaytGorseli(s, 4);
    expect(
      cizimAciklamasi(g.cizimler[0]?.cizim as Cizim, durumla(COZULMUS, g.secenek)),
    ).not.toMatch(/Net/);
  });
  it("tablodaki satır sorunun cevabıysa gösterilmez, öğretmene söylenir", () => {
    const s = (gercek["gok"] as Slayt[])[3] as Slayt;
    const g = slaytGorseli(
      { ...s, ogretmenNotu: "", gorsel: "İki sütunlu karşılaştırma tablosu." },
      3,
    );
    expect(cizimAciklamasi(g.cizimler[0]?.cizim as Cizim)).not.toMatch(/Bir gün|Bir yıl/);
    expect(g.eksikler.join(" ")).toMatch(/Bir gün/);
  });
  it("sıralama görevinin ve gizlenen satırın cevabı konuşmacı notunda, uyarısıyla", () => {
    for (const [ad, beklenen] of [
      ["su", "Isınma → Buharlaşma → Yoğunlaşma → Yağış → Birikme"],
      ["kurtulus", "1919 Amasya Genelgesi → 1919 Sivas Kongresi → 1920 TBMM açılışı"],
      ["gok", "Dolanma: 1 yıl"],
    ] as const) {
      const ders = (gercek[ad] as Slayt[]).map((s) => ({ ...s, ogretmenNotu: "" }));
      const not = konusmaciNotu(ders[3] as Slayt, true, 3, ders);
      expect(not).toContain(beklenen);
      expect(not).toMatch(/Dikkat: Cevaplar bu notlarda/);
    }
  });
  it("1. slaytta sonuç kapalıdır", () => {
    const s = slayt("1/3 ve 1/4 boyalı iki pizza.");
    const d = slaytDuzeni(s, 0);
    expect(d.cizimler).toHaveLength(1);
    expect(cizimAciklamasi(d.cizimler[0] as Cizim, varsayilanDurum(d))).not.toMatch(/[<>]/);
  });
});

describe("eski kayıtlar ve öğretmenin kararı", () => {
  const oneri = "Farklı uzunluklarda beş kalem.";
  it("boş bırakılmış eski çizim kendiliğinden değişmez", () => {
    expect(cizimleri(slayt(oneri, undefined, { cizim: null }))).toEqual([]);
  });
  it("kaldırılan ve elle düzenlenen görsel olduğu gibi kalır", () => {
    expect(cizimleri(slayt(oneri, undefined, { gorselTercihi: "kapali" }))).toEqual([]);
    const elle: Cizim = { tur: "gok", baslik: "Örnek", durum: "yorunge" };
    const s = slayt(oneri, undefined, { cizim: elle, gorselTercihi: "elle" });
    expect(cizimleri(s)).toEqual([elle]);
    expect(gorselDurumu(s, 2)).toBe("Siz düzenlediniz");
  });
  it("öneriye uyan plan çizimi kullanılır, uymayan yerini öneriye bırakır", () => {
    const uyan: Cizim = {
      tur: "kesir",
      baslik: "Planın başlığı",
      kesirler: [
        { pay: 1, payda: 3 },
        { pay: 1, payda: 4 },
      ],
    };
    const o = "1/3 ve 1/4 boyalı iki pizza.";
    expect(tek(slayt(o, undefined, { cizim: uyan }), "kesir").baslik).toBe("Planın başlığı");
    const uymayan: Cizim = { ...uyan, kesirler: [{ pay: 1, payda: 8 }] };
    const s = slayt(o, undefined, { cizim: uymayan });
    expect(kesirMetni(tek(s, "kesir"))).toBe("1/3 1/4");
    expect(gorselAciklamasi(s, 2)).toMatch(/öneriye göre yeniden çizildi/);
  });
});

describe("gerçek modelin yazdığı sekiz ders", () => {
  const dersler = Object.entries(gercek as unknown as Record<string, Slayt[]>).map(
    ([ad, l]) => [ad, l.map((s) => ({ ...s, ogretmenNotu: "Not." }))] as const,
  );
  const BEKLENEN: Record<string, string[]> = {
    kesir: ["kesir", "kesir", "kesir", "kesir", "kesir"],
    ortalama: [
      "nesneler",
      "sayi_dagilimi",
      "sayi_dagilimi",
      "sayi_dagilimi sayi_dagilimi",
      "karsilastirma",
    ],
    su: ["", "akis", "akis", "akis", "akis"],
    gok: ["gok", "gok", "gok", "gok", "gok"],
    turkce: ["kartlar", "karsilastirma", "cumle", "cumle", "cumle"],
    kurtulus: ["zaman", "zaman", "zaman", "zaman", "zaman"],
    ingilizce: ["konum", "konum", "konum", "konum", "konum"],
    hucre: ["hucre", "hucre", "karsilastirma", "karsilastirma", "karsilastirma"],
  };
  it.each(dersler)("%s: her slaytta beklenen tür", (ad, ders) => {
    expect(
      ders.map((s, i) =>
        cizimleri(s, i, ders)
          .map((c) => c.tur)
          .join(" "),
      ),
    ).toEqual(BEKLENEN[ad]);
  });
  it("sıralama cevabı yıllara göredir; aynı yılın sırası dersten alınır", () => {
    const ders = dersler.find(([ad]) => ad === "kurtulus")?.[1] ?? [];
    const c = cizimleri(ders[3] as Slayt, 3, ders)[0];
    expect(c?.tur === "zaman" && c.olaylar.map((o) => o.olay)).toEqual([
      "Amasya Genelgesi",
      "Sivas Kongresi",
      "TBMM açılışı",
      "Büyük Taarruz",
    ]);
  });
  it("yer edatı çiftleri: altı nesne çifti altı ayrı resim, edatlar kapalı, örnek olduğu söylenir", () => {
    const ders = dersler.find(([ad]) => ad === "ingilizce")?.[1] ?? [];
    const s = ders[3] as Slayt;
    const c = cizimleri(s, 3, ders)[0];
    expect(c?.tur === "konum" && c.sahneler.map((k) => `${k.nesne} ${k.referans}`)).toEqual([
      "kalem masa",
      "defter canta",
      "anahtar kutu",
      "top sandalye",
      "kitap raf",
      "oyuncak kutu",
    ]);
    expect(new Set(c?.tur === "konum" ? c.sahneler.map((k) => k.iliski) : []).size).toBe(5);
    expect(gorselAciklamasi(s, 3)).toMatch(/nerede olduğu yazmıyor.*örnek/);
    const yuz = render(<CizimSvg cizim={c as Cizim} durum={SORULAN} />).container;
    expect(yuz.textContent).not.toMatch(/\b(?:on|in|under|behind|next to) the\b/);
    expect(cevapAnahtari(c as Cizim)).toMatch(/on the table.*in the bag.*under the chair/);
  });
  it("altı edat yazıyorsa altısı da çizilir", () => {
    const ders = dersler.find(([ad]) => ad === "ingilizce")?.[1] ?? [];
    const c = cizimleri(ders[1] as Slayt, 1, ders)[0];
    expect(c?.tur === "konum" && c.sahneler.map((k) => k.iliski).sort()).toEqual(
      ["altinda", "arasinda", "arkasinda", "icinde", "ustunde", "yaninda"].sort(),
    );
  });
  it("hiçbir şeyi karşılaştırmayan satırlar tabloya girmez", () => {
    const s = (gercek["ingilizce"] as Slayt[])[3] as Slayt;
    const tablo = cizimleri(
      { ...s, ogretmenNotu: "", gorsel: "Tablo.", maddeler: ["Bir bilgi."] },
      3,
    );
    expect(JSON.stringify(tablo)).not.toMatch(/Nesne sayısı|Amaç/);
  });
  it("iki kitap ve iki saat: çifti çizilir; süre yazmıyorsa sayı uydurulmaz", () => {
    const ders = dersler.find(([ad]) => ad === "ortalama")?.[1] ?? [];
    const s = ders[0] as Slayt;
    const c = cizimleri(s, 0, ders)[0];
    expect(c?.tur === "nesneler" && c.gruplar.map((g) => [g.nesne, g.adet])).toEqual([
      ["kitap", 2],
      ["saat", 2],
    ]);
    const yazilar = (x: Cizim) =>
      sekilleri(x, 460, 460, GIRIS).flatMap((q) => (q.t === "yazi" ? [q.metin] : []));
    expect(yazilar(c as Cizim).join(" ")).not.toMatch(/\d+ da/);
    expect(gorselAciklamasi(s, 0)).toMatch(/sayı eklenmedi/);
    const sureli = cizimleri(
      { ...s, maddeler: ["Ece 12 dakika, Can 18 dakika okudu."] },
      0,
    )[0] as Cizim;
    expect(yazilar(sureli)).toEqual(expect.arrayContaining(["12 dakika", "18 dakika"]));
  });
  it("su döngüsü tek manzarada: aşamalar doğru sırada, yönler doğru; ters sıra çizilmez", () => {
    const adim = (ad: string) => ({ ad, simge: "yok" as const });
    const c = (adlar: string[], dongu = true) =>
      ({ tur: "akis", baslik: "Su", dongu, adimlar: adlar.map(adim) }) satisfies Cizim;
    const dogru = c(["Buharlaşma", "Yoğuşma", "Yağış", "Birikme"]);
    expect(suAsamalari(dogru)).toEqual(["buhar", "yogun", "yagis", "birik"]);
    expect(suAsamalari(c(["Yağış", "Birikme", "Buharlaşma", "Yoğuşma"]))).not.toBeNull();
    expect(suAsamalari(c(["Yağış", "Yoğuşma", "Buharlaşma", "Birikme"]))).toBeNull();
    expect(suAsamalari(c(["Isıt", "Karıştır", "Süz"]))).toBeNull();
    const oklar = sekilleri(dogru, 540, 400, COZULMUS).flatMap((q) =>
      q.t === "cizgi" && q.ok ? [q] : [],
    );
    const buhar = oklar.filter((o) => o.renk === "#3F7FA8");
    expect(buhar).toHaveLength(3);
    expect(buhar.every((o) => o.y2 < o.y1)).toBe(true);
    const yagisVeDonus = oklar.filter((o) => o.renk === "#B85634");
    expect(yagisVeDonus.every((o) => o.y2 > o.y1)).toBe(true);
    expect(yagisVeDonus.some((o) => o.x2 < o.x1)).toBe(true);
    const sorulan = sekilleri(dogru, 540, 400, { ...SORULAN, siralat: true });
    expect(sorulan.filter((q) => q.t === "yazi" && q.metin === "?")).toHaveLength(4);
  });
  it("cümle doğal akar: sözcükler kutuda değil, kısa cümle tek satırda", () => {
    const ders = dersler.find(([ad]) => ad === "turkce")?.[1] ?? [];
    const d = slaytDuzeni(ders[2] as Slayt, 2, ders);
    expect(d.maddeler).toEqual([]);
    const l = sekilleri(d.cizimler[0] as Cizim, 888, 400, COZULMUS);
    expect(l.some((q) => q.t === "kutu")).toBe(false);
    const soz = l.flatMap((q) => (q.t === "yazi" && q.grup === "soz" ? [q.y] : []));
    expect(soz.length).toBeGreaterThanOrEqual(2);
    expect(new Set(soz).size).toBe(1);
  });
  it("uygulamadaki cümle görevdir, cevap satırları yüzde yoktur", () => {
    const ders = dersler.find(([ad]) => ad === "turkce")?.[1] ?? [];
    const d = slaytDuzeni(ders[3] as Slayt, 3, ders);
    expect(d.maddeler.join(" ")).not.toMatch(/Mavi kuş\.|Öttü\./);
    expect(d.cevaplar).toEqual(["Kim öttü? Mavi kuş.", "Ne yaptı? Öttü."]);
  });
  it("dönme ve dolanma yan yana; süreleri sorulurken kapalı", () => {
    const ders = dersler.find(([ad]) => ad === "gok")?.[1] ?? [];
    const c = cizimleri(ders[3] as Slayt, 3, ders)[0] as Cizim;
    expect(c.tur === "gok" && c.durum).toBe("donme_dolanma");
    expect(cizimAciklamasi(c, SORULAN)).not.toMatch(/1 gün|1 yıl/);
    expect(cizimAciklamasi(c, YANITLANMIS)).toMatch(/Dönme 1 gün, dolanma 1 yıl/);
    const iki = cizimleri(ders[1] as Slayt, 1, ders)[0] as Cizim;
    expect(iki.tur === "gok" && iki.durum).toBe("iki_dolanma");
  });
  it("“soldan sağa” istenen çizelge yatay durur, istenmeyen metnin yanında kalabilir", () => {
    const ders = dersler.find(([ad]) => ad === "kurtulus")?.[1] ?? [];
    const enler = (s: Slayt, i: number) =>
      slaytDuzeni(s, i, ders).bolgeler.flatMap((b) => (b.t === "cizim" ? [b.kutu.w] : []));
    for (const i of [1, 2]) expect(enler(ders[i] as Slayt, i)[0]).toBeGreaterThanOrEqual(700);
    const s = { ...(ders[2] as Slayt), gorsel: "Olayların tarih çizelgesi." };
    expect(enler(s, 2)[0]).toBeLessThan(700);
  });
  it("modelin “Yok” notu sınıfa yazılmaz", () => {
    const ders = dersler.find(([ad]) => ad === "su")?.[1] ?? [];
    for (const [i, s] of ders.entries())
      expect(cizimleri(s, i, ders).map((c) => c.not ?? null)).not.toContain("Yok");
  });
});

describe("adım numaralarından oluşan sayı doğrusu", () => {
  // The page lists the values in order, so the copy in gercek-planlar.json hides how the saved
  // plan had them; the live slide showed the number line.
  const ders = (degerler: number[]) => {
    const l = structuredClone(gercek.su) as unknown as Slayt[];
    const s = l[3];
    if (s?.cizim?.tur !== "sayi_dogrusu") throw new Error("4. slaydın çizimi değişmiş");
    s.cizim.degerler = degerler;
    return { l, s };
  };

  it("numaralar hangi sırada yazılmış olursa olsun dersin akışı karışık verilir", () => {
    for (const d of [
      [1, 2, 3, 4],
      [1, 3, 2, 4],
      [4, 3, 2, 1],
      [2, 4, 1, 3],
    ]) {
      const { l, s } = ders(d);
      const g = slaytGorseli(s, 3, l);
      expect([d, g.cizimler.map((c) => c.cizim.tur)]).toEqual([d, ["akis"]]);
      expect(g.eksikler.join(" ")).toMatch(/karışık verildi/);
      expect(gorselDurumu(s, 3, l)).toBe("Kısmen uygulandı");
    }
  });

  it("dersin kendi sayıları sayı doğrusunda kalır", () => {
    const cizim: Cizim = {
      tur: "sayi_dogrusu",
      baslik: "Sayılar",
      birim: "",
      degerler: [3, 1, 2],
    };
    const maddede = slayt("Sayıların yerini gösteren çizim.", ["3, 1 ve 2 nerede durur?"], {
      cizim,
    });
    const oneride = slayt("Sayı doğrusu üzerinde üç nokta.", ["Bu sayılar nerede durur?"], {
      cizim,
    });
    const kesirli = slayt("Sıralı noktalar.", ["Hangisi daha büyük?"], {
      cizim: { ...cizim, degerler: [0.5, 1, 2] },
    });
    for (const s of [maddede, oneride, kesirli])
      expect(cizimleri(s).map((c) => c.tur)).toEqual(["sayi_dogrusu"]);
  });
});

describe("nesneleri saymanın göstermediği durumlar (canlıda çıkan 7. sınıf Fen planı)", () => {
  const tablo: Cizim = {
    tur: "karsilastirma",
    baslik: "Enerji türleri",
    sol: "Kinetik",
    sag: "Potansiyel",
    satirlar: [{ ozellik: "Neye bağlı", sol: "Hareket", sag: "Konum" }],
  };
  const toplar: Cizim = {
    tur: "nesneler",
    baslik: "Toplar",
    birim: "",
    gruplar: [{ nesne: "top", adet: 3 }],
  };

  it.each([
    "Yana doğru itilen 2 aynı kutu; biri hareket eden, diğeri yerinde duran.",
    "Yan yana 3 hareket eden top ve 3 yüksekte duran top.",
    "Yukarıda 2 top ve aşağıda 3 salıncak; biri hareketli, biri durgun.",
  ])("%s", (oneri) => {
    for (const sira of [0, 2, 3, 4]) {
      for (const cizim of [undefined, toplar]) {
        const s = slayt(oneri, ["Hareket eden cismin kinetik enerjisi vardır."], {
          ...(cizim ? { cizim } : {}),
        });
        expect(cizimleri(s, sira)).toEqual([]);
        expect(gorselDurumu(s, sira)).toBe("Çizilemedi");
        expect(gorselAciklamasi(s, sira)).toMatch(/hareketi ya da yüksekliği/);
      }
      // The plan's own table says what the balls could not.
      const s = slayt(oneri, ["Hareket eden cismin kinetik enerjisi vardır."], { cizim: tablo });
      expect(cizimleri(s, sira).map((c) => c.tur)).toEqual(["karsilastirma"]);
      expect(gorselDurumu(s, sira)).toBe("Kısmen uygulandı");
    }
  });

  it("saymak için verilen nesneler çizilmeye devam eder", () => {
    for (const oneri of [
      "Yukarıda 3 elma, aşağıda 2 elma.",
      "Kişi başına düşen 3 elma.",
      "Masada duran 5 kalem.",
    ])
      expect([oneri, cizimleri(slayt(oneri)).map((c) => c.tur)]).toEqual([oneri, ["nesneler"]]);
  });

  it("“iki farklı konumda” yer edatı sorusu sayılmaz", () => {
    const s = slayt("Aynı kutu; biri 2 metre, diğeri 4 metre ileride iki farklı konumda.", [
      "Yol uzarsa yapılan iş artar.",
    ]);
    expect(gorselAciklamasi(s, 1) ?? "").not.toMatch(/masanın altında/);
  });

  it("adet yalnızca adet sorulduğunda cevaptır", () => {
    const sor = (madde: string) => cevapNotu(slayt("Yan yana 2 top.", [madde]), 3);
    expect(sor("Bu toplar hangi enerjiye sahiptir?")).toBeNull();
    expect(sor("Kaç top var?")).toBe("2 top");
  });
});

describe("canlı -13 planlarında kalan kusurlar", () => {
  const kartlar: Cizim = {
    tur: "kartlar",
    baslik: "Problemler",
    kartlar: [
      { ust: "125 + 78", alt: "kitap sayısı", nesne: "kitap" },
      { ust: "250 - 96", alt: "kalan para", nesne: "anahtar" },
    ],
  };
  const problemler = ["125 kitap geldi, sonra 78 kitap daha geldi. Toplam kaç kitap oldu?"];

  it("uygulama kartları yapılacak işlemi sınıfa göstermez, öğretmene söyler", () => {
    const s = slayt("Üçlü problem kartı.", problemler, { cizim: kartlar });
    expect(cizimleri(s, 3).map((c) => c.tur)).not.toContain("kartlar");
    expect(gorselAciklamasi(s, 3)).toMatch(/işlemler sorunun cevabını verdiği.*125 \+ 78/);
    const acik = slayt("Üçlü problem kartı.", ["125 + 78 ve 250 - 96 işlemlerini yap."], {
      cizim: kartlar,
    });
    expect(cizimleri(acik, 3).map((c) => c.tur)).toEqual(["kartlar"]);
  });

  it("slaytta adı geçmeyen nesnenin resmi karta konmaz", () => {
    const c = tek(slayt("Üçlü problem kartı.", problemler, { cizim: kartlar }), "kartlar");
    expect(c.kartlar.map((k) => k.nesne ?? null)).toEqual(["kitap", null]);
  });

  it("özet haritası coğrafi harita sayılmaz; planın haritası varsa dallar sorulmaz", () => {
    const cizim: Cizim = {
      tur: "kavram_haritasi",
      baslik: "Özet",
      merkez: "sözün ezgisi",
      dallar: [
        { ad: "ezgi", aciklama: "ses düzeni" },
        { ad: "ahenk", aciklama: "uyum" },
      ],
    };
    for (const oneri of [
      "Ezgi, ahenk ve türküyü merkeze alan kısa özet haritası.",
      "Ezgi ile ahenk arasındaki ilişkiyi gösteren kavram haritası.",
    ]) {
      const s = slayt(oneri, ["Ezgi, sözün ses düzenidir."], { cizim });
      expect(cizimleri(s, 4).map((c) => c.tur)).toEqual(["kavram_haritasi"]);
      expect(gorselAciklamasi(s, 4) ?? "").not.toMatch(/Harita çizilmedi|Haritanın dalları/);
    }
    expect(gorselAciklamasi(slayt("Türkiye haritasında bölgeler."), 2)).toMatch(/Harita/);
  });

  it("beş dallı haritada uzun sözcük bölünmez (7. sınıf Fen, 5. slayt)", () => {
    const dal = (ad: string, aciklama: string) => ({ ad, aciklama });
    const s: Slayt = {
      ...slayt("İş, kinetik ve potansiyel enerjiyi birbirine bağlayan üç kutulu özet şeması.", [
        "Fiziksel anlamda iş, kuvvet ve yer değiştirme birlikte olduğunda yapılır.",
        "Kinetik enerji hareketle, potansiyel enerji yükseklikle ilişkilidir.",
        "Aynı kuvvetle daha uzun yol alındığında yapılan iş neden değişir?",
      ]),
      baslik: "Bugün iş ve enerji için ne söyleyebilirsin?",
      cizim: {
        tur: "kavram_haritasi",
        baslik: "İş ve enerji",
        merkez: "iş",
        dallar: [
          dal("kuvvet", "hareket başlatır"),
          dal("yer değiştirme", "işi belirler"),
          dal("enerji", "aktarılır"),
          dal("kinetik enerji", "hareketle ilgilidir"),
          dal("potansiyel enerji", "yükseklikle ilgilidir"),
        ],
      },
    };
    const d = slaytDuzeni(s, 4);
    expect(d.cizimler.map((c) => c.tur)).toEqual(["kavram_haritasi"]);
    const b = d.bolgeler.find((x) => x.t === "cizim");
    if (b?.t !== "cizim") throw new Error("çizim yok");
    const yazilar = JSON.stringify(sekilleri(b.cizim, b.kutu.w, b.kutu.h, varsayilanDurum(d)));
    expect(yazilar).toContain("değiştirme");
    expect(yazilar).not.toMatch(/\p{L}-"/u);
  });
});

describe("uygulama slaytında cevap erken görünmez (Birim kesirleri karşılaştırma, 4. slayt)", () => {
  const s: Slayt = {
    ...slayt("0 ile 1 arasında sayı doğrusu; üzerinde 1/3 ve 1/4.", [
      "0 ile 1 arasını düşün.",
      "1/4, 1/3’ten solda kalır.",
      "1/3, 1/4’ten sağda kalır.",
    ]),
    baslik: "Sayı doğrusunda nerede dururlar?",
  };
  const d = slaytDuzeni(s, 3);

  it("cevap kapalıyken görev ve soru durur, sonuç yazmaz", () => {
    expect(d.maddeler).toEqual([
      "0 ile 1 arasını düşün.",
      "1/3 ve 1/4 kesirlerini sayı doğrusuna yerleştir.",
      "Hangi kesir daha büyüktür? Neden?",
    ]);
    const yuz = render(<SlaytYuzu slayt={s} sira={3} toplam={5} sunumda ipucuAcik />).container;
    expect(yuz.textContent).toContain("İpucu");
    expect(yuz.textContent).not.toMatch(/solda|sağda|büyüktür\.|küçülür/);
  });

  it("cevapla birlikte metin ve gerekçe açılır", () => {
    expect(d.cevapVar).toBe(true);
    expect(d.cevaplar.join(" ")).toBe(
      "1/4, 1/3’ten solda kalır. 1/3, 1/4’ten büyüktür. Payda büyüdükçe bütün daha çok parçaya bölünür; her parça küçülür.",
    );
    const yuz = render(<SlaytYuzu slayt={s} sira={3} toplam={5} sunumda cevapAcik />).container;
    expect(yuz.textContent).toContain("büyüktür.");
  });

  it("PowerPoint'te cevap slaytta değil, konuşmacı notunda", () => {
    expect(JSON.stringify(d.bolgeler)).not.toMatch(/solda kalır|sağda kalır/);
    expect(konusmaciNotu(s, true, 3)).toContain("solda kalır");
  });

  it("öteki konularda da: hesaplanabilen kıyas ve yapılmış işlem gizlenir, veri gizlenmez", () => {
    const acik = (maddeler: string[]) => slaytDuzeni(slayt("Kısa metin.", maddeler), 3).maddeler;
    expect(acik(["125 ve 78 kitap var.", "125 + 78 = 203", "Toplam kaç kitap oldu?"])).toEqual([
      "125 ve 78 kitap var.",
      "Toplam kaç kitap oldu?",
    ]);
    expect(acik(["7, 5’ten büyüktür.", "Hangisi önce gelir?"])).toEqual(["Hangisi önce gelir?"]);
    for (const veri of [
      ["3 + 4 = 8", "Bu işlem doğru mu?"],
      ["x + 5 = 8 denklemini çöz.", "x kaçtır?"],
      ["1. durum: 4 N kuvvetle kutu 2 m ilerliyor.", "Yapılan iş nasıl değişir?"],
      ["Ali 12, Can 15 yaşında.", "Aralarında kaç yaş var?"],
    ])
      expect(acik(veri)).toEqual(veri);
  });
});

describe("fen görselleri: hareket, enerji yolu ve dönüşüm tablosu", () => {
  it("azalan sıçrama yükseklikleri: zemin, dört yay ve giderek alçalan tepe", () => {
    const s = slayt("Bir topun art arda azalan sıçrama yükseklikleri.");
    const c = tek(s, "top_hareketi", 0);
    expect([c.sahne, gorselDurumu(s, 0)]).toEqual(["sicrama", "Öneri uygulandı"]);
    const l = sekilleri(c, 560, 380, COZULMUS);
    const tepe = l.flatMap((x) =>
      x.t === "yol" ? [Math.min(...x.noktalar.map((n) => n[1]))] : [],
    );
    expect(tepe).toHaveLength(4);
    expect(tepe).toEqual([...tepe].sort((p, q) => p - q));
    expect(new Set(tepe).size).toBe(4);
    expect(l.filter((x) => x.t === "cizgi" && x.ok)).toHaveLength(4);
    expect(cizimAciklamasi(c, COZULMUS)).not.toMatch(/\d/);
  });

  it("düşen topun enerjisi: oklu yol, korunum yazılı; uygulamada adlar gizli", () => {
    const s = slayt(
      "Düşen topun enerjisinin hareket, ısınma ve ses ile ilişkisini gösteren oklu diyagram.",
    );
    const c = tek(s, "top_hareketi", 1);
    expect([c.sahne, gorselDurumu(s, 1)]).toEqual(["enerji", "Öneri uygulandı"]);
    for (const [en, boy] of [
      [1000, 260],
      [480, 380],
      [330, 360],
    ] as const) {
      const yazi = JSON.stringify(sekilleri(c, en, boy, COZULMUS));
      for (const ad of ["Kinetik", "Çarpışma", "Isı", "Ses", "korunur"]) expect(yazi).toContain(ad);
      expect(JSON.stringify(sekilleri(c, en, boy, SORULAN))).not.toMatch(/Kinetik|Isı|Ses"/);
    }
    expect(cizimAciklamasi(c, SORULAN)).not.toMatch(/kinetik|ısı/);
  });

  it("örneklerin enerji dönüşümleri tablo olur; uygulamada son sütun boştur", () => {
    const oneri =
      "Top, sarkaç ve elleri birbirine sürtme örneklerinin enerji dönüşümlerini karşılaştıran tablo.";
    const c = tek(slayt(oneri), "tablo");
    expect([c.basliklar, ...c.satirlar]).toEqual([
      ["Olay", "Başlangıç", "Dönüşüm"],
      ["Düşen top", "Potansiyel enerji", "Kinetik enerji"],
      ["Sarkaç", "Potansiyel enerji", "Kinetik enerji ve tersi"],
      ["Elleri sürtme", "Mekanik enerji", "Termal enerji"],
    ]);
    expect(gorselDurumu(slayt(oneri), 2)).toBe("Öneri uygulandı");
    expect(tek(slayt(oneri), "tablo", 3).satirlar.map((r) => r[2])).toEqual(["?", "?", "?"]);
    expect(gorselAciklamasi(slayt(oneri), 3)).toMatch(/Sarkaç: Kinetik enerji ve tersi/);
  });

  it("hareket anlatan öneriye tek nesne resmi konmaz, nedeni yazılır", () => {
    const s = slayt("Topun hareketi.");
    expect(slaytGorseli(s, 0).motifler).toEqual([]);
    expect(gorselDurumu(s, 0)).toBe("Çizilemedi");
    expect(gorselAciklamasi(s, 0)).toMatch(/bir hareketi anlatıyor/);
  });
});
