import { describe, expect, it } from "vitest";

import { bosOnay } from "@/lib/plan-blocks";
import {
  BOS_DEPO,
  ESKI_PLAN_ANAHTARI,
  PLANLAR_ANAHTARI,
  PLANLAR_YEDEK_ANAHTARI,
  PLAN_SINIRI,
  depoCoz,
  depoMetni,
  depoOku,
  depoYaz,
  dersinPlanlari,
  eskidenTasi,
  gorunenPlan,
  planAc,
  planAdlandir,
  planAnahtari,
  planDegistir,
  planEkle,
  planKaydiCoz,
  planKopyala,
  planSil,
  sonPlanlar,
  type PlanDeposu,
  type PlanIcerigi,
} from "@/lib/plan-kayit";
import type { Plan, PlanGirdi } from "@/lib/plan-schema";

const plan = (baslik = "Giriş"): Plan => ({
  hedefler: ["a", "b", "c"],
  kavramlar: [{ terim: "t", tanim: "d" }],
  slaytlar: [5, 7, 8, 13, 7].map((sureDk, i) => ({
    baslik: i === 0 ? baslik : `Slayt ${i + 1}`,
    maddeler: ["Bir", "İki"],
    gorsel: "g",
    ogretmenNotu: "Not.",
    sureDk,
  })),
  sorular: [{ soru: "s", dusundurur: "d" }],
  yanilgi: { yanilgi: "y", cozum: "c" },
  kontrolNotu: "k",
});
const FEN: PlanGirdi = {
  sinif: 7,
  konu: "Kuvvet ve Enerjiyi Keşfedelim",
  ders: "Fen Bilimleri",
  dersKodu: "fen",
  temaId: "m7-fen-2",
  sure: 40,
};
const MAT: PlanGirdi = {
  sinif: 5,
  konu: "Sayılar ve Nicelikler (1)",
  ders: "Matematik",
  dersKodu: "matematik",
  temaId: "m5-mat-1",
  sure: 40,
};
const SERBEST: PlanGirdi = { sinif: 7, konu: "Aritmetik ortalama ve ortanca", sure: 40 };
const icerik = (girdi: PlanGirdi, baslik?: string): PlanIcerigi => ({
  plan: plan(baslik),
  onay: bosOnay(),
  girdi,
  ekler: [],
});
const ekle = (depo: PlanDeposu, i: PlanIcerigi, id: string, simdi: number) => {
  const sonuc = planEkle(depo, i, id, simdi);
  if (sonuc === "dolu") throw new Error("dolu");
  return sonuc;
};

/** localStorage stand-in; `sinir` is the number of characters it accepts in total. */
function kasaYap(baslangic: Record<string, string> = {}, sinir = Infinity) {
  const veri = new Map(Object.entries(baslangic));
  return {
    veri,
    getItem: (k: string) => veri.get(k) ?? null,
    setItem: (k: string, v: string) => {
      const dolu = [...veri].reduce((t, [a, d]) => (a === k ? t : t + d.length), 0) + v.length;
      if (dolu > sinir) throw new Error("QuotaExceededError");
      veri.set(k, v);
    },
  };
}

describe("three independent plans", () => {
  const uc = [
    icerik(FEN, "Fen girişi"),
    icerik(MAT, "Matematik girişi"),
    icerik(SERBEST, "Serbest giriş"),
  ].reduce((depo, i, n) => ekle(depo, i, `p${n + 1}`, 100 + n), BOS_DEPO);

  it("keeps a science, a mathematics and a typed-topic plan side by side", () => {
    expect(uc.planlar.map((p) => p.ad)).toEqual([
      "7. sınıf, Fen Bilimleri · Kuvvet ve Enerjiyi Keşfedelim",
      "5. sınıf, Matematik · Sayılar ve Nicelikler (1)",
      "7. sınıf · Aritmetik ortalama ve ortanca",
    ]);
    expect(uc.aktifId).toBe("p3");
  });

  it("survives a reload: what is written is what is read", () => {
    const kasa = kasaYap();
    expect(depoYaz(uc, kasa)).toBe(true);
    const okunan = depoOku(kasa);
    expect(okunan.durum).toBe("tamam");
    expect(okunan.okunamayan).toBe(0);
    expect(okunan.depo).toEqual(uc);
  });

  it("shows the plan of the lesson in the strip", () => {
    expect(gorunenPlan(uc, planAnahtari({ girdi: FEN }))?.id).toBe("p1");
    expect(gorunenPlan(uc, planAnahtari({ girdi: MAT }))?.id).toBe("p2");
    expect(gorunenPlan(uc, planAnahtari({ girdi: SERBEST }))?.id).toBe("p3");
    // A lesson without a plan shows the form; nothing has to be deleted first.
    expect(gorunenPlan(uc, "8|m8-fen-1|")).toBeNull();
    expect(gorunenPlan(uc, null)?.id).toBe("p3");
  });

  it("editing one plan leaves the others untouched", () => {
    const yeni = planDegistir(
      uc,
      "p1",
      (p) => ({ ...p, onay: { ...p.onay, hedefler: true } }),
      500,
    );
    expect(yeni.planlar[0]?.onay.hedefler).toBe(true);
    expect(yeni.planlar[0]?.degisim).toBe(500);
    expect(yeni.planlar[1]).toBe(uc.planlar[1]);
    expect(yeni.planlar[2]).toBe(uc.planlar[2]);
  });

  it("a change that changes nothing keeps the list and the time as they were", () => {
    expect(planDegistir(uc, "p1", (p) => p, 900)).toBe(uc);
  });

  it("the typed topic is matched whatever its letter case", () => {
    expect(gorunenPlan(uc, "7|serbest|aritmetik ortalama ve ortanca")?.id).toBe("p3");
  });
});

describe("several plans for one lesson", () => {
  const depo = ekle(ekle(BOS_DEPO, icerik(FEN, "İlk"), "a", 1), icerik(FEN, "İkinci"), "b", 2);

  it("names the second one apart", () => {
    expect(depo.planlar[1]?.ad).toBe("7. sınıf, Fen Bilimleri · Kuvvet ve Enerjiyi Keşfedelim (2)");
  });

  it("shows the open plan, and the latest one once another lesson's plan is open", () => {
    const anahtar = planAnahtari({ girdi: FEN });
    expect(gorunenPlan(planAc(depo, "a"), anahtar)?.id).toBe("a");
    const baska = ekle(depo, icerik(MAT), "m", 3);
    expect(gorunenPlan(baska, anahtar)?.id).toBe("b");
    expect(dersinPlanlari(baska, anahtar).map((p) => p.id)).toEqual(["b", "a"]);
    expect(sonPlanlar(baska).map((p) => p.id)).toEqual(["m", "b", "a"]);
  });
});

describe("rename, copy, delete", () => {
  const depo = ekle(ekle(BOS_DEPO, icerik(FEN), "a", 1), icerik(MAT), "b", 2);

  it("renames, trimmed and never to an empty name", () => {
    expect(planAdlandir(depo, "a", "  Salı   2. ders ", 9).planlar[0]?.ad).toBe("Salı 2. ders");
    expect(planAdlandir(depo, "a", "   ", 9)).toBe(depo);
    const uzun = planAdlandir(depo, "a", "x".repeat(300), 9).planlar[0]?.ad ?? "";
    expect(uzun.length).toBe(80);
  });

  it("copies a plan with its approvals and opens the copy", () => {
    const onayli = planDegistir(depo, "a", (p) => ({ ...p, onay: { ...p.onay, slayt1: true } }), 3);
    const kopyali = planKopyala(onayli, "a", "c", 10);
    if (kopyali === "dolu") throw new Error("dolu");
    expect(kopyali.aktifId).toBe("c");
    const kopya = kopyali.planlar.find((p) => p.id === "c");
    expect(kopya?.ad).toBe("7. sınıf, Fen Bilimleri · Kuvvet ve Enerjiyi Keşfedelim (kopya)");
    expect(kopya?.onay.slayt1).toBe(true);
    // The copy is its own plan: changing it does not reach the original.
    const degisen = planDegistir(
      kopyali,
      "c",
      (p) => ({ ...p, plan: plan("Kopyada değişti") }),
      11,
    );
    expect(degisen.planlar.find((p) => p.id === "a")?.plan.slaytlar[0]?.baslik).toBe("Giriş");
  });

  it("deletes only the chosen plan", () => {
    const silinmis = planSil(planAc(depo, "a"), "a");
    expect(silinmis.planlar.map((p) => p.id)).toEqual(["b"]);
    expect(silinmis.aktifId).toBeNull();
    expect(planSil(depo, "yok")).toBe(depo);
  });

  it("never drops an older plan to make room", () => {
    let dolu = BOS_DEPO;
    for (let n = 0; n < PLAN_SINIRI; n++) dolu = ekle(dolu, icerik(FEN), `p${n}`, n);
    expect(planEkle(dolu, icerik(MAT), "fazla", 99)).toBe("dolu");
    expect(planKopyala(dolu, "p0", "fazla", 99)).toBe("dolu");
    expect(dolu.planlar).toHaveLength(PLAN_SINIRI);
  });
});

describe("plans saved before Planlarım", () => {
  const eski = JSON.stringify({ plan: plan(), onay: { hedefler: true }, girdi: FEN });

  it("moves the single old plan into the list and keeps the old record", () => {
    const kasa = kasaYap({ [ESKI_PLAN_ANAHTARI]: eski });
    const okunan = depoOku(
      kasa,
      () => "tasinan",
      () => 42,
    );
    expect(okunan.durum).toBe("tasindi");
    expect(okunan.depo.aktifId).toBe("tasinan");
    expect(okunan.depo.planlar[0]?.onay.hedefler).toBe(true);
    expect(okunan.depo.planlar[0]?.onay.slayt1).toBe(false);
    expect(okunan.depo.planlar[0]?.ekler).toEqual([]);
    expect(kasa.veri.get(ESKI_PLAN_ANAHTARI)).toBe(eski);
    // The second visit reads the list, it does not move the old plan again.
    const ikinci = depoOku(
      kasa,
      () => "baska",
      () => 43,
    );
    expect(ikinci.durum).toBe("tamam");
    expect(ikinci.depo.planlar.map((p) => p.id)).toEqual(["tasinan"]);
  });

  it("does not bring back a plan the teacher deleted from the list", () => {
    const kasa = kasaYap({ [ESKI_PLAN_ANAHTARI]: eski });
    const okunan = depoOku(
      kasa,
      () => "tasinan",
      () => 42,
    );
    depoYaz(planSil(okunan.depo, "tasinan"), kasa);
    expect(depoOku(kasa).depo.planlar).toEqual([]);
  });

  it("gives an old plan its minutes from the teacher notes", () => {
    const notlu = plan();
    const eskiPlan = {
      ...notlu,
      slaytlar: notlu.slaytlar.map((s, i) => ({
        baslik: s.baslik,
        maddeler: s.maddeler,
        gorsel: s.gorsel,
        ogretmenNotu: `${[6, 8, 9, 11, 6][i]} dk. Not.`,
      })),
    };
    const cozulen = planKaydiCoz({ plan: eskiPlan, onay: {}, girdi: FEN });
    expect(cozulen?.plan.slaytlar.map((s) => s.sureDk)).toEqual([6, 8, 9, 11, 6]);
    expect(cozulen?.plan.slaytlar[0]?.ogretmenNotu).toBe("Not.");
  });

  it("ignores an old record that is not a plan", () => {
    const kasa = kasaYap({ [ESKI_PLAN_ANAHTARI]: "{bozuk" });
    expect(depoOku(kasa)).toEqual({ depo: BOS_DEPO, okunamayan: 0, durum: "tamam" });
    expect(eskidenTasi({ plan: 1 }, "x", 1)).toBeNull();
  });
});

describe("damaged or unavailable storage", () => {
  const saglam = ekle(ekle(BOS_DEPO, icerik(FEN), "a", 1), icerik(MAT), "b", 2);

  it("skips one unreadable plan and keeps the others", () => {
    const ham = JSON.parse(depoMetni(saglam)) as { planlar: unknown[] };
    ham.planlar.push({ id: "c", ad: "Bozuk", olusturma: 1, degisim: 1, plan: "yok" });
    const cozulen = depoCoz(ham);
    expect(cozulen?.okunamayan).toBe(1);
    expect(cozulen?.depo.planlar.map((p) => p.id)).toEqual(["a", "b"]);
  });

  it("drops a repeated id instead of showing the same plan twice", () => {
    const ham = JSON.parse(depoMetni(saglam)) as { planlar: unknown[] };
    ham.planlar.push(ham.planlar[0]);
    expect(depoCoz(ham)?.depo.planlar.map((p) => p.id)).toEqual(["a", "b"]);
  });

  it("forgets an open plan that is no longer in the list", () => {
    expect(depoCoz({ surum: 2, aktifId: "yok", planlar: [] })?.depo.aktifId).toBeNull();
  });

  it("keeps a copy of a list it cannot read before anything is saved over it", () => {
    const kasa = kasaYap({ [PLANLAR_ANAHTARI]: "{yarım kalmış" });
    const okunan = depoOku(kasa);
    expect(okunan.durum).toBe("bozuk");
    expect(okunan.depo).toEqual(BOS_DEPO);
    expect(kasa.veri.get(PLANLAR_YEDEK_ANAHTARI)).toBe("{yarım kalmış");
    expect(kasa.veri.get(PLANLAR_ANAHTARI)).toBe("{yarım kalmış");
  });

  it("reports a full storage instead of losing the save silently", () => {
    const kasa = kasaYap({}, 200);
    expect(depoYaz(saglam, kasa)).toBe(false);
    expect(kasa.veri.has(PLANLAR_ANAHTARI)).toBe(false);
  });

  it("works without storage at all", () => {
    const kapali = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("SecurityError");
      },
    };
    expect(depoOku(kapali).durum).toBe("kapali");
    expect(depoYaz(saglam, kapali)).toBe(false);
  });
});
