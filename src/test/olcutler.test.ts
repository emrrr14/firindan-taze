import { describe, expect, it } from "vitest";

import { OLCUT_ADLARI } from "@/lib/kompozisyon-schema";
import {
  OLCUT_SETLERI,
  OLCUT_TURLERI,
  OlcutlerSema,
  dersinOlcutTuru,
  olcutHatalari,
  olcutlerDegisti,
  setinOlcutleri,
} from "@/lib/olcutler";
import { konununOlcutTuru as konuTuru } from "@/lib/olcutler";

describe("subject-aware criteria", () => {
  it("judges a science lesson on scientific accuracy", () => {
    expect(dersinOlcutTuru("fen")).toBe("fen");
    expect(dersinOlcutTuru("fizik")).toBe("fen");
    expect(setinOlcutleri("fen").map((o) => o.ad)).toEqual([
      "Bilimsel doğruluk",
      "Kavramların doğru kullanımı",
      "Kanıt ve örneklerle açıklama",
      "Anlatım ve dil",
    ]);
  });

  it("maps every course of the programme to a set", () => {
    const beklenen: Record<string, string> = {
      turkce: "turkce",
      edebiyat: "turkce",
      matematik: "matematik",
      fen: "fen",
      fizik: "fen",
      kimya: "fen",
      biyoloji: "fen",
      sosyal: "sosyal",
      "hayat-bilgisi": "sosyal",
      din: "sosyal",
      inkilap: "sosyal",
      tarih: "sosyal",
      cografya: "sosyal",
      felsefe: "sosyal",
      ingilizce: "yabanci-dil",
    };
    for (const [kod, tur] of Object.entries(beklenen)) expect(dersinOlcutTuru(kod)).toBe(tur);
  });

  it("does not guess the subject of a typed topic", () => {
    expect(dersinOlcutTuru(undefined)).toBe("genel");
    expect(dersinOlcutTuru("bilinmeyen")).toBe("genel");
  });

  it("keeps the general set equal to the criteria of evaluations saved before", () => {
    expect(setinOlcutleri("genel").map((o) => o.ad)).toEqual([...OLCUT_ADLARI]);
  });

  it("every set has four differently named, explained criteria that pass the schema", () => {
    for (const tur of OLCUT_TURLERI) {
      const olcutler = setinOlcutleri(tur);
      expect(OlcutlerSema.safeParse(olcutler).success, tur).toBe(true);
      expect(
        olcutler.every((o) => o.aciklama.endsWith("?")),
        tur,
      ).toBe(true);
      expect(olcutHatalari(olcutler), tur).toEqual([]);
      expect(olcutlerDegisti(tur, olcutler), tur).toBe(false);
    }
  });

  it("gives a copy, so editing never changes the defaults", () => {
    const olcutler = setinOlcutleri("fen");
    olcutler[0]!.ad = "Değişti";
    expect(OLCUT_SETLERI.fen.olcutler[0].ad).toBe("Bilimsel doğruluk");
    expect(olcutlerDegisti("fen", olcutler)).toBe(true);
  });
});

describe("criteria the teacher edited", () => {
  it("names what is wrong, by criterion", () => {
    const olcutler = setinOlcutleri("turkce");
    olcutler[0]!.ad = " ";
    olcutler[2]!.ad = "dil ve YAZIM";
    olcutler[1]!.aciklama = "x".repeat(161);
    expect(olcutHatalari(olcutler)).toEqual([
      { sira: 0, mesaj: "Ölçüt adını yazın (en az 2 karakter)." },
      { sira: 1, mesaj: "Açıklama en fazla 160 karakter olabilir." },
      { sira: 3, mesaj: "Bu ad başka bir ölçütte kullanılıyor." },
    ]);
    olcutler[0]!.ad = "Dil ve yazım";
    expect(olcutHatalari(olcutler).map((h) => h.sira)).toEqual([1, 2, 3]);
    expect(OlcutlerSema.safeParse(olcutler).success).toBe(false);
  });

  it("cleans names and explanations on the way to the server", () => {
    const olcutler = setinOlcutleri("matematik");
    olcutler[1] = { ad: "  Akıl   yürütme\n", aciklama: "  Gerekçe  var mı? " };
    const r = OlcutlerSema.safeParse(olcutler);
    expect(r.success && r.data[1]).toEqual({ ad: "Akıl yürütme", aciklama: "Gerekçe var mı?" });
    expect(OlcutlerSema.safeParse(olcutler.slice(0, 3)).success).toBe(false);
  });
});

describe("konununOlcutTuru", () => {
  it("reads the subject of a typed topic when its words leave no doubt", () => {
    expect(konuTuru("Kitap okuma sürelerinde aritmetik ortalama ve ortanca")).toBe("matematik");
    expect(konuTuru("Kesirlerle toplama işlemi")).toBe("matematik");
    expect(konuTuru("Bisiklette enerji dönüşümleri ve sürtünme kuvveti")).toBe("fen");
    expect(konuTuru("Fotosentez")).toBe("fen");
    expect(konuTuru("Osmanlı Devleti'nin kuruluşu")).toBe("sosyal");
    expect(konuTuru("Paragrafta ana düşünce")).toBe("turkce");
    expect(konuTuru("Simple present tense")).toBe("yabanci-dil");
  });

  it("stays with the general set when the words do not single out one subject", () => {
    expect(konuTuru("Mevsimler nasıl oluşur ve tarih boyunca nasıl ölçüldü?")).toBe("genel");
    expect(konuTuru("Arkadaşlık")).toBe("genel");
    expect(konuTuru("Okulumuzu tanıyalım")).toBe("genel");
    expect(konuTuru("")).toBe("genel");
    expect(konuTuru(undefined)).toBe("genel");
  });

  it("matches whole words where a beginning would mislead", () => {
    // "oran" must not match "Oranges", "ses" must not match "sesli harfler" as science.
    expect(konuTuru("Oranges and apples")).toBe("genel");
    expect(konuTuru("Açıklama yazma")).toBe("genel");
  });
});
