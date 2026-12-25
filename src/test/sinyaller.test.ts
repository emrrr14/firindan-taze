import { describe, expect, it } from "vitest";

import {
  SINYAL_SINIRI,
  dersinYeniSinyalleri,
  durumAyarla,
  sinyalEkle,
  sinyalKaydet,
  sinyalleriOku,
  type Sinyal,
  type SinyalGirdisi,
} from "@/lib/sinyaller";

const DERS = "7|t429|";
const girdi: SinyalGirdisi = {
  dersAnahtari: DERS,
  kaynak: "sohbet",
  yanilgi: "İş hesaplanırken kuvvet ile yol çarpılacağı yerde toplanıyor.",
  etkinlik: "Tahtada iki örnek çözün; öğrenciler çarpma ile toplamanın sonucunu karşılaştırsın.",
};

function doldur(adet: number): Sinyal[] {
  let liste: Sinyal[] = [];
  for (let i = 0; i < adet; i++) {
    liste = sinyalEkle(liste, { ...girdi, yanilgi: `Yanılgı ${i}` }, `s${i}`, i).liste;
  }
  return liste;
}

describe("sinyal deposu", () => {
  it("yeni tespiti 'yeni' durumunda ekler; öğrencinin yazdığı kayıtta yoktur", () => {
    const { liste, id } = sinyalEkle([], girdi, "a", 1000);
    expect(id).toBe("a");
    expect(liste).toEqual([{ ...girdi, id: "a", zaman: 1000, durum: "yeni" }]);
    expect(Object.keys(liste[0] ?? {}).sort()).toEqual(
      ["dersAnahtari", "durum", "etkinlik", "id", "kaynak", "yanilgi", "zaman"].sort(),
    );
  });

  it("aynı ders ve kaynakta aynı tespiti ikinci kez eklemez (boşluk ve harf büyüklüğü eşitlenir)", () => {
    const ilk = sinyalEkle([], girdi, "a", 1);
    const ikinci = sinyalEkle(
      ilk.liste,
      { ...girdi, yanilgi: "  İŞ hesaplanırken  kuvvet ile yol çarpılacağı yerde TOPLANIYOR. " },
      "b",
      2,
    );
    expect(ikinci.liste).toBe(ilk.liste);
    expect(ikinci.id).toBe("a");
    // Dismissed or added, it still does not come back.
    const yokSayilan = durumAyarla(ilk.liste, "a", "yoksayildi");
    expect(sinyalEkle(yokSayilan, girdi, "c", 3).liste).toBe(yokSayilan);
  });

  it("başka kaynakta ya da başka derste aynı tespit ayrı kayıttır", () => {
    const ilk = sinyalEkle([], girdi, "a", 1).liste;
    const kaynak = sinyalEkle(ilk, { ...girdi, kaynak: "kompozisyon" }, "b", 2).liste;
    const ders = sinyalEkle(
      kaynak,
      { ...girdi, dersAnahtari: "5|serbest|mevsimler" },
      "c",
      3,
    ).liste;
    expect(ders.map((s) => s.id)).toEqual(["a", "b", "c"]);
  });

  it("en çok 20 kayıt tutar; eskiler düşer", () => {
    const liste = doldur(SINYAL_SINIRI + 3);
    expect(liste).toHaveLength(20);
    expect(liste[0]?.id).toBe("s3");
    expect(liste[19]?.id).toBe("s22");
  });

  it("durum geçişleri: yeni → eklendi, yeni → yoksayildi", () => {
    const liste = doldur(2);
    const sonra = durumAyarla(durumAyarla(liste, "s0", "eklendi"), "s1", "yoksayildi");
    expect(sonra.map((s) => s.durum)).toEqual(["eklendi", "yoksayildi"]);
    expect(liste.map((s) => s.durum)).toEqual(["yeni", "yeni"]);
  });

  it("derse göre süzer ve yalnızca 'yeni' olanları verir", () => {
    let liste = doldur(3);
    liste = sinyalEkle(liste, { ...girdi, dersAnahtari: "5|serbest|mevsimler" }, "x", 9).liste;
    liste = durumAyarla(liste, "s1", "eklendi");
    expect(dersinYeniSinyalleri(liste, DERS).map((s) => s.id)).toEqual(["s0", "s2"]);
    expect(dersinYeniSinyalleri(liste, "5|serbest|mevsimler").map((s) => s.id)).toEqual(["x"]);
    expect(dersinYeniSinyalleri(liste, null)).toEqual([]);
  });

  it("sessionStorage'a yazar ve geri okur", () => {
    window.sessionStorage.clear();
    const id = sinyalKaydet(girdi);
    expect(sinyalKaydet(girdi)).toBe(id);
    const okunan = sinyalleriOku();
    expect(okunan).toHaveLength(1);
    expect(okunan[0]).toMatchObject({ ...girdi, id, durum: "yeni" });
    expect(window.localStorage.getItem("firindan-taze:sinyaller")).toBeNull();
    window.sessionStorage.clear();
  });
});
