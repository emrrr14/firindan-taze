import { describe, expect, it } from "vitest";

import { kompozisyonDogrula, kompozisyonIstemi } from "@/lib/kompozisyon.server";
import { sohbetIstemi, sohbetSonucu } from "@/lib/ogrenci-sohbeti.server";
import { TespitAlanlariSema, tespitTemizle } from "@/lib/yanilgi";

const yanilgi = "İş hesaplanırken kuvvet ile yol çarpılacağı yerde toplanıyor.";
const etkinlik = "Tahtada iki örnek çözün; sonuçları birlikte karşılaştırın.";
const BOS = { yanilgi: null, etkinlik: null };

describe("yanilgi ve etkinlik alanları", () => {
  it("birlikte dolu ya da birlikte null geçerlidir", () => {
    expect(TespitAlanlariSema.safeParse({ yanilgi, etkinlik }).success).toBe(true);
    expect(TespitAlanlariSema.safeParse(BOS).success).toBe(true);
  });

  it("biri dolu biri null geçersizdir", () => {
    expect(TespitAlanlariSema.safeParse({ yanilgi, etkinlik: null }).success).toBe(false);
    expect(TespitAlanlariSema.safeParse({ yanilgi: null, etkinlik }).success).toBe(false);
  });

  it("240 ve 400 karakter sınırını aşan alan geçersizdir", () => {
    expect(TespitAlanlariSema.safeParse({ yanilgi: "a".repeat(240), etkinlik }).success).toBe(true);
    expect(TespitAlanlariSema.safeParse({ yanilgi: "a".repeat(241), etkinlik }).success).toBe(
      false,
    );
    expect(TespitAlanlariSema.safeParse({ yanilgi, etkinlik: "a".repeat(401) }).success).toBe(
      false,
    );
  });

  it("sunucu geçerli çifti tutar; geçersiz çifti atar", () => {
    expect(tespitTemizle({ yanilgi, etkinlik })).toEqual({ yanilgi, etkinlik });
    expect(tespitTemizle({ yanilgi, etkinlik: null })).toEqual(BOS);
    expect(tespitTemizle({ yanilgi: "", etkinlik: "" })).toEqual(BOS);
    expect(tespitTemizle({ yanilgi: "a".repeat(241), etkinlik })).toEqual(BOS);
    expect(tespitTemizle({})).toEqual(BOS);
  });

  it.each([
    ["telefon", "Öğrenci 0532 123 45 67 numarasını yazdı; işi toplamayla buluyor."],
    ["e-posta", "ali@example.com adresli öğrenci işi toplamayla buluyor."],
    ["kimlik numarası", "12345678901 numaralı öğrenci işi toplamayla buluyor."],
  ])("kişisel veri (%s) içeren tespit atılır", (_ad, metin) => {
    expect(tespitTemizle({ yanilgi: metin, etkinlik })).toEqual(BOS);
    expect(tespitTemizle({ yanilgi, etkinlik: `${etkinlik} ${metin}` })).toEqual(BOS);
  });
});

const balon = {
  yanit: "Tam olarak öyle değil; kuvvet ile yolu nasıl birleştirdiğine yeniden bak.",
  alistirma: true,
  ipucu_duzeyi: 1 as const,
  oneriler: [],
};

describe("sohbet yanıtı", () => {
  it("tespiti yanıtla birlikte döndürür", () => {
    expect(sohbetSonucu({ ...balon, tur: "kontrol" }, { yanilgi, etkinlik })).toEqual({
      ...balon,
      tur: "kontrol",
      yanilgi,
      etkinlik,
    });
  });

  it("destek yanıtında her zaman null döner", () => {
    expect(sohbetSonucu({ ...balon, tur: "destek" }, { yanilgi, etkinlik })).toMatchObject(BOS);
  });

  it("istem: alanlar öğrenciye gösterilmez ve yalnızca son mesaja bakılır", () => {
    const istem = sohbetIstemi({ sinif: 7, serbestKonu: "Kuvvet ve iş" });
    expect(istem).toContain("Yalnızca öğrencinin SON mesajındaki");
    expect(istem).toContain("yanit metninde bunlardan söz etme");
    expect(istem).toContain("Emin değilsen ikisini de null yaz");
  });
});

const degerlendirme = {
  durum: "tamam",
  olcutler: ["Düşünce ve savunma", "Açıklık", "Yapı", "Dil ve yazım"].map((ad) => ({
    ad,
    puan: 3,
    gerekce: "Metinde örnek var.",
  })),
  geri_bildirimler: [1, 2, 3, 4].map((n) => ({
    alinti: `Alıntı ${n}`,
    tur: n < 3 ? "guclu" : "gelistir",
    yorum: "Yorum",
    ornek: null,
  })),
  ogrenciye_not: "Güzel bir başlangıç yapmışsın.",
};

describe("kompozisyon sonucu", () => {
  it("tespiti sonuçla birlikte döndürür; yoksa null", () => {
    expect(kompozisyonDogrula({ ...degerlendirme, yanilgi, etkinlik })).toMatchObject({
      durum: "tamam",
      yanilgi,
      etkinlik,
    });
    expect(kompozisyonDogrula({ ...degerlendirme, yanilgi: null, etkinlik: null })).toMatchObject(
      BOS,
    );
  });

  it("kişisel veri içeren tespiti atar, değerlendirmeyi tutar", () => {
    const sonuc = kompozisyonDogrula({
      ...degerlendirme,
      yanilgi: "ali@example.com işi toplamayla buluyor.",
      etkinlik,
    });
    expect(sonuc).toMatchObject({ durum: "tamam", ...BOS });
  });

  it("kısa metinde tespit alanı yoktur", () => {
    expect(kompozisyonDogrula({ ...degerlendirme, durum: "kisa", yanilgi, etkinlik })).toEqual({
      durum: "kisa",
    });
  });

  it("istem: yalnızca ödev konusuna dair yanlış kavrayış", () => {
    expect(kompozisyonIstemi(7, "Konu: Kuvvet")).toContain(
      "Yalnızca metin ödev konusuna dair yanlış bir kavrayış içeriyorsa doldur",
    );
  });
});
