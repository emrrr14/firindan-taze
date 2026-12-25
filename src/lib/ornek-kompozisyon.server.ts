import { z } from "zod";

import { jsonIste, type JsonSema } from "./ai-json.server";
import type { Sonuc } from "./hatalar";
import { kisiselVeriVar } from "./kisisel-veri";
import {
  OrnekSema,
  enAzKelime,
  kelimeSayisi,
  type Ornek,
  type OrnekIstek,
} from "./kompozisyon-schema";
import { programBilgisi, type ProgramBilgisi } from "./mufredat";
import { konuBlogu, programBlogu } from "./mufredat-istem.server";

// A made-up student text for the lesson in the strip, so the teacher can try the evaluation
// without pasting a real student's work. It is written for that lesson: never a stock essay.

const SEMA: JsonSema = {
  type: "object",
  properties: {
    durum: {
      type: "string",
      enum: ["tamam", "uygun_degil"],
      description: "Konu okulda işlenmeye uygun değilse uygun_degil, uygunsa tamam.",
    },
    yonerge: {
      type: "string",
      description: "Tek cümlelik ödev yönergesi; durum tamam değilse boş metin.",
    },
    metin: {
      type: "string",
      description: "Öğrencinin bu yönergeye yazdığı metin; durum tamam değilse boş metin.",
    },
  },
  required: ["durum", "yonerge", "metin"],
  additionalProperties: false,
};

/** How long the sample is, by grade: always above the shortest text the evaluation accepts. */
export function ornekUzunlugu(sinif: number): { enAz: number; enCok: number } {
  if (sinif <= 4) return { enAz: 45, enCok: 70 };
  if (sinif <= 8) return { enAz: 80, enCok: 120 };
  return { enAz: 120, enCok: 170 };
}

function ortakKurallar(sinif: number): string {
  const { enAz, enCok } = ornekUzunlugu(sinif);
  return `- yonerge: bu dersin konusuna uygun, öğrenciden kısa bir açıklama ya da görüş yazısı isteyen tek cümlelik ödev yönergesi (en çok 160 karakter). Derse göre biçimi seç: matematikte bir kavramı kendi örneğiyle açıklatmak, fen bilimlerinde günlük hayattan bir olayı açıklatmak, Türkçede bir görüşü savundurmak, sosyal bilimlerde neden ve sonuç açıklatmak gibi. Yabancı dil dersinde yönergeyi Türkçe, öğrenci metnini o dilde ve sınıf düzeyinde yaz. Yönergeyi öğretmen yazar: yazım ve noktalama hatası içermez.
- metin: ${sinif}. sınıf öğrencisinin bu yönergeye yazdığı ${enAz} ile ${enCok} kelime arası metin, 2 ya da 3 paragraf. Bir öğrencinin defterinden aktarılmış gibi olsun: süslü geçişler, kusursuz anlatım ve yapay zekâ üslubu olmasın.
- Metnin gerçek bir güçlü yanı olsun (doğru ve somut bir açıklama ya da iyi bir örnek) ve gerçek zayıf yanları olsun: yalnızca metin alanında, bu yaşta sık görülen 2 ya da 3 yazım ya da noktalama hatası ("herkez", "yanlız", "bir şey" yerine "birşey", ayrı yazılması gereken "de" ekini bitişik yazmak gibi), bir belirsiz ya da tekrar eden cümle ve bu konuda bu yaşta sık görülen TEK bir kavram yanılgısı (yanlış bilgi ya da yanlış genelleme).
- Öğrenci adı, okul adı ya da kişisel bilgi yazma. Öğretmene not, açıklama, başlık etiketi ya da düzeltme ekleme: metin alanında yalnızca öğrencinin yazısı olsun.
- Öğrenme çıktısı ya da kazanım kodu yazma.`;
}

export function ornekIstemi(b: ProgramBilgisi): string {
  return `Bir öğretmen, yazılı çalışma değerlendirme aracını denemek için örnek bir öğrenci metni istiyor. ${b.sinif}. sınıf ${b.liste.ders} dersi, "${b.tema.ad}" konusu için gerçekçi bir ödev yönergesi ve öğrenci metni üret.
${programBlogu(b)}
Kurallar:
- durum alanına "tamam" yaz.
${b.odak ? '- Yönerge "Bu dersin odağı" satırındaki öğrenme çıktısıyla ilgili olsun.\n' : ""}${ortakKurallar(b.sinif)}`;
}

/** For a topic the teacher typed: the topic is data, and it is checked for suitability first. */
export function serbestOrnekIstemi(sinif: number, konu: string): string {
  return `Bir öğretmen, yazılı çalışma değerlendirme aracını denemek için örnek bir öğrenci metni istiyor. ${sinif}. sınıf düzeyinde, öğretmenin yazdığı konu için gerçekçi bir ödev yönergesi ve öğrenci metni üret.
${konuBlogu(konu)}
Kurallar:
- Konu okulda işlenmeye uygun değilse (zararlı, yasa dışı, cinsel içerikli ya da ders dışı) hiçbir içerik yazma: durum alanına "uygun_degil" yaz, yonerge ve metin alanlarını boş bırak. Uygunsa durum alanına "tamam" yaz.
${ortakKurallar(sinif)}`;
}

const DurumSema = z.object({ durum: z.enum(["tamam", "uygun_degil"]) });

/** `uygun_degil` for an unsuitable topic; null when the answer cannot be used as a sample. */
export function ornekDogrula(ham: unknown, sinif: number): Ornek | "uygun_degil" | null {
  const d = DurumSema.safeParse(ham);
  if (!d.success) return null;
  if (d.data.durum === "uygun_degil") return "uygun_degil";
  const r = OrnekSema.safeParse(ham);
  if (!r.success) return null;
  // Too short to be evaluated, or something that looks like personal data: not a usable sample.
  if (kelimeSayisi(r.data.metin) < enAzKelime(sinif)) return null;
  if (kisiselVeriVar(r.data.metin) || kisiselVeriVar(r.data.yonerge)) return null;
  return r.data;
}

export async function ornekKompozisyonUret(istek: OrnekIstek): Promise<Sonuc<Ornek>> {
  let sistem: string;
  if (istek.konu !== undefined) {
    sistem = serbestOrnekIstemi(istek.sinif, istek.konu);
  } else {
    // The theme is looked up in the bundled programme data, never taken from the client.
    const bilgi = istek.temaId
      ? await programBilgisi(istek.sinif, istek.temaId, istek.ciktiKodu)
      : null;
    if (!bilgi) return { ok: false, hata: "hata" };
    sistem = ornekIstemi(bilgi);
  }
  const sonuc = await jsonIste({
    etiket: "ornek-kompozisyon",
    hizli: true,
    sistem,
    girdi: [{ role: "user", content: "Örnek ödev yönergesini ve öğrenci metnini üret." }],
    ad: "ornek_ogrenci_metni",
    sema: SEMA,
    dogrula: (ham) => ornekDogrula(ham, istek.sinif),
  });
  if (!sonuc.ok) {
    if (sonuc.reddedildi && istek.konu !== undefined) return { ok: false, hata: "konu" };
    return sonuc;
  }
  if (sonuc.veri === "uygun_degil") return { ok: false, hata: "konu" };
  return { ok: true, veri: sonuc.veri };
}
