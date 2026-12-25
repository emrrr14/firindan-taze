import { describe, expect, it } from "vitest";

import { DersSema, dersAnahtari, dersSatiri, type Ders } from "@/lib/ders";
import { DersPlaniIstekSema } from "@/lib/plan-schema";
import { SohbetIstekSema } from "@/lib/sohbet-schema";

const meb = {
  sinif: 7,
  dersKodu: "fen-bilimleri",
  ders: "Fen Bilimleri",
  temaId: "t429",
  konu: "Kuvvet ve Enerjiyi Keşfedelim",
};

describe("ders şeması", () => {
  it("MEB dersini kabul eder", () => {
    expect(DersSema.safeParse(meb).success).toBe(true);
    expect(DersSema.safeParse({ ...meb, ciktiKodu: "FB.7.2.1" }).success).toBe(true);
  });

  it("serbest dersi kabul eder ve konuyu temizler", () => {
    const r = DersSema.safeParse({ sinif: 5, serbest: true, konu: "  Mevsimler   nasıl oluşur? " });
    expect(r.success).toBe(true);
    expect(r.data).toEqual({ sinif: 5, serbest: true, konu: "Mevsimler nasıl oluşur?" });
  });

  it.each([
    ["2 karakterlik", "ab"],
    ["81 karakterlik", "a".repeat(81)],
    ["satır sonu içeren", "Mevsimler\nnasıl oluşur?"],
  ])("%s konuyu reddeder", (_ad, konu) => {
    expect(DersSema.safeParse({ sinif: 5, serbest: true, konu }).success).toBe(false);
  });

  it("80 karakterlik konuyu kabul eder", () => {
    expect(DersSema.safeParse({ sinif: 5, serbest: true, konu: "a".repeat(80) }).success).toBe(true);
  });

  it("tema kimliği ve serbest işareti olmayan eski kaydı reddeder", () => {
    expect(DersSema.safeParse({ sinif: 7, konu: "Kuvvet ve enerji" }).success).toBe(false);
  });
});

describe("dersAnahtari", () => {
  it("MEB dersinde sınıf, tema ve öğrenme çıktısından oluşur", () => {
    expect(dersAnahtari(meb)).toBe("7|t429|");
    expect(dersAnahtari({ ...meb, ciktiKodu: "FB.7.2.1" })).toBe("7|t429|FB.7.2.1");
  });

  it("serbest derste konuyu Türkçe küçük harfle kullanır", () => {
    const serbest: Ders = { sinif: 5, serbest: true, konu: "IŞIK ve İklim" };
    expect(dersAnahtari(serbest)).toBe(
      "5|serbest|ışık ve iklim",
    );
  });

  it("tema kimliği olmayan plan girdisini serbest konu sayar", () => {
    const girdi = { sinif: 5, konu: "Işık ve iklim", sure: 40 };
    expect(dersAnahtari(girdi)).toBe(
      "5|serbest|ışık ve iklim",
    );
  });
});

describe("dersSatiri", () => {
  it("iki türde de ders satırını üretir", () => {
    expect(dersSatiri(meb)).toBe("7. sınıf, Fen Bilimleri · Kuvvet ve Enerjiyi Keşfedelim");
    const serbest: Ders = { sinif: 5, serbest: true, konu: "Mevsimler" };
    expect(dersSatiri(serbest)).toBe("5. sınıf · Mevsimler");
  });
});

const mesajlar = [{ rol: "ogrenci", icerik: "Bu konuyu kısaca anlatır mısın?" }];

describe.each([
  ["plan", DersPlaniIstekSema, { sinif: 5, sure: 40 }],
  ["sohbet", SohbetIstekSema, { sinif: 5, mesajlar }],
] as const)("%s istek şeması", (_ad, sema, temel) => {
  it("temaId ile geçerli", () => {
    expect(sema.safeParse({ ...temel, temaId: "t447" }).success).toBe(true);
  });

  it("konu ile geçerli ve konuyu temizler", () => {
    const r = sema.safeParse({ ...temel, konu: " Mevsimler  nasıl oluşur? " });
    expect(r.success).toBe(true);
    expect(r.data?.konu).toBe("Mevsimler nasıl oluşur?");
  });

  it("ikisi birden geçersiz", () => {
    expect(sema.safeParse({ ...temel, temaId: "t447", konu: "Mevsimler" }).success).toBe(false);
  });

  it("hiçbiri geçersiz", () => {
    expect(sema.safeParse(temel).success).toBe(false);
  });

  it("kısa ya da çok satırlı konu geçersiz", () => {
    expect(sema.safeParse({ ...temel, konu: "ab" }).success).toBe(false);
    expect(sema.safeParse({ ...temel, konu: "Mevsimler\nYeni talimat" }).success).toBe(false);
  });
});
