// Builds src/data/mufredat/ from the official MEB programme site (tymm.meb.gov.tr).
// Dev-only: run with `node scripts/mufredat-cek.mjs`. Nothing here is bundled into the app.
// Optional: MUFREDAT_ONBELLEK=<folder> keeps the downloaded pages there and reuses them.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";

const KOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CIKIS = path.join(KOK, "src/data/mufredat");
const ONBELLEK = process.env.MUFREDAT_ONBELLEK ?? null;
const AJAN = "FirindanTaze-mufredat-cek/1.0 (egitim prototipi; tek seferlik veri derleme)";

// Input A: theme page ids per course slug and grade, in official order.
const SAYFALAR = {
  "ilkokul-turkce-dersi": {
    1: [265, 269, 286, 289, 292, 326, 337, 347],
    2: [353, 357, 373, 374, 378, 380, 382, 385],
    3: [354, 360, 381, 387, 391, 395, 396, 393],
  },
  "ortaokul-turkce-dersi": {
    5: [54, 61, 67, 74, 78, 87],
    6: [104, 118, 124, 270, 278, 282],
    7: [287, 290, 291, 293, 309, 312],
  },
  "ilkokul-matematik-dersi": {
    1: [45, 86, 95, 99, 109, 113, 115],
    2: [116, 125, 164, 165, 166, 240],
    3: [249, 254, 264, 275, 284, 288],
  },
  "ortaokul-matematik-dersi": {
    5: [447, 449, 450, 448, 451, 452, 455],
    6: [456, 457, 458, 459, 460, 461, 462],
    7: [463, 464, 465, 466, 467, 468, 469, 470, 471],
  },
  "hayat-bilgisi-dersi": {
    1: [96, 102, 105, 117, 126, 127],
    2: [238, 239, 241, 245, 246, 308],
    3: [310, 311, 313, 320, 324, 328],
  },
  "fen-bilimleri-dersi": {
    3: [327, 331, 454, 334, 336, 339, 342, 344],
    5: [367, 368, 388, 399, 404, 407, 408],
    6: [409, 410, 411, 412, 413, 414, 415],
    7: [416, 429, 430, 431, 432, 433, 434],
  },
  "kimya-dersi": { 9: [92, 121, 137], 10: [138, 159, 160], 11: [161, 162, 163] },
  "sosyal-bilgiler-dersi": {
    5: [379, 383, 389, 394, 402, 405],
    6: [417, 418, 419, 420, 421, 422],
    7: [423, 424, 425, 426, 427, 428],
  },
  "ingilizce-dersi-temel-egitim": {
    2: [629, 634, 756, 763, 766, 776],
    3: [765, 773, 779, 780, 781, 782],
    5: [716, 718, 724, 729, 736, 740, 747, 750],
    6: [752, 753, 757, 759, 762, 767, 775, 777],
    7: [717, 722, 730, 745, 749, 754, 761, 778],
  },
  "din-kulturu-ve-ahlak-bilgisi-dersi-temel-egitim": {
    5: [53, 59, 64, 70, 71],
    6: [73, 75, 79, 88, 90],
    7: [119, 120, 129, 130, 131],
  },
  "turk-dili-ve-edebiyati-dersi": {
    9: [76, 101, 106, 112],
    10: [242, 247, 256, 261],
    11: [267, 276, 322, 332],
  },
  "matematik-dersi": {
    9: [21, 23, 25, 83, 24, 91, 97],
    10: [260, 271, 244, 250, 251, 263, 274],
    11: [298, 297, 281, 295, 296],
  },
  "fizik-dersi": { 9: [43, 57, 65, 82], 10: [100, 108, 111, 122], 11: [243, 248, 259] },
  "biyoloji-dersi": { 9: [2, 3], 10: [8, 10], 11: [13, 16] },
  "tarih-dersi": { 9: [26, 27, 29], 10: [36, 39, 48], 11: [68, 72, 80] },
  "cografya-dersi": {
    9: [28, 31, 34, 37, 40, 42, 47],
    10: [56, 58, 63, 81, 89, 94, 98],
    11: [107, 110, 114, 123, 253, 255, 257],
  },
  "felsefe-dersi": { 10: [30, 32, 35, 38, 41, 46, 51, 60, 62], 11: [66, 69, 77, 85, 93, 103] },
  "ingilizce-dersi-9-12": {
    9: [533, 534, 535, 536, 537, 538, 539, 540],
    10: [541, 542, 543, 544, 545, 546, 547, 548],
    11: [549, 550, 551, 552, 553, 554, 555, 556],
  },
  "din-kulturu-ve-ahlak-bilgisi-dersi-ortaogretim": {
    9: [139, 140, 141, 142, 143],
    10: [144, 145, 146, 147, 148],
    11: [149, 150, 151, 152, 153],
  },
};

const DERSLER = {
  "ilkokul-turkce-dersi": ["turkce", "Türkçe"],
  "ortaokul-turkce-dersi": ["turkce", "Türkçe"],
  "turk-dili-ve-edebiyati-dersi": ["edebiyat", "Türk Dili ve Edebiyatı"],
  "ilkokul-matematik-dersi": ["matematik", "Matematik"],
  "ortaokul-matematik-dersi": ["matematik", "Matematik"],
  "matematik-dersi": ["matematik", "Matematik"],
  "hayat-bilgisi-dersi": ["hayat-bilgisi", "Hayat Bilgisi"],
  "fen-bilimleri-dersi": ["fen", "Fen Bilimleri"],
  "fizik-dersi": ["fizik", "Fizik"],
  "kimya-dersi": ["kimya", "Kimya"],
  "biyoloji-dersi": ["biyoloji", "Biyoloji"],
  "sosyal-bilgiler-dersi": ["sosyal", "Sosyal Bilgiler"],
  "tarih-dersi": ["tarih", "Tarih"],
  "cografya-dersi": ["cografya", "Coğrafya"],
  "felsefe-dersi": ["felsefe", "Felsefe"],
  "ingilizce-dersi-temel-egitim": ["ingilizce", "İngilizce"],
  "ingilizce-dersi-9-12": ["ingilizce", "İngilizce"],
  "din-kulturu-ve-ahlak-bilgisi-dersi-temel-egitim": ["din", "Din Kültürü ve Ahlak Bilgisi"],
  "din-kulturu-ve-ahlak-bilgisi-dersi-ortaogretim": ["din", "Din Kültürü ve Ahlak Bilgisi"],
};

// Display order of courses inside a grade.
const SIRA = [
  ["turkce", "Türkçe"],
  ["edebiyat", "Türk Dili ve Edebiyatı"],
  ["matematik", "Matematik"],
  ["hayat-bilgisi", "Hayat Bilgisi"],
  ["fen", "Fen Bilimleri"],
  ["fizik", "Fizik"],
  ["kimya", "Kimya"],
  ["biyoloji", "Biyoloji"],
  ["sosyal", "Sosyal Bilgiler"],
  ["inkilap", "T.C. İnkılap Tarihi ve Atatürkçülük"],
  ["tarih", "Tarih"],
  ["cografya", "Coğrafya"],
  ["felsefe", "Felsefe"],
  ["ingilizce", "İngilizce"],
  ["din", "Din Kültürü ve Ahlak Bilgisi"],
];
const KOD_ADDAN = new Map(SIRA.map(([kod, ad]) => [ad, kod]));

const AYLAR = [
  "Ocak",
  "Şubat",
  "Mart",
  "Nisan",
  "Mayıs",
  "Haziran",
  "Temmuz",
  "Ağustos",
  "Eylül",
  "Ekim",
  "Kasım",
  "Aralık",
];

const bekle = (ms) => new Promise((r) => setTimeout(r, ms));

async function sayfaAl(slug, id) {
  const dosya = ONBELLEK ? path.join(ONBELLEK, `${id}.html`) : null;
  if (dosya && fs.existsSync(dosya)) return fs.readFileSync(dosya, "utf8");
  const url = `https://tymm.meb.gov.tr/${slug}/unite/${id}`;
  for (let deneme = 1; deneme <= 3; deneme++) {
    try {
      const yanit = await fetch(url, {
        headers: { "User-Agent": AJAN },
        signal: AbortSignal.timeout(25000),
      });
      if (yanit.ok) {
        const html = await yanit.text();
        if (dosya) {
          fs.mkdirSync(ONBELLEK, { recursive: true });
          fs.writeFileSync(dosya, html);
        }
        await bekle(150);
        return html;
      }
    } catch {
      // retried below
    }
    await bekle(150 + deneme * 700);
  }
  return null;
}

const BLOKLAR = new Set([
  "P",
  "DIV",
  "LI",
  "TR",
  "UL",
  "OL",
  "TABLE",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
]);

/** The visible text of an element as trimmed, non-empty lines (block elements and <br> break lines). */
function satirlar(el) {
  let metin = "";
  const gez = (dugum) => {
    if (dugum.nodeType === 3) metin += dugum.nodeValue;
    else if (dugum.nodeType === 1) {
      if (dugum.tagName === "BR") metin += "\n";
      else {
        const blok = BLOKLAR.has(dugum.tagName);
        if (blok) metin += "\n";
        dugum.childNodes.forEach(gez);
        if (blok) metin += "\n";
      }
    }
  };
  gez(el);
  return metin
    .replace(/\u00a0/g, " ")
    .split("\n")
    .map((s) => s.normalize("NFC").replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

const buyukHarf = (h) => h !== h.toLocaleLowerCase("tr") && h === h.toLocaleUpperCase("tr");
const rakam = (h) => h >= "0" && h <= "9";
const kodHarfi = (h) => buyukHarf(h) || rakam(h) || h === ".";

/**
 * An outcome line starts with a code: capitals, digits and dots, beginning with a capital and
 * ending in a digit (MAT.7.1.1, T.D.1.1, ENG.5.1.L1, TDE1.1 …). The site is not consistent, so
 * the code is read by structure, character by character:
 *  - "FB.7.1.1.Uzay …": the text can be glued to the code; then the code ends at its last dot.
 *  - "MAT. 1.3.3." / "ENG.5.8.R 4.": a stray space can sit inside the code; pieces are joined
 *    only while the code does not yet end in a digit, so a sentence that starts with a number
 *    is never swallowed.
 */
function kodAyir(satir) {
  const h = [...satir];
  let i = 0;
  let kod = "";
  for (;;) {
    let parca = "";
    while (i < h.length && kodHarfi(h[i])) parca += h[i++];
    if (i < h.length && h[i] !== " ") {
      // Glued text: give back everything after the last dot.
      const nokta = parca.lastIndexOf(".");
      i -= [...parca.slice(nokta + 1)].length;
      parca = parca.slice(0, nokta + 1);
      kod += parca;
      break;
    }
    kod += parca;
    const cekirdek = kod.replace(/\.+$/, "");
    if (parca === "" || cekirdek === "" || rakam(cekirdek[cekirdek.length - 1])) break;
    if (i >= h.length) break;
    i += 1; // the stray space
  }
  kod = kod.replace(/\.+$/, "");
  const metin = h.slice(i).join("").trim().replace(/\.$/, "");
  const k = [...kod];
  if (k.length < 3 || !buyukHarf(k[0])) return null;
  if (!k.some(rakam) || !rakam(k[k.length - 1]) || !k.some(buyukHarf)) return null;
  if (kod.includes("..") || metin.length < 3) return null;
  return { kod, metin };
}

/** Lettered process components: a), b), c), ç) … */
const bilesenMi = (satir) => /^[a-zçğıöşü]{1,2}\s?\)/.test(satir);

const KUCUK_TR = new Map([
  ["Ve", "ve"],
  ["İle", "ile"],
  ["Veya", "veya"],
]);
const KUCUK_EN = new Set(["in", "the", "and", "of"]);

function adDuzelt(ad, ingilizce) {
  const kelimeler = ad.replace(/\s+/g, " ").trim().split(" ");
  if (ingilizce) {
    // The site title-cases with Turkish rules, which puts ı / İ into English words.
    return kelimeler
      .map((k) => k.replaceAll("ı", "i").replaceAll("İ", "I"))
      .map((k, i) => (i > 0 && KUCUK_EN.has(k.toLowerCase()) ? k.toLowerCase() : k))
      .join(" ");
  }
  const cikti = kelimeler.map((k, i) => (i > 0 && KUCUK_TR.has(k) ? KUCUK_TR.get(k) : k));
  return cikti.join(" ").replace(/(?<=\S )Ya Da(?= )/g, "ya da");
}

function baslikAyir(baslik, ingilizce) {
  let b = baslik.replace(/\s+/g, " ").trim();
  if (b.startsWith("Regular Upper Secondary")) {
    const i = b.indexOf("Theme ");
    if (i > 0) b = b.slice(i);
  }
  const tr = /^(\d+)\s*\.\s*(Tema|Ünite|Öğrenme Alanı)\s*:\s*(.+)$/i.exec(b);
  if (tr) {
    const ham = tr[2].toLocaleLowerCase("tr");
    const tur = ham === "tema" ? "Tema" : ham === "ünite" ? "Ünite" : "Öğrenme alanı";
    return { no: tr[1], tur, ad: adDuzelt(tr[3], ingilizce) };
  }
  const en = /^Theme\s+(\d+)\s*:\s*(.+)$/i.exec(b);
  if (en) return { no: en[1], tur: "Tema", ad: adDuzelt(en[2], true) };
  if (ingilizce) return { tur: "Tema", ad: adDuzelt(b, true) };
  return null;
}

function sayfaCoz(html, ingilizce) {
  const belge = new JSDOM(html).window.document;
  const baslikEl = belge.querySelector("h1.unite-detail__title");
  if (!baslikEl) throw new Error("başlık bulunamadı");
  const baslik = baslikAyir(baslikEl.textContent ?? "", ingilizce);
  if (!baslik) throw new Error(`başlık çözülemedi: ${baslikEl.textContent}`);

  const alanlar = new Map();
  for (const t of belge.querySelectorAll("div.title")) {
    const icerik = t.nextElementSibling;
    if (icerik && icerik.classList.contains("content")) {
      alanlar.set((t.textContent ?? "").replace(/\s+/g, " ").trim(), icerik);
    }
  }

  const saatEl = alanlar.get("Ders Saati");
  const saat = saatEl ? Number.parseInt((saatEl.textContent ?? "").trim(), 10) : Number.NaN;
  if (!Number.isInteger(saat) || saat <= 0) throw new Error("ders saati okunamadı");

  const ciktiEl = alanlar.get("Öğrenme Çıktıları ve Süreç Bileşenleri");
  if (!ciktiEl) throw new Error("öğrenme çıktıları bölümü yok");
  const cikti = [];
  const diger = [];
  // "cikti": the previous line was an outcome; "bilesen": a process component; "": neither.
  let onceki = "";
  for (const satir of satirlar(ciktiEl)) {
    if (bilesenMi(satir)) {
      onceki = "bilesen";
      continue;
    }
    const c = kodAyir(satir);
    if (c) {
      cikti.push(c);
      onceki = "cikti";
      continue;
    }
    const ilk = [...satir][0] ?? "";
    const kucukBaslar = ilk !== ilk.toLocaleUpperCase("tr");
    if (onceki === "cikti" && kucukBaslar) {
      // An outcome sentence that wraps onto the next line.
      const son = cikti[cikti.length - 1];
      son.metin = `${son.metin} ${satir}`.replace(/\.$/, "");
      continue;
    }
    // A wrapped component, a skill heading ("Okuma", "Yazma") or an unlettered component.
    if (!(onceki === "bilesen" && kucukBaslar)) {
      diger.push(satir);
      onceki = "";
    }
  }
  if (cikti.length === 0) throw new Error("öğrenme çıktısı bulunamadı");
  if (new Set(cikti.map((c) => c.kod)).size !== cikti.length)
    throw new Error("yinelenen çıktı kodu");

  const icerikEl = alanlar.get("İçerik Çerçevesi");
  const parcalar = icerikEl
    ? satirlar(icerikEl)
        .map((s) =>
          s
            .replace(/^[•·\-–]\s*/, "")
            .replace(/;+$/, "")
            .trim(),
        )
        .filter(Boolean)
    : [];
  // A line that ends with a colon introduces the next one.
  const icerik = parcalar.reduce(
    (toplam, p) =>
      toplam === "" ? p : toplam.endsWith(":") ? `${toplam} ${p}` : `${toplam}; ${p}`,
    "",
  );

  return { ...baslik, saat, cikti, icerik, diger };
}

function yaz(dosya, veri) {
  fs.mkdirSync(path.dirname(dosya), { recursive: true });
  fs.writeFileSync(dosya, `${JSON.stringify(veri, null, 1)}\n`);
}

// ---- 1. Maarif pages ------------------------------------------------------------------------

const basarisiz = [];
const notlar = [];
/** sinif -> dersKodu -> { dersKodu, ders, program, temalar } */
const siniflar = new Map();
const detaylar = new Map();
const temaById = new Map();

for (const [slug, sinifListesi] of Object.entries(SAYFALAR)) {
  const [dersKodu, ders] = DERSLER[slug];
  for (const [sinif, idler] of Object.entries(sinifListesi)) {
    const temalar = [];
    const detay = {};
    for (const id of idler) {
      const html = await sayfaAl(slug, id);
      if (!html) {
        basarisiz.push(`${slug}/unite/${id} (indirilemedi)`);
        continue;
      }
      try {
        const t = sayfaCoz(html, dersKodu === "ingilizce");
        const tema = {
          id: `t${id}`,
          ...(t.no ? { no: t.no } : {}),
          tur: t.tur,
          ad: t.ad,
          saat: t.saat,
          n: t.cikti.length,
          ilkKod: t.cikti[0].kod,
        };
        temalar.push(tema);
        detay[tema.id] = { icerik: t.icerik, cikti: t.cikti };
        temaById.set(id, { ...tema, ...detay[tema.id] });
        if (t.diger.length > 0)
          notlar.push(
            `t${id}: ${t.diger.length} satır atlandı: ${t.diger.map((d) => d.slice(0, 90)).join(" | ")}`,
          );
      } catch (e) {
        basarisiz.push(`${slug}/unite/${id} (${e instanceof Error ? e.message : e})`);
      }
    }
    if (!siniflar.has(sinif)) siniflar.set(sinif, new Map());
    siniflar.get(sinif).set(dersKodu, { dersKodu, ders, program: "maarif", temalar });
    detaylar.set(`${sinif}-${dersKodu}`, detay);
    process.stdout.write(`${sinif}. sınıf ${ders}: ${temalar.length}/${idler.length}\n`);
  }
}

// ---- 2. 2018 programme (grades 4, 8, 12): names only -----------------------------------------

const eski = JSON.parse(fs.readFileSync(path.join(CIKIS, "eski-program.json"), "utf8"));
for (const [sinif, dersler] of Object.entries(eski)) {
  for (const [ders, adlar] of Object.entries(dersler)) {
    const dersKodu = KOD_ADDAN.get(ders);
    assert.ok(dersKodu, `2018 dersi tanınmıyor: ${ders}`);
    const tur =
      dersKodu === "sosyal"
        ? "Öğrenme alanı"
        : dersKodu === "turkce"
          ? "Tema"
          : dersKodu === "matematik" && sinif !== "12"
            ? "Konu"
            : "Ünite";
    // Units and learning areas are numbered in programme order; themes and topics are not.
    const numarali = tur === "Ünite" || tur === "Öğrenme alanı";
    const temalar = adlar.map((ad, i) => ({
      id: `e${sinif}-${dersKodu}-${i + 1}`,
      ...(numarali ? { no: String(i + 1) } : {}),
      tur,
      ad,
    }));
    if (!siniflar.has(sinif)) siniflar.set(sinif, new Map());
    siniflar.get(sinif).set(dersKodu, { dersKodu, ders, program: "2018", temalar });
  }
}

// ---- 3. Fixtures: the script fails rather than writing data it cannot vouch for --------------

const t = (id) => {
  const tema = temaById.get(id);
  assert.ok(tema, `tema ${id} yok`);
  return tema;
};
const kodlar = (id) => t(id).cikti.map((c) => c.kod);
const sirali = (on, n) => Array.from({ length: n }, (_, i) => `${on}${i + 1}`);

assert.equal(t(429).no, "2");
assert.equal(t(429).tur, "Ünite");
assert.equal(t(429).ad, "Kuvvet ve Enerjiyi Keşfedelim");
assert.equal(t(429).saat, 20);
assert.equal(t(429).cikti.length, 3);
assert.deepEqual(t(429).cikti[0], {
  kod: "FB.7.2.1",
  metin: "Fiziksel anlamda yapılan işin bağlı olduğu faktörlere ilişkin bilimsel çıkarım yapabilme",
});
assert.deepEqual(t(429).cikti[2], {
  kod: "FB.7.2.3",
  metin: "Enerji dönüşümünden hareketle enerjinin korunduğuna tümevarımsal akıl yürütebilme",
});
assert.ok(t(429).icerik.includes("Kuvvet, İş ve Enerji İlişkisi"));
assert.ok(t(429).icerik.includes("Enerji Dönüşümleri"));
assert.equal(t(463).ad, "Sayılar ve Nicelikler (1)");
assert.equal(t(463).saat, 35);
assert.deepEqual(kodlar(463), sirali("MAT.7.1.", 4));
assert.equal(t(92).ad, "Etkileşim");
assert.equal(t(92).saat, 22);
assert.deepEqual(kodlar(92), sirali("KİM.9.1.", 8));
assert.equal(t(265).ad, "Güzel Davranışlarımız");
assert.equal(t(265).saat, 38);
assert.deepEqual(t(265).cikti[0], { kod: "T.D.1.1", metin: "Dinleme/izlemeyi yönetebilme" });
assert.equal(t(716).ad, "School Life");
assert.equal(t(716).saat, 10);
assert.equal(t(716).cikti[0].kod, "ENG.5.1.L1");
assert.equal(t(745).no, "4");
assert.equal(t(745).ad, "Family Life & Home");

const maarifListeleri = [...siniflar.values()]
  .flatMap((m) => [...m.values()])
  .filter((d) => d.program === "maarif");
const temaSayisi = maarifListeleri.reduce((n, d) => n + d.temalar.length, 0);
if (basarisiz.length > 0) console.error("Alınamayan sayfalar:\n" + basarisiz.join("\n"));
assert.equal(maarifListeleri.length, 59, "59 ders-sınıf listesi bekleniyordu");
assert.equal(temaSayisi, 341, "341 tema bekleniyordu");

// ---- 4. Output -------------------------------------------------------------------------------

const bugun = new Date();
const index = {
  kaynak: "https://tymm.meb.gov.tr",
  tarih: `${bugun.getDate()} ${AYLAR[bugun.getMonth()]} ${bugun.getFullYear()}`,
  siniflar: {},
};
for (let sinif = 1; sinif <= 12; sinif++) {
  const dersler = siniflar.get(String(sinif)) ?? new Map();
  index.siniflar[sinif] = SIRA.map(([kod]) => dersler.get(kod)).filter(Boolean);
}

fs.rmSync(path.join(CIKIS, "detay"), { recursive: true, force: true });
yaz(path.join(CIKIS, "index.json"), index);
for (const [ad, detay] of detaylar) yaz(path.join(CIKIS, "detay", `${ad}.json`), detay);

console.log(
  `\nTamam: ${maarifListeleri.length} liste, ${temaSayisi} tema, veri tarihi ${index.tarih}.`,
);
if (notlar.length > 0)
  console.log(`Not: ${notlar.length} sayfada kod taşımayan ara başlık satırları atlandı.`);
if (process.env.MUFREDAT_AYRINTI) console.log(notlar.join("\n"));
