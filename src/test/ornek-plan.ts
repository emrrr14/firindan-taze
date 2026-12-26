import type { Cizim } from "@/lib/cizim-schema";
import type { Plan, Slayt } from "@/lib/plan-schema";

// Synthetic lessons for the tests: one in mathematics, one in science.

const slayt = (baslik: string, maddeler: string[], cizim: Cizim | null = null): Slayt => ({
  baslik,
  maddeler,
  gorsel: "Tahta çizimi",
  ogretmenNotu: "Önce tahmin alın.",
  sureDk: 8,
  cizim,
});

export const OKUMA_CIZIMI: Extract<Cizim, { tur: "sayi_dagilimi" }> = {
  tur: "sayi_dagilimi",
  baslik: "Okuma süreleri",
  birim: "dakika",
  degerler: [10, 15, 20, 25, 80],
  ortalama: true,
  ortanca: true,
};
export const ENERJI_CIZIMI: Extract<Cizim, { tur: "akis" }> = {
  tur: "akis",
  baslik: "Düşen topta enerji",
  not: "Enerji yok olmaz; topa, yere ve havaya dağılır.",
  dongu: false,
  adimlar: [
    { ad: "Potansiyel enerji", aciklama: "Top yüksekte", simge: "yukseklik" },
    { ad: "Kinetik enerji", aciklama: "Top düşüyor", simge: "hareket" },
    { ad: "Isı ve ses", aciklama: "Top yere çarpıyor", simge: "isi" },
  ],
};

export const MATEMATIK_KONUSU = "Kitap okuma sürelerinde aritmetik ortalama ve ortanca";
export const matematikPlani = (): Plan => ({
  hedefler: [
    "Okuma sürelerinin aritmetik ortalamasını hesaplar.",
    "Ortancayı bulur.",
    "Uç değerin etkisini açıklar.",
  ],
  kavramlar: [
    {
      terim: "Aritmetik ortalama",
      tanim: "Sayıların toplamının sayı adedine bölünmesiyle bulunur.",
    },
    {
      terim: "Ortanca",
      tanim:
        "Sıralı verinin ortasındaki değerdir; veri sayısı çiftse ortadaki ikisinin ortalamasıdır.",
    },
    { terim: "Veri", tanim: "Toplanan bilgidir." },
    { terim: "Uç değer", tanim: "Diğerlerinden uzak değerdir." },
  ],
  slaytlar: [
    slayt("Hangi sayı sınıfı anlatır?", ["Süreler farklı.", "Tahminin ne?"]),
    slayt("Ortalama ve ortanca", ["Topla, sonra böl.", "Sırala, ortadakini al."]),
    slayt(
      "Okuma süreleri",
      ["10, 15, 20, 25 ve 80 dakika.", "(10 + 15 + 20 + 25 + 80) / 5 = 30", "Ortanca 20 dakika."],
      OKUMA_CIZIMI,
    ),
    slayt("Sıra sende", ["15, 70, 10 ve 25 dakika okundu.", "Ortancayı nasıl bulursun?"], {
      ...OKUMA_CIZIMI,
      baslik: "Dört öğrenci",
      degerler: [15, 70, 10, 25],
    }),
    slayt("Özet", ["Ortalama her değerden etkilenir.", "80 çıkarsa hangisi daha çok değişir?"]),
  ],
  sorular: [
    { soru: "Hangisini seçerdin?", dusundurur: "Uç değeri." },
    { soru: "Uç değer atılır mı?", dusundurur: "Verinin anlamını." },
  ],
  yanilgi: { yanilgi: "Sıralamadan ortadakini almak.", cozum: "Önce sıralatın." },
  kontrolNotu: "Süreleri kontrol edin.",
});

export const FEN_KONUSU = "Enerji dönüşümü ve korunumu";
export const fenPlani = (): Plan => ({
  ...matematikPlani(),
  hedefler: ["Enerji dönüşümünü açıklar.", "Enerji türlerini ayırır.", "Sürtünmeyi örnekler."],
  kavramlar: [
    { terim: "Kinetik enerji", tanim: "Hareketten kaynaklanan enerjidir." },
    { terim: "Potansiyel enerji", tanim: "Konumdan kaynaklanan enerjidir." },
    { terim: "Sürtünme", tanim: "Harekete karşı koyan kuvvettir." },
    { terim: "Isı", tanim: "Sıcaklık farkıyla aktarılan enerjidir." },
  ],
  slaytlar: [
    slayt("Top durunca enerjisi nereye gider?", ["Top neden alçalır?", "Enerji yok mu oldu?"]),
    slayt("Enerji türleri", ["Hareket eden top.", "Yüksekteki top."]),
    slayt("Enerji dönüşür", ["Top düşer.", "Yere çarpınca ısınır."], ENERJI_CIZIMI),
    slayt("Sıra sende", ["Bisiklet sürtünmeyle duruyor.", "Hangi enerji ısıya dönüştü?"]),
    slayt("Özet", ["Enerji dönüşür.", "Duran topun enerjisi nereye gitti?"]),
  ],
});
