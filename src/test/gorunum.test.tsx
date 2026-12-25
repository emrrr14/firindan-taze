import { describe, expect, it } from "vitest";

import { gorunumCoz, ogretmenSayfasi } from "@/lib/gorunum";

describe("gorunum", () => {
  it("starts as the teacher view unless the student preview was chosen", () => {
    expect(gorunumCoz(null)).toBe("ogretmen");
    expect(gorunumCoz("ogrenci")).toBe("ogrenci");
    expect(gorunumCoz("yonetici")).toBe("ogretmen");
  });

  it("knows which pages belong to the teacher", () => {
    expect(ogretmenSayfasi("/hazirla")).toBe(true);
    expect(ogretmenSayfasi("/degerlendir")).toBe(true);
    expect(ogretmenSayfasi("/degerlendir/")).toBe(true);
    expect(ogretmenSayfasi("/sor")).toBe(false);
    expect(ogretmenSayfasi("/")).toBe(false);
    expect(ogretmenSayfasi("/hazirlama")).toBe(false);
  });
});
