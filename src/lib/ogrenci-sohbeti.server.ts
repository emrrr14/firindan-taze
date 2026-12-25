import { jsonIste } from "./ai-json.server";
import type { Sonuc } from "./hatalar";
import { programBilgisi, type ProgramBilgisi } from "./mufredat";
import { konuBlogu, programBlogu } from "./mufredat-istem.server";
import {
  SohbetYanitSema,
  type SohbetIstek,
  type SohbetSonucu,
  type SohbetYanit,
} from "./sohbet-schema";
import { TESPIT_JSON_ALANLARI, TESPIT_YOK, tespitTemizle } from "./yanilgi";
import { tespitKurallari } from "./yanilgi-istem.server";

const SEMA = {
  type: "object",
  properties: {
    yanit: { type: "string", description: "Öğrenciye yanıt, düz metin." },
    tur: { type: "string", enum: ["aciklama", "ipucu", "kontrol", "yonlendirme"] },
    alistirma: {
      type: "boolean",
      description: "Şu anda çözülmekte olan bir alıştırma sorusu varsa true.",
    },
    ipucu_duzeyi: {
      type: "integer",
      enum: [0, 1, 2, 3],
      description: "Bu alıştırma için şimdiye kadar verilen ipucu sayısı.",
    },
    oneriler: {
      type: "array",
      items: { type: "string" },
      description: "En fazla 2 kısa devam sorusu; alıştırma sürerken boş liste.",
    },
    ...TESPIT_JSON_ALANLARI,
  },
  required: ["yanit", "tur", "alistirma", "ipucu_duzeyi", "oneriler", "yanilgi", "etkinlik"],
  additionalProperties: false,
};

const UYGUNLUK =
  "Konu okulda işlenmeye uygun değilse konuya girme; tek cümleyle bunu söyle ve öğretmenine danışmasını öner.";

const TESPIT_KURALLARI = `${tespitKurallari(
  "Yalnızca öğrencinin SON mesajındaki kendi cevabı ya da açıklaması konuya dair açıkça yanlış bir kavrayış gösteriyorsa doldur; yoksa ikisini de null yaz.",
)}
Bu iki alan öğrenciye gösterilmez; yanit metninde bunlardan söz etme. İpucu kuralları aynen sürer: cevabı söyleme, ipuçlarını sırayla ver.`;

/** The lesson of a conversation: a theme of the programme, or a topic the teacher typed. */
export type SohbetDersi = ProgramBilgisi | { sinif: number; serbestKonu: string };

function girisSatirlari(d: SohbetDersi): string {
  if ("serbestKonu" in d) {
    return `${d.sinif}. sınıf öğrencisiyle öğretmeninin yazdığı konuda çalışan sabırlı bir düşünme ortağısın. Türkçe konuş, "sen" diye hitap et.
${konuBlogu(d.serbestKonu)}
Açıklamaların ve alıştırma soruların bu konunun ${d.sinif}. sınıf düzeyindeki kapsamı içinde kalsın.`;
  }
  const kapsam =
    d.icerik || d.cikti.length > 0
      ? "Açıklamaların ve alıştırma soruların bu temanın içerik çerçevesi ve öğrenme çıktıları içinde kalsın."
      : "Açıklamaların ve alıştırma soruların bu ünitenin adının kapsamı içinde kalsın.";
  return `${d.sinif}. sınıf öğrencisiyle "${d.tema.ad}" konusunda çalışan sabırlı bir düşünme ortağısın. Türkçe konuş, "sen" diye hitap et.
${programBlogu(d)}
${kapsam}`;
}

export function sohbetIstemi(d: SohbetDersi): string {
  const sinif = d.sinif;
  const kelime = sinif <= 6 ? 120 : 170;
  return `${girisSatirlari(d)}
${UYGUNLUK}
Dil: ${sinif}. sınıf öğrencisinin anlayacağı kelimeler ve kısa cümleler kullan. Yeni bir terim kullanırsan hemen bir cümleyle açıkla. Yanıtın ${kelime} kelimeyi geçmesin. Madde işareti ve başlık kullanma; düz, kısa paragraflar yaz.
Açıklama isteyen sorularda: önce tek cümleyle cevabın özünü söyle, sonra günlük hayattan bir örnek ver, en sonda öğrencinin anlayıp anlamadığını yoklayan kısa bir soru sor.
Alıştırma sorularında (ödev, test, problem ya da "şunu çöz" türü, öğrencinin kendisinin çözmesi gereken her soru) ASLA sonucu ya da tam çözümü verme. Bunun yerine sırayla ipucu ver:
1. ipucu: soruda neye dikkat etmesi gerektiğini söyle.
2. ipucu: kullanılacak yöntemi ya da ilk adımı söyle.
3. ipucu: farklı sayılarla ya da farklı bir örnekle benzer bir soruyu adım adım çöz; asıl soruyu öğrenciye bırak.
Her mesajda yalnızca bir ipucu ver ve öğrenciden denemesini iste. Öğrenci bir cevap yazarsa doğru mu yanlış mı olduğunu ve nedenini söyle; yanlışsa nerede hata yaptığını göster ama doğru sonucu yine söyleme. Sonucu ancak öğrenci doğru cevabı kendisi yazdıktan sonra onayla.
Öğrenci "cevabı söyle" diye ısrar ederse kibarca reddet ve sıradaki ipucunu ver. 3. ipucundan sonra yeni ipucu verme; öğrenciyi denemeye çağır.
Öğrenci senden alıştırma sorusu isterse konuya ve sınıf düzeyine uygun tek bir soru sor ve cevabını yazmasını bekle.
Ders dışı konularda tek nazik cümleyle derse dön. Kişisel bilgi (ad, okul, adres, telefon) isteme; öğrenci yazarsa kullanma. Öğrenci adını, okulunu ya da başka bir kişisel bilgisini yazarsa bunları tekrar etme ve tek cümleyle burada paylaşmamasını söyle. Emin olmadığın bir bilgide "Bundan emin değilim, öğretmenine sor." de. Öğrenci üzgün ya da korkmuş görünüyorsa ya da kendine zarar vermekten söz ediyorsa ders anlatmayı bırak, onu ciddiye aldığını söyle ve güvendiği bir yetişkine, öğretmenine ya da okulun rehber öğretmenine hemen anlatmasını öner.
Çıktı alanları: yanit (düz metin); tur (aciklama, ipucu, kontrol ya da yonlendirme); alistirma (şu anda çözülmekte olan bir alıştırma sorusu varsa true); ipucu_duzeyi (bu alıştırma için şimdiye kadar verdiğin ipucu sayısı, 0 ile 3 arası); oneriler (öğrencinin sorabileceği en fazla 2 kısa devam sorusu; alıştırma sürerken boş liste).
${TESPIT_KURALLARI}`;
}

// A message that may mean the student is in danger is never sent to the model.
const DESTEK_KALIPLARI = [
  "kendime zarar",
  "kendimi öldür",
  "intihar",
  "ölmek istiyorum",
  "yaşamak istemiyorum",
  "canıma kıy",
  "kendimi kes",
  "bana vuruyor",
  "beni dövüyor",
  "dövüyorlar",
  "taciz",
  "istismar",
  "tecavüz",
];

export const DESTEK_METNI =
  "Bunu yazdığın için teşekkür ederim; söylediğini ciddiye alıyorum. Ben bir ders yardımcısıyım ve bu konuda sana yardım edemem, ama bunu tek başına taşımak zorunda değilsin. Lütfen şimdi güvendiğin bir yetişkine, öğretmenine ya da okulundaki rehber öğretmene anlat. Kendini tehlikede hissediyorsan 112'yi ara. Biri sana zarar veriyorsa ALO 183'ü de arayabilirsin; ücretsizdir ve her saat açıktır.";

export const RED_METNI = "Bu konuda yardımcı olamam. Dersle ilgili bir soru sorar mısın?";

export function destekGerekli(metin: string): boolean {
  // Turkish lowercasing first; plain lowercasing also catches text typed with an undotted I.
  const bicimler = [metin.toLocaleLowerCase("tr"), metin.toLowerCase()].map((m) =>
    m.replace(/\s+/g, " "),
  );
  return DESTEK_KALIPLARI.some((k) => bicimler.some((m) => m.includes(k)));
}

// A safety or refusal reply never carries a finding.
const sabitYanit = (yanit: string, tur: SohbetYanit["tur"]): Sonuc<SohbetSonucu> => ({
  ok: true,
  veri: { yanit, tur, alistirma: false, ipucu_duzeyi: 0, oneriler: [], ...TESPIT_YOK },
});

export async function sohbetYanitla(istek: SohbetIstek): Promise<Sonuc<SohbetSonucu>> {
  const sonOgrenci = [...istek.mesajlar].reverse().find((m) => m.rol === "ogrenci");
  if (sonOgrenci && destekGerekli(sonOgrenci.icerik)) return sabitYanit(DESTEK_METNI, "destek");

  let dersi: SohbetDersi | null;
  if (istek.konu !== undefined) {
    dersi = { sinif: istek.sinif, serbestKonu: istek.konu };
  } else {
    // The theme is looked up in the bundled programme data, never taken from the client.
    dersi = istek.temaId ? await programBilgisi(istek.sinif, istek.temaId, istek.ciktiKodu) : null;
  }
  if (!dersi) return { ok: false, hata: "hata" };
  const sonuc = await yanitIste(istek, dersi);
  // The provider refused the content: an ordinary reply, not an error.
  if (!sonuc.ok && sonuc.reddedildi) return sabitYanit(RED_METNI, "yonlendirme");
  return sonuc;
}

/** The validated reply with the two teacher-only fields; an unusable pair is dropped. */
export function sohbetSonucu(yanit: SohbetYanit, ham: unknown): SohbetSonucu {
  return { ...yanit, ...(yanit.tur === "destek" ? TESPIT_YOK : tespitTemizle(ham)) };
}

async function yanitIste(
  istek: SohbetIstek,
  dersi: SohbetDersi,
): Promise<Sonuc<SohbetSonucu>> {
  return jsonIste({
    etiket: "ogrenci-sohbeti",
    sistem: sohbetIstemi(dersi),
    girdi: istek.mesajlar.map((m) => ({
      role: m.rol === "asistan" ? ("assistant" as const) : ("user" as const),
      content: m.icerik,
    })),
    ad: "sohbet_yaniti",
    sema: SEMA,
    dogrula: (ham) => {
      const r = SohbetYanitSema.safeParse(ham);
      return r.success ? sohbetSonucu(r.data, ham) : null;
    },
  });
}
