import { describe, expect, it } from "vitest";

import {
  alanlariUygula,
  blokAlanlari,
  bosOnay,
  ilerlemeMetni,
  planMetni,
  yamaUygula,
} from "@/lib/plan-blocks";
import { DersPlaniIstekSema, type Plan } from "@/lib/plan-schema";

const plan: Plan = {
  hedefler: ["Kuvveti açıklar.", "İş ile enerjiyi karşılaştırır.", "Basit bir iş hesaplar."],
  kavramlar: [
    { terim: "Kuvvet", tanim: "İtme ya da çekme." },
    { terim: "İş", tanim: "Kuvvetin yol boyunca etkisi." },
    { terim: "Enerji", tanim: "İş yapabilme yeteneği." },
    { terim: "Sürtünme", tanim: "Harekete karşı koyan kuvvet." },
  ],
  slaytlar: [1, 2, 3, 4, 5].map((n) => ({
    baslik: `Başlık ${n}`,
    maddeler: ["Bir", "İki"],
    gorsel: `Görsel ${n}`,
  })),
  sorular: [
    { soru: "Soru bir?", dusundurur: "Not bir" },
    { soru: "Soru iki?", dusundurur: "Not iki" },
  ],
  yanilgi: { yanilgi: "Yanlış fikir", cozum: "Deneyle gösterin" },
  kontrolNotu: "Birimleri kontrol edin.",
};
const girdi = { sinif: 7, konu: "Kuvvet ve enerji", sure: 40 };

describe("draft marking in copied text", () => {
  it("marks every unapproved block with (taslak)", () => {
    const metin = planMetni(plan, bosOnay(), girdi);
    expect(metin.match(/\(taslak\)/g)).toHaveLength(9);
  });

  it("leaves approved blocks unmarked and keeps the rest marked", () => {
    const onay = { ...bosOnay(), hedefler: true, slayt2: true };
    const metin = planMetni(plan, onay, girdi);
    expect(metin).toContain("Hedefler\n");
    expect(metin).toContain("2. slayt: Başlık 2\n");
    expect(metin).toContain("1. slayt: Başlık 1 (taslak)");
    expect(metin.match(/\(taslak\)/g)).toHaveLength(7);
  });
});

describe("progress line", () => {
  it("counts approved blocks out of 9", () => {
    expect(ilerlemeMetni(bosOnay())).toBe("9 bölümden 0'ı onaylandı");
    const onay = { ...bosOnay(), hedefler: true, kavramlar: true, slayt1: true };
    expect(ilerlemeMetni(onay)).toBe("9 bölümden 3'ü onaylandı");
  });
});

describe("regenerating or editing one block keeps the rest", () => {
  it("replaces only the named slide", () => {
    const yeni = yamaUygula(plan, "slayt3", {
      slayt: { baslik: "Yeni", maddeler: ["A", "B"], gorsel: "G" },
    });
    expect(yeni.slaytlar[2]?.baslik).toBe("Yeni");
    expect(yeni.slaytlar[1]).toEqual(plan.slaytlar[1]);
    expect(yeni.hedefler).toEqual(plan.hedefler);
  });

  it("round-trips a block through its edit fields", () => {
    for (const id of ["hedefler", "kavramlar", "slayt4", "sorular", "yanilgi"] as const) {
      const degerler = blokAlanlari(plan, id).map((a) => a.deger);
      expect(alanlariUygula(plan, id, degerler)).toEqual(plan);
    }
  });
});

describe("request validation", () => {
  it("accepts sinif 1 to 12, konu 2 to 80 chars, sure 40 or 80", () => {
    expect(DersPlaniIstekSema.safeParse({ ...girdi }).success).toBe(true);
    expect(DersPlaniIstekSema.safeParse({ ...girdi, sinif: 13 }).success).toBe(false);
    expect(DersPlaniIstekSema.safeParse({ ...girdi, konu: "a" }).success).toBe(false);
    expect(DersPlaniIstekSema.safeParse({ ...girdi, sure: 60 }).success).toBe(false);
    expect(DersPlaniIstekSema.safeParse({ ...girdi, ders: "x".repeat(41) }).success).toBe(false);
    expect(DersPlaniIstekSema.safeParse({ ...girdi, sadece: "hedefler" }).success).toBe(false);
    expect(DersPlaniIstekSema.safeParse({ ...girdi, sadece: "hedefler", plan }).success).toBe(true);
  });
});
