import type { JsonSema } from "./ai-json.server";
import { jsonIste } from "./ai-json.server";
import { z } from "zod";

import { baslikBicimi, planBicimi } from "./plan-bicim";
import {
  HedeflerSema,
  KavramlarSema,
  PlanSema,
  SlaytSema,
  SorularSema,
  type BlokId,
  type DersPlaniIstek,
  type DersPlaniSonuc,
  type Yama,
} from "./plan-schema";
import { slaytSirasi } from "./plan-blocks";
import { EN_AZ_SLAYT_SURESI, sureleriHedefeGetir } from "./sure";
import { programBilgisi, type ProgramBilgisi } from "./mufredat";
import { konuBlogu, programBlogu } from "./mufredat-istem.server";

const yazi = (description: string): JsonSema => ({ type: "string", description });
const nesne = (properties: Record<string, JsonSema>): JsonSema => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
const dizi = (items: JsonSema, description: string): JsonSema => ({
  type: "array",
  items,
  description,
});

const SEMALAR = {
  hedefler: dizi(
    yazi("Gözlenebilir bir fiille biten, tek cümlelik bir öğrenme hedefi."),
    "Tam 3 öğrenme hedefi.",
  ),
  kavramlar: dizi(
    nesne({
      terim: yazi("Kavramın adı."),
      tanim: yazi("Sınıf düzeyine uygun, tek cümlelik tanım."),
    }),
    "4 ile 6 arasında anahtar kavram.",
  ),
  slayt: nesne({
    baslik: yazi(
      "Kısa slayt başlığı, yalnızca ilk harfi büyük. Sıra numarası, slayt türü ya da süre yazma.",
    ),
    maddeler: dizi(yazi("Kısa bir madde."), "2 ile 4 arasında madde."),
    gorsel: yazi("Sınıfta gösterilebilecek tek bir somut görsel ya da diyagram fikri."),
    ogretmenNotu: yazi(
      "Yalnızca öğretmen için tek-iki cümlelik not: öğretmenin bu slaytta yapacakları. Süre yazma. Örnek: Tabloyu birlikte okuyun; A ile B durumlarını karşılaştırmalarını isteyin.",
    ),
    sureDk: {
      type: "integer",
      description: `Bu slayta ayrılan süre, tam dakika (en az ${EN_AZ_SLAYT_SURESI}). Beş slaytın toplamı dersin süresine eşit olur.`,
    },
  }),
  sorular: dizi(
    nesne({
      soru: yazi("Tek doğru cevabı olmayan tartışma sorusu."),
      dusundurur: yazi("Sorunun öğrenciye neyi düşündürdüğünü anlatan tek satır."),
    }),
    "2 ya da 3 tartışma sorusu.",
  ),
  yanilgi: nesne({
    yanilgi: yazi("Öğrencilerin bu konuda sık düştüğü bir kavram yanılgısı."),
    cozum: yazi("Öğretmenin bu yanılgıyı nasıl ele alacağı."),
  }),
} as const;

const TAM_SEMA = nesne({
  hedefler: SEMALAR.hedefler,
  kavramlar: SEMALAR.kavramlar,
  slaytlar: dizi(
    SEMALAR.slayt,
    "Tam 5 slayt, sırayla: merak uyandıran giriş, kavram, örnek, uygulama, özet ve çıkış.",
  ),
  sorular: SEMALAR.sorular,
  yanilgi: SEMALAR.yanilgi,
  kontrolNotu: yazi("Öğretmenin neyi iki kez kontrol etmesi gerektiğini söyleyen tek satır."),
});

/** How the plan uses the official programme: one chosen outcome, or the theme's opening lesson. */
function programKurallari(b: ProgramBilgisi, sure: number): string {
  const kurallar: string[] = [];
  if (b.odak) {
    kurallar.push(
      `- Dersi yalnızca "Bu dersin odağı" satırındaki öğrenme çıktısı için planla; temanın diğer öğrenme çıktılarına girme.`,
    );
  } else if (b.cikti.length > 0) {
    kurallar.push(
      `- Bunu temanın açılış dersi olarak planla: ilk öğrenme çıktısından başla ve yalnızca ${sure} dakikaya sığanı işle.`,
    );
  } else {
    kurallar.push(
      `- Bunu ünitenin açılış dersi olarak planla ve yalnızca ${sure} dakikaya sığanı işle.`,
    );
  }
  if (b.cikti.length > 0) {
    kurallar.push("- Hedefler, listelenen öğrenme çıktılarından türesin.");
  }
  kurallar.push("- Çıktıda öğrenme çıktısı kodu yazma.");
  return kurallar.join("\n");
}

function ortakKurallar(sinif: number, sure: number): string {
  return `- Türkçe yaz; başka dilden ya da başka alfabeden sözcük kullanma. Dili ve derinliği ${sinif}. sınıf öğrencisinin yaşına göre ayarla. Bütün cümleler noktalama işaretiyle bitsin.
- Türkiye'deki öğretim programının bu sınıf düzeyindeki kapsamının dışına çıkma. Kazanım kodu ya da resmî belge numarası uydurma.
- Hedefler gözlenebilir bir fiille bitsin (… açıklar, … karşılaştırır, … hesaplar). Hedefin başına fiil ya da iki nokta koyma.
- Tam 5 slayt yaz: merak uyandıran giriş, kavram, örnek, uygulama, özet ve çıkış. Her slayt için sınıfta gerçekten gösterilebilecek tek bir somut görsel öner.
- Giriş slaytının soruları bu dersin kavramlarına götürsün; dersin kapsamında olmayan bir kavramı sorma. Örnek slaytında sayılarla ya da somut bir durumla gerçek bir örnek ver. Uygulama slaytında öğrencinin üzerinde çalışacağı veriyi ya da durumu maddelerin içine yaz; elde olmayan bir listeye, tabloya ya da çalışma kâğıdına gönderme yapma. Beşinci slaytın son maddesi, öğrencinin tek cümleyle yanıtlayacağı ve soru işaretiyle biten bir çıkış sorusu olsun.
- Slayt maddeleri sınıfa yansıtılır ve öğrenci okur: öğrenciye doğrudan seslenen kısa bilgi ya da sorular yaz (doğru örnek: "Top her sıçrayışta neden daha az yükseliyor?"). Maddelerde süre, "öğrenciler", "öğrencilerden" ya da öğretmene yönerge geçmesin (yanlış örnek: "Öğrenciler tahminlerini bir cümleyle yazsın."). Her slaytta tek bir ana düşünce olsun; uzun paragraf yazma.
- Öğretmenin yapacaklarını yalnızca ogretmenNotu alanına yaz. Her slaytın süresini sureDk alanına tam dakika olarak yaz: beş slaytın sureDk toplamı ${sure} dakika olsun ve hiçbir slayt ${EN_AZ_SLAYT_SURESI} dakikadan kısa olmasın.
- Tartışma soruları tek doğru cevabı olmayan, öğrenciyi düşündüren sorular olsun.
- Bu konuda öğrencilerin sık düştüğü bir kavram yanılgısını ve nasıl ele alınacağını yaz.
- Emin olmadığın bir bilgi varsa kontrol notunda belirt. Bu bir taslaktır; öğretmen düzenleyip onaylayacak.
- Kişisel veri, marka adı ve telifli içerik kullanma.`;
}

export function sistemIstemi(b: ProgramBilgisi, sure: number): string {
  return `Deneyimli bir öğretmene ders hazırlığında yardım eden bir asistansın. ${b.sinif}. sınıf düzeyinde, "${b.tema.ad}" konusunda ${sure} dakikalık bir ders için plan taslağı hazırla. Ders: ${b.liste.ders}.
${programBlogu(b)}
Kurallar:
${programKurallari(b, sure)}
${ortakKurallar(b.sinif, sure)}`;
}

/** The prompt for a topic the teacher typed: no official programme lines, the topic is data. */
export function serbestSistemIstemi(sinif: number, konu: string, sure: number): string {
  return `Deneyimli bir öğretmene ders hazırlığında yardım eden bir asistansın. ${sinif}. sınıf düzeyinde, öğretmenin yazdığı konuda ${sure} dakikalık bir ders için plan taslağı hazırla.
${konuBlogu(konu)}
Kurallar:
- Konu okulda işlenmeye uygun değilse (zararlı, yasa dışı, cinsel içerikli ya da ders dışı) hiçbir içerik yazma: durum alanına "uygun_degil" yaz ve diğer alanı null bırak. Uygunsa durum alanına "tamam" yaz.
- Bunu konunun açılış dersi olarak planla ve yalnızca ${sure} dakikaya sığanı işle.
- MEB öğrenme çıktısı ya da kazanım kodu uydurma; kontrol notunda öğretmenin konuyu kendi programıyla karşılaştırması gerektiğini söyle.
${ortakKurallar(sinif, sure)}`;
}

const DURUM_SEMASI: JsonSema = {
  type: "string",
  enum: ["tamam", "uygun_degil"],
  description: "Konu okulda işlenmeye uygun değilse uygun_degil, uygunsa tamam.",
};
const bosOlabilir = (sema: JsonSema): JsonSema => ({ anyOf: [sema, { type: "null" }] });
const DurumSema = z.object({ durum: z.enum(["tamam", "uygun_degil"]) });

const BOLUM_ADLARI: Record<Exclude<BlokId, `slayt${number}`>, string> = {
  hedefler: "Hedefler (tam 3 hedef)",
  kavramlar: "Anahtar kavramlar (4 ile 6 arası)",
  sorular: "Tartışma soruları (2 ya da 3)",
  yanilgi: "Sık yapılan yanlış",
};

type Hedef = {
  ad: string;
  sema: JsonSema;
  kullanici: string;
  dogrula: (ham: unknown) => DersPlaniSonuc | null;
};

function hedefSec(istek: DersPlaniIstek): Hedef {
  const hedef = mebHedefi(istek);
  if (istek.konu === undefined) return hedef;
  // A typed topic: the model first says whether the topic can be taught at school.
  const tam = hedef.ad === "ders_plani";
  const ic = hedef.sema["properties"] as Record<string, JsonSema>;
  return {
    ...hedef,
    ad: `serbest_${hedef.ad}`,
    sema: tam
      ? nesne({ durum: DURUM_SEMASI, plan: bosOlabilir(hedef.sema) })
      : nesne({
          durum: DURUM_SEMASI,
          ...Object.fromEntries(Object.entries(ic).map(([k, v]) => [k, bosOlabilir(v)])),
        }),
    dogrula: (ham) => {
      const d = DurumSema.safeParse(ham);
      if (!d.success) return null;
      if (d.data.durum === "uygun_degil") return { ok: false, hata: "konu" };
      return hedef.dogrula(tam ? (ham as { plan?: unknown }).plan : ham);
    },
  };
}

function mebHedefi(istek: DersPlaniIstek): Hedef {
  const { sadece, plan } = istek;
  if (!sadece || !plan) {
    return {
      ad: "ders_plani",
      sema: TAM_SEMA,
      kullanici: "Ders planı taslağını verilen şemaya uygun olarak hazırla.",
      dogrula: (ham) => {
        const r = PlanSema.safeParse(ham);
        // The minutes are made to add up here, whatever the model counted.
        return r.success
          ? { ok: true, tur: "plan", plan: planBicimi(sureleriHedefeGetir(r.data, istek.sure)) }
          : null;
      },
    };
  }

  const sira = slaytSirasi(sadece);
  const anahtar = sira !== null ? "slayt" : (sadece as keyof typeof BOLUM_ADLARI);
  // A rewritten slide keeps the minutes it had, so the lesson's total does not move.
  const eskiSure = sira !== null ? plan.slaytlar[sira]?.sureDk : undefined;
  const bolum =
    sira !== null
      ? `${sira + 1}. slayt (başlık, 2 ile 4 madde, tek görsel önerisi, öğretmen notu${
          eskiSure ? `; sureDk ${eskiSure} olarak kalsın` : ""
        })`
      : BOLUM_ADLARI[anahtar as keyof typeof BOLUM_ADLARI];
  const parcaSemasi = z.object({
    hedefler: HedeflerSema.optional(),
    kavramlar: KavramlarSema.optional(),
    slayt: SlaytSema.optional(),
    sorular: SorularSema.optional(),
    yanilgi: PlanSema.shape.yanilgi.optional(),
  });

  return {
    ad: "ders_plani_bolumu",
    sema: nesne({ [anahtar]: SEMALAR[anahtar] }),
    kullanici: `Mevcut plan taslağı (JSON):\n${JSON.stringify(plan)}\n\nYalnızca şu bölümü yeniden yaz: ${bolum}. Öncekinden farklı bir öneri olsun ve planın geri kalanıyla tutarlı kalsın.`,
    dogrula: (ham) => {
      const r = parcaSemasi.safeParse(ham);
      if (!r.success || r.data[anahtar] === undefined) return null;
      const yama: Yama = planBicimi<Yama>({ [anahtar]: r.data[anahtar] });
      if (yama.slayt) {
        yama.slayt = {
          ...yama.slayt,
          baslik: baslikBicimi(yama.slayt.baslik),
          ...(eskiSure ? { sureDk: eskiSure } : {}),
        };
      }
      return { ok: true, tur: "yama", yama };
    },
  };
}

export async function dersPlaniUret(istek: DersPlaniIstek): Promise<DersPlaniSonuc> {
  let sistem: string;
  if (istek.konu !== undefined) {
    sistem = serbestSistemIstemi(istek.sinif, istek.konu, istek.sure);
  } else {
    // The theme and outcome are looked up in the bundled programme data, never taken from the client.
    const bilgi = istek.temaId
      ? await programBilgisi(istek.sinif, istek.temaId, istek.ciktiKodu)
      : null;
    if (!bilgi) return { ok: false, hata: "hata" };
    sistem = sistemIstemi(bilgi, istek.sure);
  }
  const hedef = hedefSec(istek);
  const sonuc = await jsonIste({
    etiket: "ders-plani",
    hizli: true,
    sistem,
    girdi: [{ role: "user", content: hedef.kullanici }],
    ad: hedef.ad,
    sema: hedef.sema,
    dogrula: hedef.dogrula,
  });
  if (sonuc.ok) return sonuc.veri;
  // The provider refused a typed topic: the same message as an unsuitable topic.
  if (sonuc.reddedildi && istek.konu !== undefined) return { ok: false, hata: "konu" };
  return { ok: false, hata: sonuc.hata };
}
