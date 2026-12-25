import { describe, expect, it } from "vitest";

import { KONU_MESAJLARI, SerbestKonuSema, konuDurumu } from "@/lib/ders";

describe("konuDurumu", () => {
  it("tells an empty, a short and a long topic apart", () => {
    expect(konuDurumu("").hata).toBe("bos");
    expect(konuDurumu("   ").hata).toBe("bos");
    expect(konuDurumu("ab").hata).toBe("kisa");
    expect(konuDurumu("abc").hata).toBeNull();
    expect(konuDurumu("x".repeat(80)).hata).toBeNull();
    expect(konuDurumu("x".repeat(81)).hata).toBe("uzun");
  });

  it("says the limit, not the minimum, for a 92-character topic", () => {
    const konu =
      "Kitap okuma sürelerinde aritmetik ortalama ve ortanca kavramlarının günlük hayatta kullanımı";
    expect(konu.length).toBe(92);
    const durum = konuDurumu(konu);
    expect(durum).toEqual({ uzunluk: 92, hata: "uzun" });
    expect(KONU_MESAJLARI[durum.hata ?? "bos"]).toBe("Konu en fazla 80 karakter olabilir.");
  });

  it("counts Turkish letters as one character each, after collapsing spaces", () => {
    expect(konuDurumu("  Işık   ve  gölge ")).toEqual({ uzunluk: 13, hata: null });
    expect(konuDurumu("ÇĞİÖŞÜçğıöşü").uzunluk).toBe(12);
  });

  it("agrees with what the server accepts", () => {
    const ornekler = [
      "",
      "  ",
      "ab",
      "abc",
      "Mevsimler nasıl oluşur?",
      "x".repeat(80),
      "x".repeat(81),
      `${"x ".repeat(60)}`,
      "iki\nsatır",
      "x".repeat(401),
    ];
    for (const o of ornekler) {
      expect(konuDurumu(o).hata === null, JSON.stringify(o)).toBe(
        SerbestKonuSema.safeParse(o).success,
      );
    }
  });
});
