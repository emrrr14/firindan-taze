import { describe, expect, it } from "vitest";

import { baslikBicimi, hedefBicimi, planBicimi, terimBicimi } from "@/lib/plan-bicim";

describe("plan-bicim", () => {
  it("drops the full stop at the end of a slide title and keeps a question mark", () => {
    // Both seen on the live site in plans written by the fast model.
    expect(baslikBicimi("Neyi merak ediyoruz.")).toBe("Neyi merak ediyoruz");
    expect(baslikBicimi("Yorulmak iş yapmak mıdır?")).toBe("Yorulmak iş yapmak mıdır?");
    expect(baslikBicimi("  özet ve çıkış ")).toBe("Özet ve çıkış");
  });

  it("ends an objective with a full stop once", () => {
    expect(hedefBicimi("Aritmetik ortalama ve ortanca kavramlarını tanımlar")).toBe(
      "Aritmetik ortalama ve ortanca kavramlarını tanımlar.",
    );
    expect(hedefBicimi("Kategorik ve nicel veriyi ayırt eder.")).toBe(
      "Kategorik ve nicel veriyi ayırt eder.",
    );
  });

  it("capitalises a key term with Turkish letters", () => {
    expect(terimBicimi("kategorik veri")).toBe("Kategorik veri");
    expect(terimBicimi("ısı")).toBe("Isı");
    expect(terimBicimi("iş")).toBe("İş");
    expect(terimBicimi("Nicel veri")).toBe("Nicel veri");
  });

  it("fixes a whole plan and leaves everything else as it was", () => {
    const plan = {
      hedefler: ["Veriyi ayırt eder", "Karar verir."],
      kavramlar: [{ terim: "veri", tanim: "Toplanan bilgidir." }],
      slaytlar: [{ baslik: "Veri türleri.", maddeler: ["Bazı veriler sayı olmaz."], sureDk: 8 }],
      kontrolNotu: "Kontrol edin.",
    };
    expect(planBicimi(plan)).toEqual({
      hedefler: ["Veriyi ayırt eder.", "Karar verir."],
      kavramlar: [{ terim: "Veri", tanim: "Toplanan bilgidir." }],
      slaytlar: [{ baslik: "Veri türleri", maddeler: ["Bazı veriler sayı olmaz."], sureDk: 8 }],
      kontrolNotu: "Kontrol edin.",
    });
  });

  it("takes a single regenerated section", () => {
    expect(planBicimi({ hedefler: ["Ortancayı bulur"] })).toEqual({
      hedefler: ["Ortancayı bulur."],
    });
    expect(planBicimi({})).toEqual({});
  });
});
