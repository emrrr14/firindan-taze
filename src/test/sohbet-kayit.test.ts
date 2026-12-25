import { describe, expect, it } from "vitest";

import { dersAnahtari } from "@/lib/ders";
import { yanitiEkle, type Satir } from "@/lib/sohbet-kayit";

const yanit = {
  yanit: "Mevsimler, Dünya'nın eksen eğikliği yüzünden oluşur.",
  tur: "aciklama" as const,
  alistirma: false,
  ipucu_duzeyi: 0 as const,
  oneriler: [],
};
const satirlar: Satir[] = [{ rol: "ogrenci", icerik: "Bu konuyu kısaca anlatır mısın?" }];
const gonderilen = dersAnahtari({ sinif: 5, konu: "Mevsimler" });

describe("yanitiEkle", () => {
  it("ders aynıysa yanıtı listeye ekler", () => {
    expect(yanitiEkle(satirlar, yanit, gonderilen, gonderilen)).toEqual([
      ...satirlar,
      { rol: "asistan", yanit },
    ]);
  });

  it.each([
    ["konu", dersAnahtari({ sinif: 5, konu: "Gezegenler" })],
    ["sınıf", dersAnahtari({ sinif: 6, konu: "Mevsimler" })],
    ["öğrenme çıktısı", "7|t429|FB.7.2.1"],
  ])("istek sürerken %s değişmişse yanıtı eklemez", (_ad, guncel) => {
    const yeniDersinSohbeti: Satir[] = [];
    expect(yanitiEkle(yeniDersinSohbeti, yanit, gonderilen, guncel)).toBe(yeniDersinSohbeti);
  });

  it("ders kaldırılmışsa yanıtı eklemez", () => {
    expect(yanitiEkle(satirlar, yanit, gonderilen, null)).toBe(satirlar);
  });
});
