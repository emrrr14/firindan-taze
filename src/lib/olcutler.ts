import { z } from "zod";

// Evaluation criteria by subject. A science answer is judged on whether the science is right,
// not only on how it is written; the teacher can still rename or rewrite any criterion.

export type Olcut = { ad: string; aciklama: string };
export type DortOlcut = readonly [Olcut, Olcut, Olcut, Olcut];

export const OLCUT_TURLERI = [
  "genel",
  "fen",
  "matematik",
  "turkce",
  "sosyal",
  "yabanci-dil",
] as const;
export type OlcutTuru = (typeof OLCUT_TURLERI)[number];

export const OLCUT_SETLERI: Record<OlcutTuru, { ad: string; olcutler: DortOlcut }> = {
  genel: {
    ad: "Genel yazma",
    olcutler: [
      {
        ad: "Düşünce ve savunma",
        aciklama: "Ana düşünce belli mi; gerekçe ve örneklerle destekleniyor mu?",
      },
      { ad: "Açıklık", aciklama: "Cümleler anlaşılır mı; anlatım akıcı mı?" },
      {
        ad: "Yapı",
        aciklama: "Giriş, gelişme ve sonuç var mı; paragraflar birbirine bağlanıyor mu?",
      },
      {
        ad: "Dil ve yazım",
        aciklama: "Yazım, noktalama ve sözcük seçimi sınıf düzeyine uygun mu?",
      },
    ],
  },
  fen: {
    ad: "Fen bilimleri",
    olcutler: [
      {
        ad: "Bilimsel doğruluk",
        aciklama: "Yazılan bilgiler bilimsel olarak doğru mu; kavram yanılgısı var mı?",
      },
      {
        ad: "Kavramların doğru kullanımı",
        aciklama: "Dersin kavramları yerinde ve doğru anlamda kullanılmış mı?",
      },
      {
        ad: "Kanıt ve örneklerle açıklama",
        aciklama: "Açıklamalar gözlem, örnek ya da neden-sonuç ilişkisiyle destekleniyor mu?",
      },
      {
        ad: "Anlatım ve dil",
        aciklama: "Metin anlaşılır mı; yazım ve noktalama sınıf düzeyine uygun mu?",
      },
    ],
  },
  matematik: {
    ad: "Matematik",
    olcutler: [
      {
        ad: "Matematiksel doğruluk",
        aciklama: "Hesaplar, tanımlar ve sonuçlar doğru mu?",
      },
      {
        ad: "Akıl yürütme",
        aciklama: "Sonuca nasıl ulaşıldığı gerekçelendiriliyor mu; genellemeler geçerli mi?",
      },
      {
        ad: "Çözüm yönteminin açıklanması",
        aciklama: "İzlenen adımlar sırayla ve eksiksiz anlatılmış mı?",
      },
      {
        ad: "Matematiksel ifade ve anlaşılabilirlik",
        aciklama: "Terimler ve semboller doğru kullanılmış mı; anlatım açık mı?",
      },
    ],
  },
  turkce: {
    ad: "Türkçe",
    olcutler: [
      {
        ad: "Düşünce ve savunma",
        aciklama: "Ana düşünce belli mi; gerekçe ve örneklerle savunuluyor mu?",
      },
      {
        ad: "Metin yapısı",
        aciklama: "Giriş, gelişme ve sonuç var mı; paragraflar düzenli mi?",
      },
      {
        ad: "Açıklık ve tutarlılık",
        aciklama: "Cümleler anlaşılır mı; düşünceler çelişmeden ilerliyor mu?",
      },
      {
        ad: "Dil ve yazım",
        aciklama: "Yazım, noktalama ve sözcük seçimi sınıf düzeyine uygun mu?",
      },
    ],
  },
  sosyal: {
    ad: "Sosyal bilimler",
    olcutler: [
      {
        ad: "Bilgi doğruluğu",
        aciklama: "Olaylar, kavramlar ve bilgiler doğru aktarılmış mı?",
      },
      {
        ad: "Neden-sonuç ilişkisi",
        aciklama: "Olayların nedenleri ve sonuçları birbirine bağlanıyor mu?",
      },
      {
        ad: "Kanıt ve örnek kullanımı",
        aciklama: "Görüşler örnek, veri ya da kaynakla destekleniyor mu?",
      },
      {
        ad: "Anlatım ve tutarlılık",
        aciklama: "Metin anlaşılır ve kendi içinde tutarlı mı?",
      },
    ],
  },
  "yabanci-dil": {
    ad: "Yabancı dil",
    olcutler: [
      {
        ad: "Görevi yerine getirme",
        aciklama: "Metin yönergede isteneni karşılıyor mu; içerik yeterli mi?",
      },
      {
        ad: "Sözcük kullanımı",
        aciklama: "Sözcükler düzeye uygun, yerinde ve çeşitli mi?",
      },
      {
        ad: "Dil bilgisi",
        aciklama: "Cümle yapıları ve zaman kullanımı düzeye göre doğru mu?",
      },
      {
        ad: "Metin düzeni",
        aciklama: "Düşünceler sıralı mı; cümleler ve paragraflar birbirine bağlanıyor mu?",
      },
    ],
  },
};

const DERS_TURLERI: Record<string, OlcutTuru> = {
  fen: "fen",
  fizik: "fen",
  kimya: "fen",
  biyoloji: "fen",
  matematik: "matematik",
  turkce: "turkce",
  edebiyat: "turkce",
  sosyal: "sosyal",
  "hayat-bilgisi": "sosyal",
  din: "sosyal",
  inkilap: "sosyal",
  tarih: "sosyal",
  cografya: "sosyal",
  felsefe: "sosyal",
  ingilizce: "yabanci-dil",
};

/** The criteria a lesson from the official programme starts with: its course decides. */
export function dersinOlcutTuru(dersKodu: string | undefined): OlcutTuru {
  return (dersKodu && DERS_TURLERI[dersKodu]) || "genel";
}

// A typed topic has no course. Its subject is read from its words only when they leave no
// doubt ("aritmetik ortalama ve ortanca"); otherwise the general writing criteria are used
// and the teacher picks. Word beginnings, lower case; "!" marks a whole word.
const KONU_SOZCUKLERI: Record<Exclude<OlcutTuru, "genel">, readonly string[]> = {
  matematik: [
    "matematik",
    "aritmetik",
    "ortalama",
    "ortanca",
    "medyan",
    "kesir",
    "ondalık",
    "yüzde",
    "oran!",
    "orantı",
    "denklem",
    "eşitsizlik",
    "üçgen",
    "dörtgen",
    "çokgen",
    "çember",
    "daire",
    "geometri",
    "olasılık",
    "çarpma",
    "bölme",
    "toplama",
    "çıkarma",
    "çarpan",
    "asal",
    "rasyonel",
    "üslü",
    "karekök",
    "cebir",
    "fonksiyon",
    "polinom",
    "türev",
    "integral",
    "logaritma",
    "trigonometri",
    "istatistik",
    "sayılar",
    "sayıların",
    "sayı!",
    "problem",
  ],
  fen: [
    "enerji",
    "kuvvet",
    "hücre",
    "fotosentez",
    "madde!",
    "maddenin",
    "ısı!",
    "ısının",
    "sıcaklık",
    "elektrik",
    "ışık",
    "ışığ",
    "ses!",
    "sesin",
    "basınç",
    "gezegen",
    "güneş",
    "mevsim",
    "dna!",
    "asit",
    "atom",
    "molekül",
    "element",
    "bileşik",
    "karışım",
    "sürtünme",
    "kütle",
    "ağırlık",
    "canlı",
    "ekosistem",
    "besin",
    "sindirim",
    "solunum",
    "dolaşım",
    "mıknatıs",
    "kimyasal",
    "fiziksel",
    "evren",
    "uzay",
    "bitki",
    "deney",
  ],
  turkce: [
    "kompozisyon",
    "paragraf",
    "hikâye",
    "hikaye",
    "öykü",
    "şiir",
    "roman!",
    "masal",
    "noktalama",
    "yazım",
    "fiil",
    "sıfat",
    "zamir",
    "zarf!",
    "cümle",
    "edebiyat",
    "atasöz",
    "deyim",
    "sözcük",
    "anlatım",
  ],
  sosyal: [
    "tarih",
    "coğrafya",
    "osmanlı",
    "cumhuriyet",
    "atatürk",
    "savaş",
    "devlet",
    "anayasa",
    "demokrasi",
    "vatandaş",
    "nüfus",
    "göç!",
    "göçler",
    "harita",
    "kültür",
    "ekonomi",
    "ticaret",
    "medeniyet",
    "uygarlık",
    "inkılap",
    "felsefe",
    "ahlak",
    "hukuk",
    "toplum",
    "kıta",
  ],
  "yabanci-dil": ["ingilizce", "english", "almanca", "fransızca", "tense", "grammar", "vocabulary"],
};

/**
 * The criteria set a typed topic points to, or "genel" when its words do not single out
 * one subject. One subject must have more matching words than every other.
 */
export function konununOlcutTuru(konu: string | undefined): OlcutTuru {
  if (!konu) return "genel";
  const sozcukler = konu
    .toLocaleLowerCase("tr")
    .split(/[^\p{L}]+/u)
    .filter(Boolean);
  let secilen: OlcutTuru = "genel";
  let enCok = 0;
  let esit = false;
  for (const [tur, kokler] of Object.entries(KONU_SOZCUKLERI) as [OlcutTuru, readonly string[]][]) {
    const sayi = sozcukler.filter((s) =>
      kokler.some((k) => (k.endsWith("!") ? s === k.slice(0, -1) : s.startsWith(k))),
    ).length;
    if (sayi > enCok) {
      secilen = tur;
      enCok = sayi;
      esit = false;
    } else if (sayi === enCok && sayi > 0) {
      esit = true;
    }
  }
  return enCok > 0 && !esit ? secilen : "genel";
}

export function setinOlcutleri(tur: OlcutTuru): Olcut[] {
  return OLCUT_SETLERI[tur].olcutler.map((o) => ({ ...o }));
}

export const OLCUT_AD_SINIRI = 40;
export const OLCUT_ACIKLAMA_SINIRI = 160;

const tekSatir = (v: string) => v.replace(/\s+/g, " ").trim();
const esitle = (v: string) => tekSatir(v).toLocaleLowerCase("tr");

export const OlcutSema = z.object({
  ad: z.string().max(200).transform(tekSatir).pipe(z.string().min(2).max(OLCUT_AD_SINIRI)),
  aciklama: z.string().max(600).transform(tekSatir).pipe(z.string().max(OLCUT_ACIKLAMA_SINIRI)),
});

/** Exactly four criteria with four different names. */
export const OlcutlerSema = z
  .array(OlcutSema)
  .length(4)
  .refine((liste) => new Set(liste.map((o) => esitle(o.ad))).size === liste.length, {
    message: "Ölçüt adları birbirinden farklı olmalıdır.",
  });

export type OlcutHatasi = { sira: number; mesaj: string };

/** What is wrong with the teacher's edited criteria, for the form; empty when they can be used. */
export function olcutHatalari(olcutler: Olcut[]): OlcutHatasi[] {
  const hatalar: OlcutHatasi[] = [];
  const gorulen = new Map<string, number>();
  olcutler.forEach((o, sira) => {
    const ad = tekSatir(o.ad);
    if (ad.length < 2) {
      hatalar.push({ sira, mesaj: "Ölçüt adını yazın (en az 2 karakter)." });
    } else if (ad.length > OLCUT_AD_SINIRI) {
      hatalar.push({ sira, mesaj: `Ölçüt adı en fazla ${OLCUT_AD_SINIRI} karakter olabilir.` });
    } else if (gorulen.has(esitle(ad))) {
      hatalar.push({ sira, mesaj: "Bu ad başka bir ölçütte kullanılıyor." });
    } else if (tekSatir(o.aciklama).length > OLCUT_ACIKLAMA_SINIRI) {
      hatalar.push({
        sira,
        mesaj: `Açıklama en fazla ${OLCUT_ACIKLAMA_SINIRI} karakter olabilir.`,
      });
    }
    if (ad.length >= 2) gorulen.set(esitle(ad), sira);
  });
  return hatalar;
}

/** True when the teacher's criteria differ from the set they started from. */
export function olcutlerDegisti(tur: OlcutTuru, olcutler: Olcut[]): boolean {
  const varsayilan = OLCUT_SETLERI[tur].olcutler;
  return (
    olcutler.length !== varsayilan.length ||
    olcutler.some(
      (o, i) =>
        tekSatir(o.ad) !== varsayilan[i]?.ad || tekSatir(o.aciklama) !== varsayilan[i]?.aciklama,
    )
  );
}
