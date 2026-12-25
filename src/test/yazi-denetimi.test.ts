import { describe, expect, it } from "vitest";

import { yabanciYazi, yabanciYaziVar } from "@/lib/yazi-denetimi";

describe("yabanciYazi", () => {
  it("passes Turkish text with numbers, symbols and Greek letters", () => {
    expect(yabanciYazi("Çember: çevre = 2πr, açı 90°, Δt ≈ 3 sn, hız → 5 m/s; ğüşıöç ĞÜŞİÖÇ")).toBe(
      false,
    );
    expect(yabanciYazi("My favourite season is spring. – “Naïve” café")).toBe(false);
  });

  it("catches a word from another alphabet inside a Turkish sentence", () => {
    // Seen on the live site in a lesson plan written by the fast model.
    expect(yabanciYazi("Sayıları küçükten büyüğe ya da մեծükten küçüğe dizme işlemidir.")).toBe(
      true,
    );
    expect(yabanciYazi("Bu çok важный bir kavramdır.")).toBe(true);
    expect(yabanciYazi("Enerji 能量 korunur.")).toBe(true);
  });

  it("lets Arabic stand on its own but not glued to Latin letters", () => {
    expect(yabanciYazi("Besmele: بسم الله")).toBe(false);
    expect(yabanciYazi("büyüكten küçüğe")).toBe(true);
  });
});

describe("yabanciYaziVar", () => {
  it("looks inside objects and lists", () => {
    const plan = { hedefler: ["Ortancayı bulur."], slaytlar: [{ maddeler: ["մեծ sayı"] }] };
    expect(yabanciYaziVar(plan)).toBe(true);
    expect(yabanciYaziVar({ hedefler: ["Ortancayı bulur."], sure: 40, bos: null })).toBe(false);
    expect(yabanciYaziVar(null)).toBe(false);
  });
});
