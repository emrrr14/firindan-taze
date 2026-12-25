import { describe, expect, it } from "vitest";

import type { Ek, Plan } from "@/lib/plan-schema";
import {
  dagit,
  dakikaOku,
  ekSuresi,
  esitBol,
  hedefiKorumaOnerisi,
  notunSuresi,
  sureEtiketi,
  sureOzeti,
  sureleriHedefeGetir,
  sureleriTamamla,
  sureleriUygula,
} from "@/lib/sure";

const slayt = (sureDk: number | undefined, ogretmenNotu?: string) => ({
  baslik: "Başlık",
  maddeler: ["Bir", "İki"],
  gorsel: "Görsel",
  ...(ogretmenNotu !== undefined ? { ogretmenNotu } : {}),
  ...(sureDk !== undefined ? { sureDk } : {}),
});
const planYap = (sureler: (number | undefined)[], notlar: (string | undefined)[] = []): Plan => ({
  hedefler: ["a", "b", "c"],
  kavramlar: [],
  slaytlar: sureler.map((s, i) => slayt(s, notlar[i])),
  sorular: [],
  yanilgi: { yanilgi: "y", cozum: "c" },
  kontrolNotu: "k",
});
const ek = (sureDk?: number): Ek => ({
  id: `e${sureDk ?? "x"}`,
  yanilgi: "y",
  etkinlik: "e",
  onayli: false,
  ...(sureDk !== undefined ? { sureDk } : {}),
});
const toplam = (d: number[]) => d.reduce((t, s) => t + s, 0);

describe("sureOzeti", () => {
  it("adds the five slides up to the lesson", () => {
    const o = sureOzeti(planYap([5, 7, 8, 13, 7]), [], 40);
    expect(o).toEqual({ hedef: 40, ders: 40, ek: 0, toplam: 40, dersHedefte: true });
    expect(sureEtiketi(o)).toBe("40 dk");
  });

  it("a 40-minute lesson with a 5-minute activity is a 45-minute plan", () => {
    const o = sureOzeti(planYap([5, 7, 8, 13, 7]), [ek(5)], 40);
    expect(o.toplam).toBe(45);
    expect(o.dersHedefte).toBe(true);
    expect(sureEtiketi(o)).toBe("45 dk (40 dk ders + 5 dk pekiştirme)");
  });

  it("an activity saved before minutes were stored counts as 5 minutes", () => {
    expect(ekSuresi(ek())).toBe(5);
    expect(sureOzeti(planYap([8, 8, 8, 8, 8]), [ek(), ek(3)], 40).ek).toBe(8);
  });

  it("removing the activity or editing a slide changes the total", () => {
    const plan = planYap([5, 7, 8, 13, 7]);
    expect(sureOzeti(plan, [ek(5)], 40).toplam).toBe(45);
    expect(sureOzeti(plan, [], 40).toplam).toBe(40);
    const kisa = sureleriUygula(plan, [5, 7, 8, 10, 7]);
    const o = sureOzeti(kisa, [], 40);
    expect(o.toplam).toBe(37);
    expect(o.dersHedefte).toBe(false);
  });
});

describe("dagit", () => {
  it("keeps the proportions and the exact total", () => {
    const yeni = dagit([5, 7, 8, 13, 7], 35);
    expect(yeni).toEqual([4, 6, 7, 12, 6]);
    expect(toplam(yeni ?? [])).toBe(35);
  });

  it("never goes under the minimum and never returns zero or a negative number", () => {
    const yeni = dagit([3, 3, 3, 28, 3], 20) ?? [];
    expect(toplam(yeni)).toBe(20);
    expect(Math.min(...yeni)).toBeGreaterThanOrEqual(3);
    expect(yeni).toEqual([3, 3, 3, 8, 3]);
  });

  it("refuses when the slides cannot fit", () => {
    expect(dagit([8, 8, 8, 8, 8], 14)).toBeNull();
    expect(dagit([], 40)).toBeNull();
  });

  it("can also lengthen a lesson", () => {
    const yeni = dagit([4, 6, 7, 12, 6], 40) ?? [];
    expect(toplam(yeni)).toBe(40);
    expect(yeni.every((s, i) => s >= ([4, 6, 7, 12, 6][i] ?? 0))).toBe(true);
  });

  it("gives equal shares when nothing is known", () => {
    expect(dagit([0, 0, 0, 0, 0], 40)).toEqual([8, 8, 8, 8, 8]);
    expect(esitBol(42, 5)).toEqual([9, 9, 8, 8, 8]);
  });

  it("holds for every lesson length from 15 to 120 minutes", () => {
    for (let hedef = 15; hedef <= 120; hedef++) {
      const yeni = dagit([5, 7, 8, 13, 7], hedef) ?? [];
      expect(toplam(yeni)).toBe(hedef);
      expect(Math.min(...yeni)).toBeGreaterThanOrEqual(3);
      expect(yeni.every(Number.isInteger)).toBe(true);
    }
  });
});

describe("hedefiKorumaOnerisi", () => {
  it("proposes 35 minutes of slides so that the lesson stays at 40 with a 5-minute activity", () => {
    const o = hedefiKorumaOnerisi(planYap([5, 7, 8, 13, 7]), 5, 40);
    expect(o?.simdi).toEqual([5, 7, 8, 13, 7]);
    expect(toplam(o?.oneri ?? [])).toBe(35);
    const yeni = sureleriUygula(planYap([5, 7, 8, 13, 7]), o?.oneri ?? []);
    expect(sureOzeti(yeni, [ek(5)], 40).toplam).toBe(40);
  });

  it("has no proposal when the activities leave too little time", () => {
    expect(hedefiKorumaOnerisi(planYap([8, 8, 8, 8, 8]), 30, 40)).toBeNull();
  });
});

describe("plans saved before minutes were stored", () => {
  it("reads the minutes from the start of the teacher note, once", () => {
    expect(notunSuresi("8 dk. Tabloyu birlikte okuyun.")).toEqual({
      sure: 8,
      not: "Tabloyu birlikte okuyun.",
    });
    expect(notunSuresi("13 dakika: Grup çalışması.")).toEqual({ sure: 13, not: "Grup çalışması." });
    expect(notunSuresi("Tabloyu 8 dk inceleyin.")).toEqual({
      sure: null,
      not: "Tabloyu 8 dk inceleyin.",
    });
    expect(notunSuresi("0 dk. Olmaz.").sure).toBeNull();
  });

  it("moves the minutes out of the notes", () => {
    const eski = planYap(
      [undefined, undefined, undefined, undefined, undefined],
      ["5 dk. Giriş.", "7 dk. Kavram.", "8 dk. Örnek.", "13 dk. Uygulama.", "7 dk. Özet."],
    );
    const yeni = sureleriTamamla(eski, 40);
    expect(yeni.slaytlar.map((s) => s.sureDk)).toEqual([5, 7, 8, 13, 7]);
    expect(yeni.slaytlar[0]?.ogretmenNotu).toBe("Giriş.");
  });

  it("shares the rest of the lesson among slides without a time", () => {
    const eski = planYap(
      [undefined, undefined, undefined, undefined, undefined],
      ["5 dk. Giriş.", "Süresiz not.", "8 dk. Örnek.", undefined, "7 dk. Özet."],
    );
    const yeni = sureleriTamamla(eski, 40);
    expect(yeni.slaytlar.map((s) => s.sureDk)).toEqual([5, 10, 8, 10, 7]);
    expect(yeni.slaytlar[1]?.ogretmenNotu).toBe("Süresiz not.");
  });

  it("falls back to equal shares for a plan without notes", () => {
    const yeni = sureleriTamamla(
      planYap([undefined, undefined, undefined, undefined, undefined]),
      80,
    );
    expect(yeni.slaytlar.map((s) => s.sureDk)).toEqual([16, 16, 16, 16, 16]);
  });

  it("leaves a plan that already has minutes untouched", () => {
    const plan = planYap([5, 7, 8, 13, 7], ["5 dk yazsa da not aynen kalır.", "", "", "", ""]);
    expect(sureleriTamamla(plan, 40)).toBe(plan);
  });
});

describe("sureleriHedefeGetir", () => {
  it("corrects minutes from the model that do not add up", () => {
    const yeni = sureleriHedefeGetir(planYap([5, 8, 10, 15, 7]), 40);
    expect(toplam(yeni.slaytlar.map((s) => s.sureDk ?? 0))).toBe(40);
  });

  it("returns the same plan when the minutes already add up", () => {
    const plan = planYap([5, 7, 8, 13, 7]);
    expect(sureleriHedefeGetir(plan, 40)).toBe(plan);
  });
});

describe("dakikaOku", () => {
  it("accepts whole minutes within the limit only", () => {
    expect(dakikaOku(" 8 ", 120)).toBe(8);
    expect(dakikaOku("0", 120)).toBeNull();
    expect(dakikaOku("8,5", 120)).toBeNull();
    expect(dakikaOku("-3", 120)).toBeNull();
    expect(dakikaOku("121", 120)).toBeNull();
    expect(dakikaOku("sekiz", 120)).toBeNull();
  });
});
