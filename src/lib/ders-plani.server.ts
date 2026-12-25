import { GatewayError, streamResponse } from "@lovable.dev/ai-gateway";
import { z } from "zod";

import { METIN_MODELI } from "./ai-model.server";
import {
  HedeflerSema,
  KavramlarSema,
  PlanSema,
  SlaytSema,
  SorularSema,
  type BlokId,
  type DersPlaniIstek,
  type DersPlaniSonuc,
  type HataKodu,
  type Yama,
} from "./plan-schema";
import { slaytSirasi } from "./plan-blocks";

type JsonSema = Record<string, unknown>;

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
    yazi("Gözlenebilir bir fiille başlayan tek bir öğrenme hedefi."),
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

export function sistemIstemi(g: Pick<DersPlaniIstek, "sinif" | "konu" | "ders" | "sure">): string {
  const ders = g.ders ? ` Ders: ${g.ders}.` : "";
  return `Deneyimli bir öğretmene ders hazırlığında yardım eden bir asistansın. ${g.sinif}. sınıf düzeyinde, "${g.konu}" konusunda ${g.sure} dakikalık bir ders için plan taslağı hazırla.${ders}
Kurallar:
- Türkçe yaz. Dili ve derinliği ${g.sinif}. sınıf öğrencisinin yaşına göre ayarla.
- Türkiye'deki öğretim programının bu sınıf düzeyindeki kapsamının dışına çıkma. Kazanım kodu ya da resmî belge numarası uydurma.
- Hedefler gözlenebilir bir fiille başlasın (açıklar, karşılaştırır, hesaplar gibi).
- Tam 5 slayt yaz: merak uyandıran giriş, kavram, örnek, uygulama, özet ve çıkış. Her slayt için sınıfta gerçekten gösterilebilecek tek bir somut görsel öner.
- Tartışma soruları tek doğru cevabı olmayan, öğrenciyi düşündüren sorular olsun.
- Bu konuda öğrencilerin sık düştüğü bir kavram yanılgısını ve nasıl ele alınacağını yaz.
- Emin olmadığın bir bilgi varsa kontrol notunda belirt. Bu bir taslaktır; öğretmen düzenleyip onaylayacak.
- Kişisel veri, marka adı ve telifli içerik kullanma.`;
}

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
  const { sadece, plan } = istek;
  if (!sadece || !plan) {
    return {
      ad: "ders_plani",
      sema: TAM_SEMA,
      kullanici: "Ders planı taslağını verilen şemaya uygun olarak hazırla.",
      dogrula: (ham) => {
        const r = PlanSema.safeParse(ham);
        return r.success ? { ok: true, tur: "plan", plan: r.data } : null;
      },
    };
  }

  const sira = slaytSirasi(sadece);
  const anahtar = sira !== null ? "slayt" : (sadece as keyof typeof BOLUM_ADLARI);
  const bolum =
    sira !== null ? `${sira + 1}. slayt (başlık, 2 ile 4 madde, tek görsel önerisi)` : BOLUM_ADLARI[anahtar as keyof typeof BOLUM_ADLARI];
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
      const yama: Yama = { [anahtar]: r.data[anahtar] };
      return { ok: true, tur: "yama", yama };
    },
  };
}

async function modelCagir(sistem: string, hedef: Hedef): Promise<unknown> {
  const akis = await streamResponse({
    model: METIN_MODELI,
    instructions: sistem,
    input: [{ role: "user", content: hedef.kullanici }],
    reasoning: { effort: "low" },
    text: { format: { type: "json_schema", name: hedef.ad, schema: hedef.sema, strict: true } },
  });

  let metin = "";
  let tamamlandi = false;
  for await (const olay of akis) {
    if (olay.type === "response.output_text.delta") metin += olay.delta;
    else if (olay.type === "response.completed") tamamlandi = true;
  }
  if (!tamamlandi) return null;
  try {
    return JSON.parse(metin) as unknown;
  } catch {
    return null;
  }
}

function hataKodu(e: GatewayError): HataKodu {
  if (e.code === "rate_limited") return "limit";
  if (e.code === "timeout") return "timeout";
  if (e.code === "network_error") return "network";
  return "hata";
}

export async function dersPlaniUret(istek: DersPlaniIstek): Promise<DersPlaniSonuc> {
  const sistem = sistemIstemi(istek);
  const hedef = hedefSec(istek);

  // One automatic retry when the model's JSON does not pass validation.
  for (let deneme = 0; deneme < 2; deneme++) {
    try {
      const sonuc = hedef.dogrula(await modelCagir(sistem, hedef));
      if (sonuc) return sonuc;
    } catch (e) {
      // Log only the error kind: never the teacher's text or the model's output.
      if (e instanceof GatewayError) {
        console.error("ders-plani gateway error:", e.name, e.code, e.httpStatus ?? "");
        return { ok: false, hata: hataKodu(e) };
      }
      console.error("ders-plani error:", e instanceof Error ? e.name : "unknown");
      return { ok: false, hata: "hata" };
    }
  }
  return { ok: false, hata: "invalid" };
}
