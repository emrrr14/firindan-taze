import { z } from "zod";

import { jsonIste } from "./ai-json.server";
import type { Sonuc } from "./hatalar";
import {
  ModelDegerlendirmeSema,
  OLCUT_ADLARI,
  enAzKelime,
  type Degerlendirme,
  type GeriBildirim,
  type KompozisyonIstek,
} from "./kompozisyon-schema";
import { TESPIT_JSON_ALANLARI, tespitTemizle } from "./yanilgi";
import { tespitKurallari } from "./yanilgi-istem.server";

const SEMA = {
  type: "object",
  properties: {
    durum: { type: "string", enum: ["tamam", "kisa", "kompozisyon_degil"] },
    olcutler: {
      type: "array",
      description: "durum tamam ise tam 4 ölçüt, verilen sırayla; değilse boş liste.",
      items: {
        type: "object",
        properties: {
          ad: { type: "string", enum: [...OLCUT_ADLARI] },
          puan: { type: "integer", enum: [1, 2, 3, 4, 5] },
          gerekce: { type: "string", description: "Metinden kanıt gösteren tek cümle." },
        },
        required: ["ad", "puan", "gerekce"],
        additionalProperties: false,
      },
    },
    geri_bildirimler: {
      type: "array",
      description: "durum tamam ise 4 ile 8 arasında geri bildirim; değilse boş liste.",
      items: {
        type: "object",
        properties: {
          alinti: {
            type: "string",
            description:
              "Metinden birebir, en fazla 20 kelimelik alıntı; başka bir alıntıyla çakışmaz.",
          },
          tur: { type: "string", enum: ["guclu", "gelistir"] },
          yorum: { type: "string", description: "Yalnızca bu alıntının içindeki duruma değinir." },
          ornek: {
            type: ["string", "null"],
            description: "Düzeltilmiş kısa örnek; yoksa null.",
          },
        },
        required: ["alinti", "tur", "yorum", "ornek"],
        additionalProperties: false,
      },
    },
    ogrenciye_not: { type: "string", description: "durum tamam değilse boş metin." },
    ...TESPIT_JSON_ALANLARI,
  },
  required: ["durum", "olcutler", "geri_bildirimler", "ogrenciye_not", "yanilgi", "etkinlik"],
  additionalProperties: false,
};

export { dogrula as kompozisyonDogrula };

export function kompozisyonIstemi(sinif: number, yonerge: string): string {
  const y = yonerge || "belirtilmedi";
  return `Bir öğretmenin ${sinif}. sınıf öğrencisinin kompozisyonuna geri bildirim hazırlamasına yardım ediyorsun. Ödev yönergesi: ${y}. Kompozisyon hangi dilde yazılmışsa o dilde yaz; emin değilsen Türkçe yaz.
Dört ölçütü 1 ile 5 arasında puanla ve her puan için metinden kanıt gösteren tek cümlelik gerekçe yaz:
- Düşünce ve savunma: ana fikir açık mı, gerekçe ve örneklerle destekleniyor mu
- Açıklık: cümleler anlaşılır mı, anlatım akıcı mı
- Yapı: giriş, gelişme, sonuç ve paragraflar arası geçişler
- Dil ve yazım: yazım, noktalama, sözcük seçimi
Puanları ${sinif}. sınıf düzeyinden beklenene göre ver; yetişkin yazarlığıyla kıyaslama.
Metin üzerinde 4 ile 8 arasında geri bildirim yaz. Her biri için metinden BİREBİR alınmış, en fazla 20 kelimelik bir alıntı ver; harfi harfine aynı olmalı, yoksa ekranda işaretlenemez. En az iki tanesi güçlü yan olsun. "gelistir" türündekilerde ne yapılacağını somut söyle ve mümkünse düzeltilmiş kısa bir örnek ver. Aynı cümleyi birden fazla kez işaretleme.
Her metin içi geri bildirim yalnızca işaretlenen alıntının (alinti) kendi içindeki bir duruma değinmelidir. Farklı paragraflardaki yazım, noktalama veya anlatım hatalarını (örneğin 3. paragraftaki "herkezin" veya başka bir cümledeki "birşey" hatasını) kesinlikle 1. paragraftaki bir yorumun içine topluca yazma. Her yazım ya da noktalama hatasını mutlaka kendi geçtiği tam cümle veya kelime öbeği üzerinde ayrı bir "gelistir" geri bildirimi olarak göster; içinde belirgin yazım hatası bulunan bir cümleyi tek başına "guclu" olarak işaretleme.
Alıntılar net, metinden birebir alınmış ve birbiriyle çakışmayan ifadeler olsun: bir alıntıdaki sözcükler başka bir alıntıda yer almasın. Hata sayısı 8 geri bildirime sığmıyorsa en önemlilerini seç; kalanları başka bir yorumun içine ekleme.
Öğrenciye not: 3 ya da 4 cümle, "sen" diliyle. Cümleye 'Sen' sözcüğüyle başlama. Önce gerçek bir güçlü yanı söyle, sonra en önemli iki adımı ver, cesaretlendirerek bitir. Puanlardan söz etme.
Yapma: toplam not ya da yüzde verme; öğrencinin kişiliği, zekâsı ya da ailesi hakkında çıkarım yapma; metnin yapay zekâyla yazıldığını ya da kopya olduğunu ileri sürme; alıntı uydurma.
${tespitKurallari(
  "Yalnızca metin ödev konusuna dair yanlış bir kavrayış içeriyorsa doldur; yoksa ikisini de null yaz. durum tamam değilse ikisi de null olur.",
)}
Metin ${enAzKelime(sinif)} kelimeden kısaysa durum alanına "kisa", kompozisyon değilse "kompozisyon_degil" yaz ve puanlama.
Bu bir taslaktır; puanları ve notu öğretmen düzeltip onaylayacak.`;
}

const DurumSema = z.object({ durum: z.enum(["tamam", "kisa", "kompozisyon_degil"]) });

function dogrula(ham: unknown): Degerlendirme | null {
  const d = DurumSema.safeParse(ham);
  if (!d.success) return null;
  if (d.data.durum !== "tamam") return { durum: d.data.durum };

  const r = ModelDegerlendirmeSema.safeParse(ham);
  if (!r.success) return null;
  // Put the four criteria in the fixed order, by name when the names are usable.
  const olcutler = OLCUT_ADLARI.map((ad, i) => {
    const o = r.data.olcutler.find((x) => x.ad === ad) ?? r.data.olcutler[i];
    return o ? { puan: o.puan, gerekce: o.gerekce } : null;
  });
  if (olcutler.some((o) => o === null)) return null;

  return {
    durum: "tamam",
    olcutler: olcutler.flatMap((o) => (o ? [o] : [])),
    geri_bildirimler: r.data.geri_bildirimler.map((g): GeriBildirim => {
      const ornek = g.ornek?.trim();
      return { alinti: g.alinti, tur: g.tur, yorum: g.yorum, ...(ornek ? { ornek } : {}) };
    }),
    ogrenciye_not: r.data.ogrenciye_not,
    ...tespitTemizle(ham),
  };
}

export async function kompozisyonDegerlendir(
  istek: KompozisyonIstek,
): Promise<Sonuc<Degerlendirme>> {
  return jsonIste({
    etiket: "kompozisyon",
    sistem: kompozisyonIstemi(istek.sinif, istek.yonerge),
    girdi: [{ role: "user", content: istek.metin }],
    ad: "kompozisyon_geri_bildirimi",
    sema: SEMA,
    dogrula,
  });
}
