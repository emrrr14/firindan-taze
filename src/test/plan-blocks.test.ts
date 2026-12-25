import { describe, expect, it } from "vitest";

import {
  alanlariUygula,
  blokAlanlari,
  bosOnay,
  duzenlemeyiKaydet,
  ekAlanlari,
  ekCikar,
  ekEkle,
  ekOnayla,
  ekiDuzenle,
  ilerlemeMetni,
  onayliSayisi,
  onaysizBloklar,
  planMetni,
  sayiEki,
  tumEkleriOnayla,
  tumunuOnayla,
  yamaUygula,
} from "@/lib/plan-blocks";
import { planKaydiCoz } from "@/lib/plan-kayit";
import { DersPlaniIstekSema, GevsekPlanSema, PlanSema, type Plan } from "@/lib/plan-schema";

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
const istek = { sinif: 7, temaId: "t429", sure: 40 };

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
      slayt: { baslik: "Yeni", maddeler: ["A", "B"], gorsel: "G", ogretmenNotu: "Not.", sureDk: 5 },
    });
    expect(yeni.slaytlar[2]?.baslik).toBe("Yeni");
    expect(yeni.slaytlar[2]?.sureDk).toBe(5);
    expect(yeni.slaytlar[1]).toEqual(plan.slaytlar[1]);
    expect(yeni.hedefler).toEqual(plan.hedefler);
  });

  it("a rewritten slide keeps the minutes the plan had given it", () => {
    const yeni = yamaUygula(sureliPlan, "slayt3", {
      slayt: {
        baslik: "Yeni",
        maddeler: ["A", "B"],
        gorsel: "G",
        ogretmenNotu: "Not.",
        sureDk: 12,
      },
    });
    expect(yeni.slaytlar[2]?.baslik).toBe("Yeni");
    expect(yeni.slaytlar.map((s) => s.sureDk)).toEqual([6, 7, 8, 9, 10]);
  });

  it("round-trips a block through its edit fields", () => {
    for (const id of ["hedefler", "kavramlar", "slayt4", "sorular", "yanilgi"] as const) {
      const degerler = blokAlanlari(plan, id).map((a) => a.deger);
      expect(alanlariUygula(plan, id, degerler)).toEqual(plan);
    }
  });
});

describe("request validation", () => {
  it("accepts sinif 1 to 12, a theme id, sure 40 or 80", () => {
    expect(DersPlaniIstekSema.safeParse({ ...istek }).success).toBe(true);
    expect(DersPlaniIstekSema.safeParse({ ...istek, sinif: 13 }).success).toBe(false);
    expect(DersPlaniIstekSema.safeParse({ sinif: 7, sure: 40 }).success).toBe(false);
    expect(DersPlaniIstekSema.safeParse({ ...istek, sure: 60 }).success).toBe(false);
    expect(DersPlaniIstekSema.safeParse({ ...istek, sadece: "hedefler" }).success).toBe(false);
    expect(DersPlaniIstekSema.safeParse({ ...istek, sadece: "hedefler", plan }).success).toBe(true);
  });
});

// A plan as it was saved before minutes were stored on their own: the time is in the note.
const notluPlan: Plan = {
  ...plan,
  slaytlar: plan.slaytlar.map((s, i) => ({ ...s, ogretmenNotu: `${i + 6} dk. Birlikte okuyun.` })),
};
// A plan as the model returns it now: 6 + 7 + 8 + 9 + 10 = 40 minutes.
const sureliPlan: Plan = {
  ...plan,
  slaytlar: plan.slaytlar.map((s, i) => ({
    ...s,
    ogretmenNotu: "Birlikte okuyun.",
    sureDk: i + 6,
  })),
};

describe("toplu onay", () => {
  it("onaysız bölümleri plan sırasıyla listeler", () => {
    expect(onaysizBloklar(bosOnay())).toHaveLength(9);
    const onay = { ...bosOnay(), hedefler: true, slayt2: true, yanilgi: true };
    expect(onaysizBloklar(onay)).toEqual([
      "kavramlar",
      "slayt1",
      "slayt3",
      "slayt4",
      "slayt5",
      "sorular",
    ]);
  });

  it("hepsi onaylanınca onaysız bölüm kalmaz ve ilerleme 9/9 olur", () => {
    const onay = tumunuOnayla({ ...bosOnay(), hedefler: true });
    expect(onaysizBloklar(onay)).toEqual([]);
    expect(ilerlemeMetni(onay)).toBe("9 bölümden 9'u onaylandı");
  });
});

describe("onaylı bölümü düzenleme", () => {
  const onay = { ...bosOnay(), hedefler: true, slayt1: true };

  it("değişiklik yoksa onay ve plan aynı kalır", () => {
    for (const id of ["hedefler", "slayt1"] as const) {
      const degerler = blokAlanlari(notluPlan, id).map((a) => ` ${a.deger} `);
      const sonuc = duzenlemeyiKaydet(notluPlan, onay, id, degerler);
      expect(sonuc.onay).toBe(onay);
      expect(sonuc.plan).toBe(notluPlan);
    }
  });

  it("metin değiştiyse yalnızca o bölüm taslağa döner", () => {
    const degerler = blokAlanlari(notluPlan, "hedefler").map((a) => a.deger);
    degerler[1] = "İş ile gücü karşılaştırır.";
    const sonuc = duzenlemeyiKaydet(notluPlan, onay, "hedefler", degerler);
    expect(sonuc.plan.hedefler[1]).toBe("İş ile gücü karşılaştırır.");
    expect(sonuc.onay.hedefler).toBe(false);
    expect(sonuc.onay.slayt1).toBe(true);
  });

  it("onaysız bölümde değişiklik onayı etkilemez", () => {
    const degerler = blokAlanlari(notluPlan, "sorular").map((a) => a.deger);
    degerler[0] = "Yeni soru?";
    expect(duzenlemeyiKaydet(notluPlan, onay, "sorular", degerler).onay.sorular).toBe(false);
  });
});

describe("öğretmen notu", () => {
  it("notu olan ve olmayan (eski) kayıt gevşek şemadan geçer", () => {
    expect(GevsekPlanSema.safeParse(notluPlan).success).toBe(true);
    expect(GevsekPlanSema.safeParse(plan).success).toBe(true);
  });

  it("modelden gelen slaytta öğretmen notu ve dakika zorunludur", () => {
    expect(PlanSema.safeParse(sureliPlan).success).toBe(true);
    expect(PlanSema.safeParse(notluPlan).success).toBe(false);
    expect(PlanSema.safeParse(plan).success).toBe(false);
    expect(GevsekPlanSema.safeParse(sureliPlan).success).toBe(true);
  });

  it("düzenleyicide alanı vardır, eski slaytta yoktur; kopyada satırı çıkar", () => {
    expect(blokAlanlari(notluPlan, "slayt2").at(-1)).toEqual({
      etiket: "Öğretmen notu",
      deger: "7 dk. Birlikte okuyun.",
    });
    expect(blokAlanlari(plan, "slayt2").map((a) => a.etiket)).not.toContain("Öğretmen notu");
    const degerler = blokAlanlari(notluPlan, "slayt2").map((a) => a.deger);
    expect(alanlariUygula(notluPlan, "slayt2", degerler)).toEqual(notluPlan);
    expect(planMetni(notluPlan, bosOnay(), girdi)).toContain(
      "Öğretmen notu: 7 dk. Birlikte okuyun.",
    );
    expect(planMetni(plan, bosOnay(), girdi)).not.toContain("Öğretmen notu");
  });
});

describe("slayt süresi", () => {
  it("düzenleyicide son alandır ve tam dakika olarak kaydedilir", () => {
    expect(blokAlanlari(sureliPlan, "slayt2").at(-1)).toEqual({
      etiket: "Süre (dk)",
      deger: "7",
      dakika: 120,
    });
    const degerler = blokAlanlari(sureliPlan, "slayt2").map((a) => a.deger);
    expect(alanlariUygula(sureliPlan, "slayt2", degerler)).toEqual(sureliPlan);
    degerler[degerler.length - 1] = " 10 ";
    expect(alanlariUygula(sureliPlan, "slayt2", degerler).slaytlar[1]?.sureDk).toBe(10);
  });

  it("süresi değişen onaylı slayt taslağa döner; değişmeyen onaylı kalır", () => {
    const onay = { ...bosOnay(), slayt2: true, slayt3: true };
    const degerler = blokAlanlari(sureliPlan, "slayt2").map((a) => a.deger);
    expect(duzenlemeyiKaydet(sureliPlan, onay, "slayt2", degerler).onay.slayt2).toBe(true);
    degerler[degerler.length - 1] = "9";
    const sonuc = duzenlemeyiKaydet(sureliPlan, onay, "slayt2", degerler);
    expect(sonuc.onay.slayt2).toBe(false);
    expect(sonuc.onay.slayt3).toBe(true);
    expect(sonuc.plan.slaytlar[1]?.sureDk).toBe(9);
  });

  it("dakikası olmayan (eski) slaytta süre alanı yoktur", () => {
    expect(blokAlanlari(notluPlan, "slayt2").map((a) => a.etiket)).not.toContain("Süre (dk)");
  });
});

describe("pekiştirme etkinliği: plana eklenen bölüm", () => {
  const tespit = {
    yanilgi: "İş hesaplanırken kuvvet ile yol toplanıyor.",
    etkinlik: "Tahtada iki örnek çözün.",
  };

  it("taslak olarak eklenir; aynı sinyal ikinci kez eklenmez", () => {
    const ekler = ekEkle([], "s1", tespit);
    expect(ekler).toEqual([{ id: "s1", ...tespit, onayli: false, sureDk: 5 }]);
    expect(ekEkle(ekler, "s1", tespit)).toBe(ekler);
    expect(ekEkle(ekler, "s2", tespit)).toHaveLength(2);
  });

  it("onaylanır, onayı geri alınır ve toplu onaya girer", () => {
    const ekler = ekEkle(ekEkle([], "s1", tespit), "s2", tespit);
    expect(ekOnayla(ekler, "s1").map((e) => e.onayli)).toEqual([true, false]);
    expect(ekOnayla(ekOnayla(ekler, "s1"), "s1", false).map((e) => e.onayli)).toEqual([
      false,
      false,
    ]);
    expect(tumEkleriOnayla(ekler).every((e) => e.onayli)).toBe(true);
  });

  it("düzenleme: değişiklik yoksa onay korunur, varsa taslağa döner", () => {
    const onayli = ekOnayla(ekEkle([], "s1", tespit), "s1");
    expect(
      ekiDuzenle(
        onayli,
        "s1",
        ekAlanlari(onayli[0]!).map((a) => `${a.deger} `),
      ),
    ).toEqual(onayli);
    const degisen = ekiDuzenle(onayli, "s1", [tespit.yanilgi, "Sırada ikili çalışma yapın."]);
    expect(degisen).toEqual([
      {
        id: "s1",
        yanilgi: tespit.yanilgi,
        etkinlik: "Sırada ikili çalışma yapın.",
        onayli: false,
        sureDk: 5,
      },
    ]);
  });

  it("süresi düzenlenir; yalnızca süre değişse de taslağa döner", () => {
    const onayli = ekOnayla(ekEkle([], "s1", tespit), "s1");
    expect(ekAlanlari(onayli[0]!).at(-1)).toEqual({ etiket: "Süre (dk)", deger: "5", dakika: 40 });
    const uzun = ekiDuzenle(onayli, "s1", [tespit.yanilgi, tespit.etkinlik, "8"]);
    expect(uzun[0]).toMatchObject({ sureDk: 8, onayli: false });
    // An unreadable number leaves the minutes as they were.
    expect(ekiDuzenle(onayli, "s1", [tespit.yanilgi, tespit.etkinlik, "sekiz"])).toEqual(onayli);
    // An activity saved before minutes were stored reads as 5 minutes.
    const eski = [{ id: "s0", ...tespit, onayli: true }];
    expect(ekAlanlari(eski[0]!).at(-1)?.deger).toBe("5");
    expect(ekiDuzenle(eski, "s0", [tespit.yanilgi, tespit.etkinlik, "5"])).toEqual(eski);
  });

  it("plandan çıkarılır", () => {
    const ekler = ekEkle(ekEkle([], "s1", tespit), "s2", tespit);
    expect(ekCikar(ekler, "s1").map((e) => e.id)).toEqual(["s2"]);
  });

  it("ilerleme ek bölümleri sayar; 10–14 için Türkçe ek doğrudur", () => {
    const hepsi = tumunuOnayla(bosOnay());
    const ekler = (n: number, onayli: number) =>
      Array.from({ length: n }, (_, i) => ({ id: `s${i}`, ...tespit, onayli: i < onayli }));
    expect(ilerlemeMetni(bosOnay(), ekler(1, 0))).toBe("10 bölümden 0'ı onaylandı");
    expect(ilerlemeMetni(hepsi, ekler(1, 0))).toBe("10 bölümden 9'u onaylandı");
    expect(ilerlemeMetni(hepsi, ekler(1, 1))).toBe("10 bölümden 10'u onaylandı");
    expect(ilerlemeMetni(hepsi, ekler(5, 2))).toBe("14 bölümden 11'i onaylandı");
    expect(ilerlemeMetni(hepsi, ekler(5, 3))).toBe("14 bölümden 12'si onaylandı");
    expect(ilerlemeMetni(hepsi, ekler(5, 4))).toBe("14 bölümden 13'ü onaylandı");
    expect(ilerlemeMetni(hepsi, ekler(5, 5))).toBe("14 bölümden 14'ü onaylandı");
    expect([20, 21, 29].map(sayiEki)).toEqual(["si", "i", "u"]);
    expect(onayliSayisi(hepsi, ekler(5, 3))).toBe(12);
  });

  it("kopyalanan metinde yer alır; onaysızsa (taslak) ile", () => {
    const ekler = ekOnayla(ekEkle(ekEkle([], "s1", tespit), "s2", tespit), "s2");
    const metin = planMetni(plan, bosOnay(), girdi, null, ekler);
    expect(metin).toContain("Pekiştirme etkinliği 1 (taslak)\nKavram yanılgısı: İş hesaplanırken");
    expect(metin).toContain("Pekiştirme etkinliği 2\nKavram yanılgısı:");
    expect(metin).toContain("Etkinlik (5 dk): Tahtada iki örnek çözün.");
    expect(metin.indexOf("Sık yapılan yanlış")).toBeLessThan(metin.indexOf("Pekiştirme etkinliği"));
    expect(metin.indexOf("Pekiştirme etkinliği")).toBeLessThan(metin.indexOf("Kontrol notu"));
    expect(planMetni(plan, bosOnay(), girdi, null, [ekler[0]!])).toContain(
      "Pekiştirme etkinliği (taslak)",
    );
    expect(planMetni(plan, bosOnay(), girdi)).not.toContain("Pekiştirme etkinliği");
  });

  it("kopyalanan metin toplam süreyi ve her slaytın dakikasını yazar", () => {
    expect(planMetni(sureliPlan, bosOnay(), girdi)).toContain(
      "Ders planı: 7. sınıf · Kuvvet ve enerji (40 dk)",
    );
    const ekli = planMetni(sureliPlan, bosOnay(), girdi, null, ekEkle([], "s1", tespit));
    expect(ekli).toContain(
      "Ders planı: 7. sınıf · Kuvvet ve enerji (45 dk (40 dk ders + 5 dk pekiştirme))",
    );
    expect(ekli).toContain("Görsel önerisi: Görsel 2\nSüre: 7 dk\nÖğretmen notu: Birlikte okuyun.");
    const uzunEk = planMetni(sureliPlan, bosOnay(), girdi, null, ekEkle([], "s1", tespit, 10));
    expect(uzunEk).toContain("(50 dk (40 dk ders + 10 dk pekiştirme))");
    expect(uzunEk).toContain("Etkinlik (10 dk): Tahtada iki örnek çözün.");
  });

  it("ek bölümü olmayan (eski) kayıt okunur", () => {
    const eski = planKaydiCoz({ plan, onay: bosOnay(), girdi });
    expect(eski?.ekler).toEqual([]);
    const yeni = planKaydiCoz({ plan, onay: bosOnay(), girdi, ekler: ekEkle([], "s1", tespit) });
    expect(yeni?.ekler).toHaveLength(1);
  });
});
