import { istatistik, sayiYaz } from "./cizim-hesap";
import type { Cizim } from "./cizim-schema";
import { hesapHatalari, sayiListeleri, sayiOku } from "./ifade-denetimi";
import type { BlokId, Plan, Slayt } from "./plan-schema";
import { cizimYeri, soruMu } from "./slayt-duzeni";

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
  | "konu";

export type Uyari = {
  blok: BlokId;
  kod: UyariKodu;
  /** Right or wrong by rule; false for a heuristic. */
  kesin: boolean;
  mesaj: string;
  /** What the model is told when the section is written again. */
  istek: string;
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

const slaytMetni = (s: Slayt) => [s.baslik, ...s.maddeler].join("\n");
const slaytKimligi = (i: number) => `slayt${i + 1}` as BlokId;

function istatistikIddialari(metin: string): { ad: "ortalama" | "ortanca"; deger: number }[] {
  const re =
    /(ortalama|ortanca)(?:sı)?(?:\s+(?:değer|süre|sayı)(?:i|si)?)?\s*(?:=|:|,)?\s*(\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:,\d+)?)(?!\s*[-+*/×÷(]|[\d.,]*\s*(?:ve|,)\s*\d)/gu;
  return [...kucult(metin).matchAll(re)].map((m) => ({
    ad: m[1] as "ortalama" | "ortanca",
    deger: sayiOku(m[2] ?? ""),
  }));
}

function slaytDenetle(s: Slayt, i: number, konu: string): Uyari[] {
  const blok = slaytKimligi(i);
  const uyarilar: Uyari[] = [];
  const metin = slaytMetni(s);
  const cizim = cizimYeri(i) ? s.cizim : null;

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
  if (cizim?.tur === "sayi_dagilimi") {
    const imza = (l: number[]) => [...l].sort((a, b) => a - b).join(";");
    const uygun = listeler.filter((l) => l.length >= 4 || l.length === cizim.degerler.length);
    if (uygun.length > 0 && !uygun.some((l) => imza(l) === imza(cizim.degerler))) {
      uyarilar.push({
        blok,
        kod: "cizim-veri",
        kesin: true,
        mesaj: "Çizimdeki sayılar maddelerdeki sayılarla aynı değil. İkisini karşılaştırın.",
        istek: "Çizimdeki sayılar maddelerdeki sayılarla birebir aynı olsun.",
      });
    }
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
  if (s.maddeler.some((m) => m.length > 170)) {
    uyarilar.push({
      blok,
      kod: "uzun",
      kesin: false,
      mesaj: "Bir madde sınıfın arkasından okunamayacak kadar uzun. Kısaltmayı düşünün.",
      istek: "Her madde en çok 20 sözcük olsun.",
    });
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
      const veri =
        s.cizim?.tur === "sayi_dagilimi"
          ? [s.cizim.degerler]
          : sayiListeleri(s.maddeler.join("\n"));
      if (veri.some((v) => v.length >= 4 && v.length % 2 === 0)) {
        uyarilar.push({
          blok: slaytKimligi(i),
          kod: "cift-veri",
          kesin: false,
          mesaj:
            "Bu alıştırma için gerekli açıklama eksik olabilir: veri sayısı çift, ama ortancanın çift sayıda veride nasıl bulunduğu anlatılmıyor.",
          istek:
            "Veri sayısı çift; ortadaki iki değerin ortalamasının alındığını söyle ya da tek sayıda veri kullan.",
        });
      }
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
  if (!cizimYeri(sira) || s.cizim) return null;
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
  const cizim = cizimYeri(sira) ? (s.cizim ?? cizimTuret({ ...s, maddeler }, sira, konu)) : null;
  return {
    ...s,
    maddeler,
    ...(ogretmenNotu !== undefined ? { ogretmenNotu } : {}),
    cizim,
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
  "cizim-veri",
  "enerji",
  "cift-veri",
  "birim",
  "tanim",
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
