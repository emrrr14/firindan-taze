// Checks the committed curriculum data (src/data/mufredat/) without touching the network:
// totals, the fixtures, and that the index and the detail files agree.
// Run with `node scripts/mufredat-dogrula.mjs`; add --tablo for the theme count per course and grade.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const KOK = path.join(path.dirname(fileURLToPath(import.meta.url)), "../src/data/mufredat");
const oku = (ad) => JSON.parse(fs.readFileSync(path.join(KOK, ad), "utf8"));
const index = oku("index.json");
const eski = oku("eski-program.json");

let liste = 0;
let tema = 0;
let cikti = 0;
const temalar = new Map();
const idler = new Set();
const tablo = {};
assert.deepEqual(
  Object.keys(index.siniflar),
  Array.from({ length: 12 }, (_, i) => String(i + 1)),
);
for (const [sinif, dersler] of Object.entries(index.siniflar)) {
  assert.ok(dersler.length > 0, `${sinif}. sınıfta ders yok`);
  for (const d of dersler) {
    (tablo[d.ders] ??= {})[sinif] = d.temalar.length;
    for (const t of d.temalar) {
      assert.ok(!idler.has(t.id), `yinelenen tema kimliği ${t.id}`);
      idler.add(t.id);
      assert.ok(t.ad && t.tur, `${t.id}: ad ya da tür eksik`);
    }
    if (d.program === "2018") {
      assert.deepEqual(
        d.temalar.map((t) => t.ad),
        eski[sinif][d.ders],
        `${sinif} ${d.ders}: 2018 adları`,
      );
      assert.ok(
        d.temalar.every((t) => t.id.startsWith(`e${sinif}-${d.dersKodu}-`) && t.n === undefined),
      );
      continue;
    }
    assert.equal(d.program, "maarif");
    liste += 1;
    const detay = oku(`detay/${sinif}-${d.dersKodu}.json`);
    assert.deepEqual(
      Object.keys(detay),
      d.temalar.map((t) => t.id),
      `${sinif} ${d.ders}: tema sırası`,
    );
    for (const t of d.temalar) {
      const ayrinti = detay[t.id];
      assert.ok(Number.isInteger(t.saat) && t.saat > 0, `${t.id}: saat`);
      assert.equal(ayrinti.cikti.length, t.n, `${t.id}: çıktı sayısı`);
      assert.equal(ayrinti.cikti[0].kod, t.ilkKod, `${t.id}: ilk kod`);
      for (const c of ayrinti.cikti) {
        assert.ok(/^\p{Lu}[\p{Lu}\d.]*\d$/u.test(c.kod), `${t.id}: kod ${c.kod}`);
        assert.ok(
          c.metin.length >= 10 && !/^[a-zçğıöşü]{1,2}\)/.test(c.metin),
          `${t.id}: metin ${c.kod}`,
        );
      }
      tema += 1;
      cikti += ayrinti.cikti.length;
      temalar.set(t.id, { ...t, ...ayrinti });
    }
  }
}
assert.equal(liste, 59);
assert.equal(tema, 341);
assert.equal(fs.readdirSync(path.join(KOK, "detay")).length, 59);

const t = (id) => temalar.get(`t${id}`);
const kodlar = (id) => t(id).cikti.map((c) => c.kod);
const sirali = (on, n) => Array.from({ length: n }, (_, i) => `${on}${i + 1}`);
assert.deepEqual(
  [t(429).no, t(429).tur, t(429).ad, t(429).saat, t(429).n],
  ["2", "Ünite", "Kuvvet ve Enerjiyi Keşfedelim", 20, 3],
);
assert.deepEqual(t(429).cikti[0], {
  kod: "FB.7.2.1",
  metin: "Fiziksel anlamda yapılan işin bağlı olduğu faktörlere ilişkin bilimsel çıkarım yapabilme",
});
assert.deepEqual(t(429).cikti[2], {
  kod: "FB.7.2.3",
  metin: "Enerji dönüşümünden hareketle enerjinin korunduğuna tümevarımsal akıl yürütebilme",
});
assert.ok(
  t(429).icerik.includes("Kuvvet, İş ve Enerji İlişkisi") &&
    t(429).icerik.includes("Enerji Dönüşümleri"),
);
assert.deepEqual([t(463).ad, t(463).saat], ["Sayılar ve Nicelikler (1)", 35]);
assert.deepEqual(kodlar(463), sirali("MAT.7.1.", 4));
assert.deepEqual([t(92).ad, t(92).saat], ["Etkileşim", 22]);
assert.deepEqual(kodlar(92), sirali("KİM.9.1.", 8));
assert.deepEqual([t(265).ad, t(265).saat], ["Güzel Davranışlarımız", 38]);
assert.deepEqual(t(265).cikti[0], { kod: "T.D.1.1", metin: "Dinleme/izlemeyi yönetebilme" });
assert.deepEqual([t(716).ad, t(716).saat, t(716).ilkKod], ["School Life", 10, "ENG.5.1.L1"]);
assert.deepEqual([t(745).no, t(745).ad], ["4", "Family Life & Home"]);
// The example chips of the picker.
for (const id of [447, 429, 242]) assert.ok(t(id), `örnek tema t${id}`);

console.log(
  `Tamam: ${liste} liste, ${tema} tema, ${cikti} öğrenme çıktısı; veri tarihi ${index.tarih}.`,
);
if (process.argv.includes("--tablo")) {
  for (const [ders, s] of Object.entries(tablo)) {
    console.log(
      `${ders}: ${Object.entries(s)
        .map(([k, n]) => `${k}. sınıf ${n}`)
        .join(", ")}`,
    );
  }
}
