import { describe, expect, it } from "vitest";

import {
  BOS_TASLAK,
  ORNEK_SINIRI,
  dersleEsitle,
  etkinOlcutler,
  metinYaz,
  ogretmeninMetniVar,
  olcutTuruSec,
  olcutleriSifirla,
  olcutleriYaz,
  ornekBul,
  ornekEkle,
  ornekYukle,
  taslakCoz,
  taslakMetni,
  taslakSifirla,
  varsayilanYonerge,
  yonergeYaz,
} from "@/lib/kompozisyon-taslak";

const MAT = "7|serbest|kitap okuma sürelerinde aritmetik ortalama ve ortanca";
const FEN = "7|t429|";
const MAT_YONERGE = varsayilanYonerge("Kitap okuma sürelerinde aritmetik ortalama ve ortanca");
const FEN_YONERGE = varsayilanYonerge("Kuvvet ve Enerjiyi Keşfedelim");
const OZEL = "Yalnızca ortancayı değerlendir. Öğrenci bir örnek versin.";

const kaydetOku = (t: Parameters<typeof taslakMetni>[0]) => taslakCoz(taslakMetni(t));

describe("the assignment prompt", () => {
  it("starts from the lesson and follows it while nobody has typed in it", () => {
    const ilk = dersleEsitle(BOS_TASLAK, MAT, MAT_YONERGE);
    expect(ilk.yonerge).toBe("Konu: Kitap okuma sürelerinde aritmetik ortalama ve ortanca");
    expect(ilk.kaynak).toBe("otomatik");
    expect(dersleEsitle(ilk, FEN, FEN_YONERGE).yonerge).toBe("Konu: Kuvvet ve Enerjiyi Keşfedelim");
  });

  it("keeps the teacher's exact prompt across tools, reloads and a lesson change", () => {
    let t = dersleEsitle(BOS_TASLAK, MAT, MAT_YONERGE);
    t = metinYaz(t, "Öğrencinin yazdığı metin.");
    t = yonergeYaz(t, OZEL);
    expect(t.kaynak).toBe("ogretmen");
    // Leaving for the chat and coming back: the page is built again from what was saved.
    const donus = dersleEsitle(kaydetOku(t) ?? BOS_TASLAK, MAT, MAT_YONERGE);
    expect(donus.yonerge).toBe(OZEL);
    expect(donus.metin).toBe("Öğrencinin yazdığı metin.");
    // Another lesson in the strip does not rewrite what the teacher typed.
    const baskaDers = dersleEsitle(donus, FEN, FEN_YONERGE);
    expect(baskaDers.yonerge).toBe(OZEL);
    expect(baskaDers.metin).toBe("Öğrencinin yazdığı metin.");
  });

  it("keeps a prompt the teacher emptied on purpose", () => {
    const t = yonergeYaz(dersleEsitle(BOS_TASLAK, MAT, MAT_YONERGE), "");
    expect(dersleEsitle(kaydetOku(t) ?? BOS_TASLAK, MAT, MAT_YONERGE).yonerge).toBe("");
  });
});

describe("loading a sample", () => {
  const ornek = { metin: "Örnek öğrenci metni.", yonerge: "Ortancayı bir örnekle açıkla." };

  it("asks first only when the teacher has something to lose", () => {
    const bos = dersleEsitle(BOS_TASLAK, MAT, MAT_YONERGE);
    expect(ogretmeninMetniVar(bos)).toBe(false);
    expect(ogretmeninMetniVar(metinYaz(bos, "   "))).toBe(false);
    expect(ogretmeninMetniVar(metinYaz(bos, "Yazı"))).toBe(true);
    expect(ogretmeninMetniVar(yonergeYaz(bos, OZEL))).toBe(true);
    // A sample on screen can be replaced by another sample without asking.
    expect(ogretmeninMetniVar(ornekYukle(bos, ornek))).toBe(false);
    expect(ogretmeninMetniVar(metinYaz(ornekYukle(bos, ornek), "Örnek, düzeltilmiş."))).toBe(true);
  });

  it("replaces both fields together and can be undone together", () => {
    let t = dersleEsitle(BOS_TASLAK, MAT, MAT_YONERGE);
    t = yonergeYaz(metinYaz(t, "Kendi metnim."), OZEL);
    const onceki = t;
    const yuklu = ornekYukle(t, ornek);
    expect([yuklu.metin, yuklu.yonerge, yuklu.kaynak]).toEqual([
      ornek.metin,
      ornek.yonerge,
      "ornek",
    ]);
    // "Geri al" puts the earlier draft back as it was.
    expect([onceki.metin, onceki.yonerge, onceki.kaynak]).toEqual([
      "Kendi metnim.",
      OZEL,
      "ogretmen",
    ]);
  });

  it("drops an untouched sample when the lesson changes, so it is not graded as another subject", () => {
    const yuklu = ornekYukle(dersleEsitle(BOS_TASLAK, MAT, MAT_YONERGE), ornek);
    const fen = dersleEsitle(yuklu, FEN, FEN_YONERGE);
    expect(fen.metin).toBe("");
    expect(fen.yonerge).toBe("Konu: Kuvvet ve Enerjiyi Keşfedelim");
    expect(fen.kaynak).toBe("otomatik");
  });

  it("keeps a sample the teacher edited, like any other text of theirs", () => {
    const duzenli = metinYaz(
      ornekYukle(dersleEsitle(BOS_TASLAK, MAT, MAT_YONERGE), ornek),
      "Düzenledim.",
    );
    const fen = dersleEsitle(duzenli, FEN, FEN_YONERGE);
    expect(fen.metin).toBe("Düzenledim.");
    expect(fen.yonerge).toBe(ornek.yonerge);
  });
});

describe("saving the draft", () => {
  it("saves nothing for an untouched form", () => {
    expect(taslakMetni(dersleEsitle(BOS_TASLAK, MAT, MAT_YONERGE))).toBeNull();
  });

  it("reads the draft saved before the prompt was part of it (bare essay text)", () => {
    expect(taslakCoz("Eski biçimde saklanmış kompozisyon.")).toEqual({
      ...BOS_TASLAK,
      metin: "Eski biçimde saklanmış kompozisyon.",
    });
    expect(taslakCoz(null)).toBeNull();
    expect(taslakCoz("")).toBeNull();
    expect(taslakCoz('{"surum":9}')).toBeNull();
  });

  it("starts an empty form for the same lesson after an evaluation", () => {
    const t = yonergeYaz(metinYaz(dersleEsitle(BOS_TASLAK, MAT, MAT_YONERGE), "Metin"), OZEL);
    expect(taslakSifirla(t, MAT_YONERGE)).toEqual({
      ...BOS_TASLAK,
      yonerge: MAT_YONERGE,
      anahtar: MAT,
    });
  });
});

describe("sample cache", () => {
  it("returns the sample of the same lesson without asking again", () => {
    const ham = ornekEkle(null, MAT, { yonerge: "y", metin: "m" });
    expect(ornekBul(ham, MAT)).toEqual({ yonerge: "y", metin: "m" });
    expect(ornekBul(ham, FEN)).toBeNull();
    expect(ornekBul("bozuk", MAT)).toBeNull();
  });

  it("keeps one sample per lesson and only the latest few lessons", () => {
    let ham: string | null = null;
    for (let i = 0; i < ORNEK_SINIRI + 3; i++)
      ham = ornekEkle(ham, `d${i}`, { yonerge: "y", metin: `m${i}` });
    ham = ornekEkle(ham, `d${ORNEK_SINIRI + 2}`, { yonerge: "y", metin: "yeni" });
    expect(JSON.parse(ham ?? "[]")).toHaveLength(ORNEK_SINIRI);
    expect(ornekBul(ham, "d0")).toBeNull();
    expect(ornekBul(ham, `d${ORNEK_SINIRI + 2}`)?.metin).toBe("yeni");
  });
});

describe("criteria in the draft", () => {
  it("follow the lesson's course until the teacher picks or edits", () => {
    const t = dersleEsitle(BOS_TASLAK, FEN, FEN_YONERGE);
    expect(etkinOlcutler(t, "fen")).toMatchObject({ tur: "fen", ozel: false });
    expect(etkinOlcutler(t, "matematik").olcutler[0]?.ad).toBe("Matematiksel doğruluk");
    // A typed topic has no course: general writing, until the teacher picks a set.
    expect(etkinOlcutler(t, undefined).tur).toBe("genel");
    const secili = olcutTuruSec(t, "matematik");
    expect(etkinOlcutler(secili, undefined).olcutler[1]?.ad).toBe("Akıl yürütme");
  });

  it("keep the teacher's own four criteria across a reload and a new evaluation", () => {
    const kendi = etkinOlcutler(BOS_TASLAK, "fen").olcutler;
    kendi[3] = { ad: "Deney düzeni", aciklama: "Adımlar sırayla yazılmış mı?" };
    const t = olcutleriYaz(dersleEsitle(BOS_TASLAK, FEN, FEN_YONERGE), kendi);
    const okunan = kaydetOku(t);
    expect(etkinOlcutler(okunan ?? BOS_TASLAK, "fen")).toMatchObject({ ozel: true });
    expect(etkinOlcutler(okunan ?? BOS_TASLAK, "fen").olcutler[3]?.ad).toBe("Deney düzeni");
    const sonraki = taslakSifirla(metinYaz(t, "Metin"), FEN_YONERGE);
    expect(sonraki.metin).toBe("");
    expect(sonraki.olcutler?.[3]?.ad).toBe("Deney düzeni");
  });

  it("go back to the lesson's own set on reset", () => {
    const t = olcutleriYaz(
      olcutTuruSec(BOS_TASLAK, "sosyal"),
      etkinOlcutler(BOS_TASLAK, "sosyal").olcutler,
    );
    const sifir = olcutleriSifirla(t);
    expect(etkinOlcutler(sifir, "fen")).toMatchObject({ tur: "fen", ozel: false });
    expect(olcutleriSifirla(BOS_TASLAK)).toBe(BOS_TASLAK);
    // With nothing else in the form, a reset draft is not worth saving.
    expect(taslakMetni(dersleEsitle(sifir, FEN, FEN_YONERGE))).toBeNull();
  });
});

describe("etkinOlcutler for a typed topic", () => {
  it("suggests the set from the topic's words until the teacher picks one", () => {
    const konu = "Kitap okuma sürelerinde aritmetik ortalama ve ortanca";
    expect(etkinOlcutler(BOS_TASLAK, undefined, konu)).toMatchObject({
      tur: "matematik",
      onerilen: true,
      ozel: false,
    });
    const secili = olcutTuruSec(BOS_TASLAK, "genel");
    expect(etkinOlcutler(secili, undefined, konu)).toMatchObject({ tur: "genel", onerilen: false });
    expect(etkinOlcutler(BOS_TASLAK, undefined, "Arkadaşlık")).toMatchObject({
      tur: "genel",
      onerilen: false,
    });
    // A lesson from the programme never takes its set from words.
    expect(etkinOlcutler(BOS_TASLAK, "turkce", konu)).toMatchObject({
      tur: "turkce",
      onerilen: false,
    });
  });
});
