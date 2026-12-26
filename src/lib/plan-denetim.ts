import { istatistik, sayiYaz } from "./cizim-hesap";
import type { Cizim } from "./cizim-schema";
import { hesapHatalari, sayiListeleri, sayiOku } from "./ifade-denetimi";
import type { BlokId, Plan, Slayt } from "./plan-schema";
import { celiskiCumlesi, cizimYeri, ortaSlayt, slaytGorseli, sonucMaddesi } from "./gorsel-cozum";
import { soruMu } from "./slayt-duzeni";

// The check between the model's answer and the teacher. Two kinds of rule:
// - certain ("kesin"): counting, arithmetic, a missing exit question. These are right or wrong.
// - heuristic: wording that usually means a problem. They can be mistaken, so the teacher is
//   asked to look; nothing is claimed about the plan being correct when none of them fires.

export type UyariKodu =
  | "cikis"
  | "hesap"
  | "istatistik"
  | "cizim-veri"
  | "ogretmen-dili"
  | "kod"
  | "uzun"
  | "cift-veri"
  | "birim"
  | "tanim"
  | "enerji"
  | "alfabe"
  | "erken-cevap"
  | "veri-adedi"
  | "hedef"
  | "bilgi"
  | "konu";

export type Uyari = {
  blok: BlokId;
  kod: UyariKodu;
  /** Right or wrong by rule; false for a heuristic. */
  kesin: boolean;
  mesaj: string;
  /** What the model is told when the section is written again. */
  istek: string;
  /** The numbers the note is about, when it is about a set of numbers. */
  veri?: number[];
};

const kucult = (m: string) => m.toLocaleLowerCase("tr");

// Said to the class by the teacher, so it does not belong on a projected slide.
const OGRETMEN_DILI =
  /(?:^|[\s"“(])öğrenci(?:ler)?(?:den|ye|lere|nin|lerin|yi|leri)?\s.*(?:isteyin|sorun|verin|söyleyin|dağıtın|yazdırın|tartıştırın|yaptırın|bekleyin|gösterin|sağlayın|yönlendirin|yazsın|tartışsın|yapsın|bulsun|çizsin)|(?:isteyin|dağıtın|yazdırın|tartıştırın|yaptırın|yönlendirin|çizdirin|hatırlatın)[.!]?$/u;

export function ogretmenDiliVar(madde: string): boolean {
  return OGRETMEN_DILI.test(kucult(madde.trim()));
}

// Units by family: an example about time should not turn into one about pages.
const BIRIM_AILELERI: { ad: string; konu: RegExp; birim: RegExp }[] = [
  { ad: "süre", konu: /süre|dakika|\bsaat/u, birim: /\b(?:dk|dakika|saat|sn|saniye|gün|hafta)/u },
  {
    ad: "uzunluk",
    konu: /uzunluk|mesafe|\byol\b/u,
    birim: /\b(?:cm|m|km|mm|metre|santimetre|kilometre|adım)\b/u,
  },
  { ad: "kütle", konu: /kütle|ağırlık/u, birim: /\b(?:kg|g|gram|kilogram|ton|n|newton)\b/u },
  { ad: "sıcaklık", konu: /sıcaklık/u, birim: /°c|derece/u },
];
const SAYILAN = /(\d+)\s+(sayfa|kitap|dakika|dk|saat|metre|km|cm|kg|gram|derece|puan)/gu;

const SAYI_SOZCUKLERI = ["iki", "üç", "dört", "beş", "altı", "yedi", "sekiz", "dokuz", "on"];
const ADET = new RegExp(
  `(?<![\\d\\p{L}])(\\d{1,2}|${SAYI_SOZCUKLERI.join("|")})\\s+(?:farklı\\s+)?(?:gün|öğrenci|kişi|hafta|kitap|çocuk|arkadaş|ölçüm|sınıf)`,
  "gu",
);

/** "Üç günde 10, 14, 16, 20 ve 30 dakika": the count said and the numbers given. */
export function veriAdediUyusmazligi(madde: string): { soylenen: number; verilen: number } | null {
  const listeler = sayiListeleri(madde);
  const liste = listeler[0];
  if (listeler.length !== 1 || !liste) return null;
  const adetler = [...kucult(madde).matchAll(ADET)].map((m) => {
    const i = SAYI_SOZCUKLERI.indexOf(m[1] ?? "");
    return i === -1 ? Number(m[1]) : i + 2;
  });
  const soylenen = adetler[0];
  // "7. sınıftan 3 öğrencinin 5 günlük süreleri" has two counts; one of them fitting is enough.
  if (soylenen === undefined || soylenen < 2 || adetler.includes(liste.length)) return null;
  return { soylenen, verilen: liste.length };
}

const slaytMetni = (s: Slayt) => [s.baslik, ...s.maddeler].join("\n");
const slaytKimligi = (i: number) => `slayt${i + 1}` as BlokId;

function istatistikIddialari(metin: string): { ad: "ortalama" | "ortanca"; deger: number }[] {
  const re =
    /(ortalama|ortanca)(?:sı)?(?:\s+(?:değer|süre|sayı)(?:i|si)?)?\s*(?:=|:|,)?\s*(\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:,\d+)?)(?!\d|\s*[-+*/×÷(]|[\d.,]*\s*(?:ve|,)\s*\d)/gu;
  return [...kucult(metin).matchAll(re)].map((m) => ({
    ad: m[1] as "ortalama" | "ortanca",
    deger: sayiOku(m[2] ?? ""),
  }));
}

function slaytDenetle(s: Slayt, i: number, konu: string): Uyari[] {
  const blok = slaytKimligi(i);
  const uyarilar: Uyari[] = [];
  const metin = slaytMetni(s);
  const gorsel = slaytGorseli(s, i);
  // The data the plan holds is checked as it is, also when the class sees the text's own.
  const cizim = cizimYeri(i) && s.gorselTercihi !== "kapali" ? s.cizim : null;

  for (const h of hesapHatalari(`${metin}\n${cizim?.not ?? ""}`).slice(0, 1)) {
    uyarilar.push({
      blok,
      kod: "hesap",
      kesin: true,
      mesaj: `Bu bölümdeki işlem tutmuyor: ${h.ifade} işleminin sonucu ${sayiYaz(h.dogru)}, metinde ${h.yazilan} yazıyor.`,
      istek: `"${h.ifade} = ${h.yazilan}" işlemi yanlış; doğru sonuç ${sayiYaz(h.dogru)}. Bütün işlemleri doğru yaz.`,
    });
  }

  // The slide's numbers: from its drawing, or the longest list in its text.
  const listeler = sayiListeleri(s.maddeler.join("\n"));
  if (gorsel.celiski) {
    uyarilar.push({
      blok,
      kod: "cizim-veri",
      kesin: true,
      mesaj: `Çizimin verisi maddelerle aynı değil. ${celiskiCumlesi(gorsel.celiski)} ${
        gorsel.kaynak === "elle"
          ? "Hangisi doğruysa ötekini ona göre düzeltin."
          : gorsel.cizimler.length > 0
            ? "Slaytta maddelerdeki değerler gösteriliyor; onlar yanlışsa maddeleri düzeltin."
            : "Çizim gösterilmiyor; maddeleri düzeltin ya da bölümü yeniden üretin."
      }`,
      istek: "Çizimdeki sayılar ve birim maddelerdekilerle birebir aynı olsun.",
    });
  }
  const veri =
    cizim?.tur === "sayi_dagilimi"
      ? cizim.degerler
      : listeler.length === 1
        ? (listeler[0] ?? null)
        : null;
  if (veri && !uyarilar.some((u) => u.kod === "hesap" || u.kod === "cizim-veri")) {
    const ist = istatistik(veri);
    const yanlis = istatistikIddialari(s.maddeler.join("\n")).find(
      (d) => Math.abs(ist[d.ad] - d.deger) > 0.051,
    );
    if (yanlis) {
      const ad = yanlis.ad === "ortalama" ? "Aritmetik ortalama" : "Ortanca";
      uyarilar.push({
        blok,
        kod: "istatistik",
        kesin: true,
        mesaj: `${ad} metinde ${sayiYaz(yanlis.deger)} yazıyor; verilen sayılara göre ${sayiYaz(ist[yanlis.ad])}.`,
        istek: `${ad} ${sayiYaz(ist[yanlis.ad])} olmalı; metindeki değer yanlış.`,
      });
    }
  }

  const adet = s.maddeler.map(veriAdediUyusmazligi).find((a) => a !== null);
  if (adet) {
    uyarilar.push({
      blok,
      kod: "veri-adedi",
      kesin: false,
      mesaj: `Metin ${adet.soylenen} değer olacağını söylüyor, listede ${adet.verilen} sayı var. İkisini karşılaştırın.`,
      istek: `Metinde söylenen adet (${adet.soylenen}) ile verilen sayıların adedi (${adet.verilen}) aynı olsun.`,
    });
  }

  if (s.maddeler.some(ogretmenDiliVar)) {
    uyarilar.push({
      blok,
      kod: "ogretmen-dili",
      kesin: false,
      mesaj:
        "Bu slaytta öğretmene yönelik bir yönerge var gibi görünüyor. Yansıtmadan önce öğretmen notuna taşıyın.",
      istek:
        "Maddelerde öğretmene yönerge olmasın; öğrenciye doğrudan seslen, yönergeyi öğretmen notuna yaz.",
    });
  }
  // The opening slide shows its lines at once; the later ones hold such a line back by themselves.
  const sorular = [s.baslik, ...s.maddeler].filter(soruMu);
  const erken = i === 0 ? s.maddeler.find((m) => sonucMaddesi(m, sorular)) : undefined;
  if (erken) {
    uyarilar.push({
      blok,
      kod: "erken-cevap",
      kesin: false,
      mesaj: `Giriş slaydı sorusunun cevabını da söylüyor olabilir: “${erken}” Öğrenci tahmin etsin diye öğretmen notuna taşımayı düşünün.`,
      istek: "Giriş slaydında sorunun cevabını yazma; öğrenci önce tahmin etsin.",
    });
  }
  if (s.maddeler.some((m) => m.length > 170)) {
    uyarilar.push({
      blok,
      kod: "uzun",
      kesin: false,
      mesaj: "Bir madde sınıfın arkasından okunamayacak kadar uzun. Kısaltmayı düşünün.",
      istek: "Her madde en çok 20 sözcük olsun.",
    });
  }

  // The concept and the example are told on slides 2 and 3; questions alone teach neither.
  if (i === 1 || i === 2) {
    const bilgi = s.maddeler.filter((m) => !soruMu(m)).length;
    if (bilgi < (s.maddeler.length > 2 ? 2 : 1)) {
      uyarilar.push({
        blok,
        kod: "bilgi",
        kesin: false,
        mesaj:
          "Bu slayt konuyu anlatmaktan çok soru soruyor. Kavramı ya da örneği açıklayan bir iki bilgi cümlesi ekleyin.",
        istek:
          "En az iki madde konuyu açıklayan bilgi cümlesi olsun; en çok bir madde soru olsun ve cevabı önceki maddelerden bulunabilsin.",
      });
    }
  }

  // The topic's quantity and the example's unit.
  const k = kucult(konu);
  const aile = BIRIM_AILELERI.find((a) => a.konu.test(k));
  if (aile && i >= 1 && i <= 3) {
    const sayilanlar = [...kucult(s.maddeler.join("\n")).matchAll(SAYILAN)].map((m) => m[2] ?? "");
    const birimler = [
      ...sayilanlar,
      ...(cizim && "birim" in cizim && cizim.birim ? [kucult(cizim.birim)] : []),
    ];
    if (birimler.length > 0 && !birimler.some((b) => aile.birim.test(b))) {
      uyarilar.push({
        blok,
        kod: "birim",
        kesin: false,
        mesaj: `Bu bölümdeki örneğin ders konusuyla uyumunu kontrol edin: konu ${aile.ad}, örnekteki birim ${birimler[0]}.`,
        istek: `Konu ${aile.ad}; örnekteki sayılar da ${aile.ad} birimiyle verilsin, birim ders boyunca değişmesin.`,
      });
    }
  }

  // "Energy is used up / disappears", stated as a fact on a slide.
  const yokOlur =
    /enerji[^.?!\n]{0,40}(?:yok ol(?:ur|du|muş)|yok ed(?:er|ilir)|kaybol(?:ur|du|muştur)|tüken(?:ir|di))/u;
  const cumleler = kucult(metin).match(/[^.?!\n]+[.?!]?/gu) ?? [];
  if (
    cumleler.some(
      (c) => yokOlur.test(c) && !c.includes("?") && !/sanıl|yanlış|değil|düşün/u.test(c),
    )
  ) {
    uyarilar.push({
      blok,
      kod: "enerji",
      kesin: false,
      mesaj:
        "Bu slayt enerjinin yok olduğunu söylüyor olabilir. Enerji başka bir türe dönüşür; ifadeyi kontrol edin.",
      istek:
        "Enerjinin yok olduğunu söyleme; hangi enerjiye dönüştüğünü ve çevreye yayıldığını yaz.",
    });
  }
  return uyarilar;
}

// The model sometimes slips letters of another alphabet into a Turkish word ("մեծükten").
// Greek is left out: α, β, π and Δ are ordinary symbols in maths and science.
const YABANCI_HARF =
  /[\p{L}]*[\p{Script=Armenian}\p{Script=Cyrillic}\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Georgian}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Devanagari}\p{Script=Thai}][\p{L}\p{M}]*/u;

/** The first word holding a letter that Turkish text would not have, or null. */
export function yabanciHarfliSozcuk(metin: string): string | null {
  return YABANCI_HARF.exec(metin)?.[0] ?? null;
}

const KAZANIM_KODU = /\b[A-ZÇĞİÖŞÜ]{1,6}\.\d{1,2}\.\d{1,2}(?:\.\d{1,2})*\.?/u;

const KOK_DISI = new Set(["konusu", "nedir", "üzerine", "içinde", "arasındaki", "günlük"]);
const kokler = (konu: string) =>
  kucult(konu)
    .split(/[^\p{L}]+/u)
    .filter((w) => w.length >= 5 && !KOK_DISI.has(w))
    .map((w) => w.slice(0, 5));

/**
 * What the teacher should look at before approving. Computed from the plan as it is now, so a
 * corrected section stops warning by itself. `serbest`: the topic was typed by the teacher.
 */
export function planDenetle(plan: Plan, konu: string, serbest = false): Uyari[] {
  const uyarilar = plan.slaytlar.flatMap((s, i) => slaytDenetle(s, i, konu));
  const son = plan.slaytlar[4];
  if (son && !soruMu(son.maddeler[son.maddeler.length - 1] ?? "")) {
    uyarilar.push({
      blok: "slayt5",
      kod: "cikis",
      kesin: true,
      mesaj:
        "Çıkış sorusu yok. Bölümü yeniden üretebilir ya da son maddeye bir soru yazabilirsiniz.",
      istek:
        "Son madde, öğrencinin tek cümleyle yanıtlayacağı ve soru işaretiyle biten bir çıkış sorusu olsun.",
    });
  }

  // "Hangisi daha uygun olabilir?": a short question pointing at something it does not name.
  const cikis = son ? (son.maddeler[son.maddeler.length - 1] ?? "") : "";
  const isaretEden = /(?:^|\s)(?:hangi(?:si|leri)\p{L}*|bu|bun(?:u|un|lar)\p{L}*)(?=[\s?]|$)/u.test(
    kucult(cikis),
  );
  if (soruMu(cikis) && isaretEden && cikis.trim().split(/\s+/).length <= 5) {
    const adlar = kokler([konu, ...plan.kavramlar.map((k) => k.terim)].join(" "));
    if (adlar.length > 0 && !adlar.some((a) => kucult(cikis).includes(a))) {
      uyarilar.push({
        blok: "slayt5",
        kod: "cikis",
        kesin: false,
        mesaj:
          "Çıkış sorusu tek başına anlaşılmıyor olabilir. Neyin sorulduğunu adıyla yazmayı düşünün.",
        istek: "Çıkış sorusu tek başına anlaşılsın; sorulan kavramı adıyla yaz.",
      });
    }
  }

  const parcalar: [BlokId, string][] = [
    ["hedefler", plan.hedefler.join("\n")],
    ["kavramlar", plan.kavramlar.map((k) => `${k.terim}: ${k.tanim}`).join("\n")],
    ...plan.slaytlar.map((s, i): [BlokId, string] => [slaytKimligi(i), slaytMetni(s)]),
    ["sorular", plan.sorular.map((s) => s.soru).join("\n")],
  ];
  for (const [blok, metin] of parcalar) {
    if (KAZANIM_KODU.test(metin)) {
      uyarilar.push({
        blok,
        kod: "kod",
        kesin: false,
        mesaj: "Metinde bir kazanım kodu geçiyor. Kodu MEB programından doğrulayın ya da silin.",
        istek: "Kazanım ya da öğrenme çıktısı kodu yazma.",
      });
    }
  }

  // The same sections, with the notes and answers that only the teacher sees.
  const butunMetinler: [BlokId, string][] = [
    ...parcalar.slice(0, 2),
    ...plan.slaytlar.map((s, i): [BlokId, string] => [
      slaytKimligi(i),
      [slaytMetni(s), s.ogretmenNotu ?? "", s.gorsel].join("\n"),
    ]),
    ["sorular", plan.sorular.map((s) => Object.values(s).join("\n")).join("\n")],
    ["yanilgi", Object.values(plan.yanilgi).join("\n")],
  ];
  for (const [blok, metin] of butunMetinler) {
    const sozcuk = yabanciHarfliSozcuk(metin);
    if (!sozcuk) continue;
    uyarilar.push({
      blok,
      kod: "alfabe",
      kesin: true,
      mesaj: `“${sozcuk}” sözcüğünde Türkçede olmayan harfler var. Düzeltin ya da bölümü yeniden üretin.`,
      istek: `"${sozcuk}" bozuk yazılmış; yalnızca Türk alfabesinin harflerini kullan.`,
    });
  }

  // Mean and median: the explanation has to be enough for the exercise that follows it.
  const tanim = (ad: RegExp) => plan.kavramlar.find((k) => ad.test(kucult(k.terim)));
  const ortalama = tanim(/ortalama/u);
  if (ortalama && !(/topla/u.test(kucult(ortalama.tanim)) && /böl/u.test(kucult(ortalama.tanim)))) {
    uyarilar.push({
      blok: "kavramlar",
      kod: "tanim",
      kesin: false,
      mesaj:
        "Ortalama tanımı nasıl hesaplandığını söylemiyor olabilir: sayıların toplamı, sayı adedine bölünür.",
      istek:
        "Aritmetik ortalamayı “sayıların toplamının sayı adedine bölünmesiyle bulunur” biçiminde açık tanımla.",
    });
  }
  const anlatim = kucult([...parcalar.slice(1, 5).map(([, m]) => m)].join("\n"));
  if (/ortanca/u.test(kucult(parcalar.map(([, m]) => m).join("\n")))) {
    const ciftAnlatildi = /çift|ortadaki iki|iki (?:sayının|değerin) ortalama/u.test(anlatim);
    plan.slaytlar.forEach((s, i) => {
      if (ciftAnlatildi || i < 1) return;
      const cizilen = slaytGorseli(s, i).cizimler.flatMap((c) =>
        c.cizim.tur === "sayi_dagilimi" ? [c.cizim.degerler] : [],
      );
      const veri = cizilen.length > 0 ? cizilen : sayiListeleri(s.maddeler.join("\n"));
      const cift = veri.find((v) => v.length >= 4 && v.length % 2 === 0);
      if (cift) {
        uyarilar.push({
          blok: slaytKimligi(i),
          kod: "cift-veri",
          kesin: false,
          veri: cift,
          mesaj:
            "Bu alıştırma için gerekli açıklama eksik olabilir: veri sayısı çift, ama ortancanın çift sayıda veride nasıl bulunduğu anlatılmıyor.",
          istek:
            "Veri sayısı çift; ortadaki iki değerin ortalamasının alındığını söyle ya da tek sayıda veri kullan.",
        });
      }
    });
  }

  // A concept promised in the objectives has to be taught on some slide.
  const parcaKokleri = (m: string) =>
    kucult(m)
      .split(/[^\p{L}]+/u)
      .filter((w) => w.length >= 4)
      .map((w) => w.slice(0, 5));
  const hepsiVar = (metin: string, k: string[]) => k.every((x) => metin.includes(x));
  const slaytlarda = kucult(
    plan.slaytlar
      .map((s) =>
        [slaytMetni(s), s.ogretmenNotu ?? "", s.cizim ? JSON.stringify(s.cizim) : ""].join("\n"),
      )
      .join("\n"),
  );
  // "Ortalama" is enough for "aritmetik ortalama"; "enerji" is not for "kinetik enerji", because
  // several of the plan's concepts share that word.
  const kokSayisi = (x: string) =>
    plan.kavramlar.filter((k) => parcaKokleri(k.terim).includes(x)).length;
  const ayirtEden = (kok: string[]) => {
    const tek = kok.filter((x) => kokSayisi(x) === 1);
    return tek.length > 0 ? tek : kok;
  };
  const islenmeyen = plan.kavramlar
    .filter((k) => {
      const kok = parcaKokleri(k.terim);
      return (
        kok.length > 0 &&
        plan.hedefler.some((h) => hepsiVar(kucult(h), kok)) &&
        !ayirtEden(kok).some((x) => slaytlarda.includes(x))
      );
    })
    .map((k) => k.terim);
  if (islenmeyen.length > 0) {
    const adlar = islenmeyen.map((t) => `“${t}”`).join(", ");
    uyarilar.push({
      blok: "hedefler",
      kod: "hedef",
      kesin: false,
      mesaj: `Hedeflerde geçen ${adlar} slaytlarda işlenmiyor olabilir. Hedefi ya da slaytları düzeltin.`,
      istek: `Hedefler yalnızca bu planın slaytlarında gerçekten işlenenleri kapsasın. Slaytlarda işlenmeyen ${adlar} hedeflerde geçmesin.`,
    });
  }
  const enerji = plan.kavramlar.find((k) => kucult(k.terim).trim() === "enerji");
  if (enerji && /yapabilme gücü/u.test(kucult(enerji.tanim))) {
    uyarilar.push({
      blok: "kavramlar",
      kod: "tanim",
      kesin: false,
      mesaj:
        "Enerji “iş yapabilme gücü” diye tanımlanmış. Fizikte güç ayrı bir kavramdır; “iş yapabilme yeteneği” daha doğru olur.",
      istek: "Enerjiyi “iş yapabilme yeteneği” diye tanımla; “gücü” deme.",
    });
  }

  if (serbest) {
    const k = kokler(konu);
    const hepsi = kucult(parcalar.map(([, m]) => m).join("\n"));
    if (k.length > 0 && !k.some((x) => hepsi.includes(x))) {
      uyarilar.push({
        blok: "hedefler",
        kod: "konu",
        kesin: false,
        mesaj: "Planda konunuzdaki sözcükler geçmiyor. İçeriğin konuyla uyumunu kontrol edin.",
        istek: "Hedefler doğrudan dersin konusunu ele alsın.",
      });
    }
  }
  return uyarilar;
}

const METNI_ORTALAMA = /ortalama|ortanca/u;

/** A drawing made from the numbers a slide already has, for lessons on mean and median. */
export function cizimTuret(s: Slayt, sira: number, konu: string): Cizim | null {
  if (!ortaSlayt(sira) || s.cizim) return null;
  const metin = kucult([konu, slaytMetni(s)].join("\n"));
  if (!METNI_ORTALAMA.test(metin)) return null;
  const listeler = sayiListeleri(s.maddeler.join("\n"), 4).filter((l) => l.length <= 12);
  const veri = listeler[0];
  if (listeler.length !== 1 || !veri || veri.some((d) => Math.abs(d) > 1_000_000)) return null;
  const birim = /\d\s*(dakika|dk|saat|sayfa|puan|kg|cm|metre|km|lira|°C)\b/u.exec(
    s.maddeler.join("\n"),
  );
  return {
    tur: "sayi_dagilimi",
    baslik: "Veri grubu",
    birim: birim?.[1] === "dk" ? "dakika" : (birim?.[1] ?? ""),
    degerler: veri,
    ortalama: /ortalama/u.test(metin),
    ortanca: /ortanca/u.test(metin),
  };
}

const sayilari = (metin: string) =>
  [...metin.matchAll(/\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:,\d+)?/g)].map((m) => sayiOku(m[0]));

/**
 * A practice slide's comparison table must not hold the result the student is asked for
 * ("İş: 24 joule | 18 joule"). A number that the slide's text never gives is a result: the row
 * shows "?" and the values go to the teacher's note.
 */
function cevabiGizle(c: Cizim, maddeler: string[]): { cizim: Cizim; not: string | null } {
  if (c.tur !== "karsilastirma") return { cizim: c, not: null };
  const verilen = new Set(sayilari(maddeler.join("\n")));
  if (verilen.size === 0) return { cizim: c, not: null };
  const gizli: string[] = [];
  const satirlar = c.satirlar.map((r) => {
    const sayilar = [...sayilari(r.sol), ...sayilari(r.sag)];
    if (sayilar.length === 0 || sayilar.every((n) => verilen.has(n))) return r;
    gizli.push(`${r.ozellik}: ${c.sol} ${r.sol}, ${c.sag} ${r.sag}`);
    return { ...r, sol: "?", sag: "?" };
  });
  return gizli.length === 0
    ? { cizim: c, not: null }
    : {
        cizim: { ...c, satirlar },
        not: `Çizimde “?” olan yerin cevabı (kontrol edin): ${gizli.join("; ")}.`,
      };
}

/** One slide's certain repairs: none of them invents content. */
export function slaytOnar(s: Slayt, sira: number, konu: string): Slayt {
  let maddeler = s.maddeler;
  let ogretmenNotu = s.ogretmenNotu;
  // An instruction for the teacher moves to the teacher note, while two lines stay on the slide.
  const yonergeler = maddeler.filter(ogretmenDiliVar);
  if (yonergeler.length > 0 && maddeler.length - yonergeler.length >= 2) {
    maddeler = maddeler.filter((m) => !ogretmenDiliVar(m));
    ogretmenNotu = [ogretmenNotu, ...yonergeler].filter(Boolean).join(" ").slice(0, 600);
  }
  // The exit question is there, but not last.
  if (sira === 4 && !soruMu(maddeler[maddeler.length - 1] ?? "")) {
    const i = maddeler.map(soruMu).lastIndexOf(true);
    const soru = maddeler[i];
    if (soru !== undefined) maddeler = [...maddeler.filter((_, k) => k !== i), soru];
  }
  let cizim = cizimYeri(sira) ? (s.cizim ?? cizimTuret({ ...s, maddeler }, sira, konu)) : null;
  // What the slide asks for is calculated: the answer key would miss it otherwise.
  if (cizim?.tur === "sayi_dagilimi") {
    const m = kucult(maddeler.join("\n"));
    cizim = {
      ...cizim,
      ortalama: cizim.ortalama || m.includes("ortalama"),
      ortanca: cizim.ortanca || m.includes("ortanca"),
    };
  }
  if (cizim && sira === 3) {
    const g = cevabiGizle(cizim, maddeler);
    cizim = g.cizim;
    if (g.not) ogretmenNotu = [ogretmenNotu, g.not].filter(Boolean).join(" ").slice(0, 600);
  }
  // "No drawing" is left out rather than written as null: null in a saved plan can also mean
  // that the teacher took the drawing off, and a new plan must not carry that doubt.
  const { cizim: _eski, ...kalan } = s;
  return {
    ...kalan,
    maddeler,
    ...(ogretmenNotu !== undefined ? { ogretmenNotu } : {}),
    ...(cizim ? { cizim } : {}),
  };
}

export function planOnar(plan: Plan, konu: string): Plan {
  return { ...plan, slaytlar: plan.slaytlar.map((s, i) => slaytOnar(s, i, konu)) };
}

// Worth one more request: the lesson does not work without them. The rest is for the teacher.
const YENILENECEK: readonly UyariKodu[] = [
  "cikis",
  "hesap",
  "istatistik",
  "alfabe",
  "cizim-veri",
  "enerji",
  "cift-veri",
  "veri-adedi",
  "birim",
  "hedef",
  "tanim",
  "bilgi",
];

/** The one section to ask for again, with every problem found in it; null when none needs it. */
export function yenilenecekBolum(uyarilar: Uyari[]): { blok: BlokId; istek: string } | null {
  for (const kod of YENILENECEK) {
    const ilk = uyarilar.find((u) => u.kod === kod);
    if (!ilk) continue;
    return {
      blok: ilk.blok,
      istek: uyarilar
        .filter((u) => u.blok === ilk.blok)
        .map((u) => u.istek)
        .join(" "),
    };
  }
  return null;
}
