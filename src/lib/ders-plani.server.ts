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
  type Plan,
  type Yama,
} from "./plan-schema";
import { CIZIM_JSON_SEMASI } from "./cizim-schema";
import { slaytSirasi, yamaUygula } from "./plan-blocks";
import { planDenetle, planOnar, slaytOnar, yenilenecekBolum, type Uyari } from "./plan-denetim";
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
    gorsel: yazi(
      "Sınıfta gösterilecek tek görsel, tek cümle: maddelerdeki hangi ilişkiyi, süreci ya da farkı nasıl gösterdiği. Örnek: Bitki ve hayvan hücresinin ortak ve farklı yapılarını karşılaştıran tablo.",
    ),
    ogretmenNotu: yazi(
      "Yalnızca öğretmen için tek-iki cümlelik not: öğretmenin bu slaytta yapacakları. Süre yazma. Örnek: Tabloyu birlikte okuyun; A ile B durumlarını karşılaştırmalarını isteyin.",
    ),
    sureDk: {
      type: "integer",
      description: `Bu slayta ayrılan süre, tam dakika (en az ${EN_AZ_SLAYT_SURESI}). Beş slaytın toplamı dersin süresine eşit olur.`,
    },
    cizim: CIZIM_JSON_SEMASI,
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
- Üç hedefin de her biri slaytlarda gerçekten işlensin: 2., 3. ya da 4. slaytta onu açıklayan ya da uygulatan en az bir madde olsun; yer kalmayan hedefi yazma, yerine işlediğini yaz. Tema bir derse sığmayacak kadar genişse bir bölümünü seç; hedefleri, kavramları ve slaytları yalnızca o bölüme göre yaz.
- Tam 5 slayt yaz: merak uyandıran giriş, kavram, örnek, uygulama, özet ve çıkış. Her slayt için tek bir somut görsel öner: maddelerdeki bilgiyi gösteren, şekillerle çizilebilen bir şey olsun. Görsel, maddelerdeki ilişkiyi, süreci ya da farkı göstersin; konuda adı geçen bir nesnenin resmi yetmez. Öneriyi tek cümleyle ve eksiksiz yaz: ne çizilecek ve neyi gösterecek (doğru örnekler: "Aynı büyüklükte iki pizza; biri 3, diğeri 4 eş parçaya bölünmüş.", "Buzun ısı aldıkça önce suya, sonra buhara dönüştüğünü gösteren üç adımlı akış."; yanlış örnek: "Dikkat çekici bir pizza görseli."). Nesne adedini yalnızca konu saymaksa ya da adet maddelerde geçiyorsa yaz. Hareket, hız, yükseklik ve sıcaklık gibi yan yana duran nesnelerle görünmeyen farklar için karşılaştırma tablosu, akış ya da kuvvet okları öner (yanlış örnek: "Hareket eden 3 top ve yüksekte duran 3 top."). Fotoğraf, logo, harita, portre ya da internetten bulunacak bir görsel isteme; önerdiğin görselin sayıları maddelerdekilerle aynı olsun.
- Giriş slaytının başlığı tam ve merak uyandıran tek bir soru olsun ve soru işaretiyle bitsin (doğru örnek: "Aynı kitabı okuyan iki kişi neden farklı sürede bitirir?", yanlış örnek: "Neden farklıdır."); açıklamayı öğretmen notuna yaz. Giriş slaytının soruları bu dersin kavramlarına götürsün; dersin kapsamında olmayan bir kavramı sorma. Kavram ve örnek slaytlarında konuyu öğret: en az iki madde bilgi cümlesi olsun, en çok bir madde soru olsun. Kavram slaytında kavramın ne olduğunu ve neye bağlı olduğunu söyle (doğru örnek: "Işık kaynağı cisme yaklaşırsa gölge büyür.", yanlış örnek: "Işık kaynağı yaklaşırsa gölge nasıl değişir?"). Örnek slaytında sayılarla ya da somut bir durumla gerçek bir örnek ver ve sonucunu açıkla. Uygulama slaytının soruları bu iki slayttaki bilgiyle yanıtlanabilsin. Uygulama slaytında öğrencinin üzerinde çalışacağı veriyi ya da durumu maddelerin içine yaz; elde olmayan bir listeye, tabloya ya da çalışma kâğıdına gönderme yapma. Çalışma bir dize, cümle ya da metin üzerineyse metnin kendisini tırnak içinde yaz, yalnızca özelliğini anlatma (yanlış örnek: "1. dize: uyak belirgin."); bu metni kendin kısa ve özgün yaz, bir şaire ya da esere mal etme. Uygulamada yalnızca önceki slaytlarda anlatılan kavram ve türleri sor. Uygulamada iki veri grubu varsa her grubu kendi sorusuyla ayrı bir maddeye yaz ("1. grup: …"). Beşinci slaytta iki kısa ana fikir ver; son maddesi, öğrencinin tek cümleyle yanıtlayacağı ve soru işaretiyle biten tek cümlelik bir çıkış sorusu olsun, önüne başka cümle ekleme: yalnızca sonucu değil nedenini de açıklatsın, tek başına anlaşılsın, sorulan kavramı adıyla yaz ve cevabını slaytta verme (doğru örnek: "Aynı ağacın gölgesi öğle saatinde neden sabahkinden kısadır?", yanlış örnek: "Gölgeyi neden ders boyunca böyle açıklarız?").
- Metinde bir adet söylersen (üç gün, beş öğrenci) verdiğin sayıların adedi onunla aynı olsun. Ortalama ile ortancayı birlikte işliyorsan örnekte ikisi farklı çıksın. Öğrenciden sıralamasını istediğin sayıları karışık sırada ver.
- Slayt maddeleri sınıfa yansıtılır ve öğrenci okur: öğrenciye doğrudan seslenen kısa bilgi ya da sorular yaz (doğru örnek: "Top her sıçrayışta neden daha az yükseliyor?"). Maddelerde süre, "öğrenciler", "öğrencilerden" ya da öğretmene yönerge geçmesin (yanlış örnek: "Öğrenciler tahminlerini bir cümleyle yazsın."). Her slaytta tek bir ana düşünce olsun; uzun paragraf yazma.
- Öğretmenin yapacaklarını yalnızca ogretmenNotu alanına yaz. Her slaytın süresini sureDk alanına tam dakika olarak yaz: beş slaytın sureDk toplamı ${sure} dakika olsun ve hiçbir slayt ${EN_AZ_SLAYT_SURESI} dakikadan kısa olmasın.
- Çizim (cizim alanı) görsel önerisinin veri hâlidir: önerideki nesneler, sayılar, özellikler ve ilişkiler çizimde de aynı olsun. Beş slaytta da kullanılabilir. Öneri aşağıdaki türlerden birine uyuyorsa çizimi doldur; hiçbirine uymuyorsa null yaz, zorlama ve başka bir şey çizme.
- Çizim türünü içeriğe göre seç: veri grubu, ortalama ya da ortanca için sayi_dagilimi; sayıları sıralamak için sayi_dogrusu; miktarları karşılaştırmak için sutun; eş parçalara bölünmüş bütünler için kesir (pizza, daire, şerit ya da dilim); 0 ile 1 arasındaki kesirler için kesir_dogrusu; dönüşüm, süreç, döngü ya da neden-sonuç için akis; iki kavramın benzerlik ve farkları için karsilastirma; tarih ya da olay sırası için zaman; sayılan ya da uzunlukları farklı nesneler için nesneler; bir nesnenin ötekine göre yeri (yer edatları) için konum; cümlenin ögeleri için cumle; Güneş, Dünya ve Ay, tutulmalar, Ay'ın evreleri için gok; bitki ve hayvan hücresi için hucre; gölge için golge; art arda alçalan sıçrayışlar ya da düşen topun enerji dönüşümü için top_hareketi; pil, anahtar ve ampul için devre; kuvvet okları için kuvvet; listedeki moleküller için molekul; bir kavramın dalları için kavram_haritasi; karşılıklı konuşma için diyalog; satır ve sütunlu bilgi için tablo; sözcük ya da kavram kartları için kartlar; ölçülü şekil ve açılar için geometri.
- Çizimdeki sayılar ve birim, aynı slaytın maddelerindekilerle birebir aynı olsun. Çizime hesap sonucu yazma; toplamı, ortalamayı, ortancayı ve net kuvveti uygulama hesaplar. Giriş ve uygulama slaytının çiziminde ya da maddelerinde öğrencinin bulacağı sonucu verme (iş soruluyorsa kuvveti ve yolu yaz, joule değerini yazma); sorunun cevabını ya da hangi işlemin yapılacağını da yazma (yanlış örnek: problem kartında "125 + 78", "Nasıl okunur?" sorusunun yanında sayının okunuşu).
- Bölünen şey bütündür, elde edilen parçadır: "bütün 4 eş parçaya bölünür", "parçalardan biri 1/4'tür" de; "parça dörde bölünür" deme. Giriş slaytının maddeleri başlıktaki soruyu yinelemesin.
- Bir kavramı nasıl hesaplandığını ya da nasıl anlaşıldığını söyleyerek açık tanımla (doğru örnek: "Aritmetik ortalama, sayıların toplamının sayı adedine bölünmesiyle bulunur."). Alıştırmanın gerektirdiği her kural önceki slaytlarda anlatılmış olsun; örneğin veri sayısı çift olacaksa ortadaki iki değerin ortalamasının alındığını önce söyle.
- Örneklerdeki durum ve birim dersin konusundan gelsin ve ders boyunca değişmesin (konu okuma süresiyse sayfa sayısına geçme). Maddelere yazdığın her işlemin sonucunu doğru yaz. Rakam ile sayıyı karıştırma: basamağı değişen rakamdır.
- Enerjinin yok olduğunu ya da bittiğini söyleme; hangi türe dönüştüğünü ve çevreye yayıldığını anlat.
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

/** The same schema without the drawing field, in case the provider refuses the larger one. */
export function cizimsiz(sema: JsonSema): JsonSema {
  const gez = (d: unknown): unknown => {
    if (Array.isArray(d)) return d.map(gez);
    if (typeof d !== "object" || d === null) return d;
    const o = Object.fromEntries(Object.entries(d).map(([k, v]) => [k, gez(v)]));
    const p = o["properties"] as Record<string, unknown> | undefined;
    if (!p || !("cizim" in p)) return o;
    const { cizim: _cizim, ...kalan } = p;
    return { ...o, properties: kalan, required: Object.keys(kalan) };
  };
  return gez(sema) as JsonSema;
}

type Hedef = {
  ad: string;
  sema: JsonSema;
  kullanici: string;
  dogrula: (ham: unknown) => DersPlaniSonuc | null;
};

function hedefSec(istek: DersPlaniIstek, sorun?: string): Hedef {
  const hedef = mebHedefi(istek, sorun);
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

/** `sorun`: what the check found in the section that is being written again. */
function mebHedefi(istek: DersPlaniIstek, sorun?: string): Hedef {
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
      ? `${sira + 1}. slayt (başlık, 2 ile 4 madde, tek görsel önerisi, önerinin çizim verisi ya da null, öğretmen notu${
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
    kullanici: `Mevcut plan taslağı (JSON):\n${JSON.stringify(plan)}\n\nYalnızca şu bölümü yeniden yaz: ${bolum}. ${
      sorun ? `Şu sorunu gider: ${sorun}` : "Öncekinden farklı bir öneri olsun"
    } ve planın geri kalanıyla tutarlı kalsın.`,
    dogrula: (ham) => {
      const r = parcaSemasi.safeParse(ham);
      if (!r.success || r.data[anahtar] === undefined) return null;
      const yama: Yama = planBicimi<Yama>({ [anahtar]: r.data[anahtar] });
      if (yama.slayt && sira !== null) {
        // The same certain repairs a new plan gets (see `plan-denetim.ts`).
        const onarilan = slaytOnar(yama.slayt, sira, istek.konu ?? "");
        yama.slayt = {
          ...yama.slayt,
          maddeler: onarilan.maddeler,
          ogretmenNotu: onarilan.ogretmenNotu ?? yama.slayt.ogretmenNotu,
          cizim: onarilan.cizim ?? null,
          baslik: baslikBicimi(yama.slayt.baslik),
          ...(eskiSure ? { sureDk: eskiSure } : {}),
        };
      }
      return { ok: true, tur: "yama", yama };
    },
  };
}

const kesinSayisi = (u: Uyari[]) => u.filter((x) => x.kesin).length;

/**
 * The check between the model and the teacher: certain repairs first, then at most ONE more
 * request, for the one section that needs it most. The new section is kept only when the plan
 * has fewer findings with it; every other section stays as it was. What is left is shown to
 * the teacher as a note on the section (`planDenetle` runs on the page as well).
 */
async function denetleVeDuzelt(plan: Plan, istek: DersPlaniIstek, sistem: string, konu: string) {
  const onarilan = planOnar(plan, konu);
  const serbest = istek.konu !== undefined;
  const uyarilar = planDenetle(onarilan, konu, serbest);
  const hedef = yenilenecekBolum(uyarilar);
  if (!hedef) return onarilan;
  const bolumIstegi: DersPlaniIstek = { ...istek, sadece: hedef.blok, plan: onarilan };
  const secim = hedefSec(bolumIstegi, hedef.istek);
  const sonuc = await jsonIste({
    etiket: "ders-plani-duzeltme",
    hizli: true,
    denemeSayisi: 1,
    sistem,
    girdi: [{ role: "user", content: secim.kullanici }],
    ad: secim.ad,
    sema: secim.sema,
    dogrula: secim.dogrula,
  });
  if (!sonuc.ok || !sonuc.veri.ok || sonuc.veri.tur !== "yama") return onarilan;
  const yeni = yamaUygula(onarilan, hedef.blok, sonuc.veri.yama);
  const yeniUyarilar = planDenetle(yeni, konu, serbest);
  const dahaIyi =
    yeniUyarilar.length < uyarilar.length && kesinSayisi(yeniUyarilar) <= kesinSayisi(uyarilar);
  return dahaIyi ? yeni : onarilan;
}

export async function dersPlaniUret(istek: DersPlaniIstek): Promise<DersPlaniSonuc> {
  let sistem: string;
  let konu: string;
  if (istek.konu !== undefined) {
    konu = istek.konu;
    sistem = serbestSistemIstemi(istek.sinif, istek.konu, istek.sure);
  } else {
    // The theme and outcome are looked up in the bundled programme data, never taken from the client.
    const bilgi = istek.temaId
      ? await programBilgisi(istek.sinif, istek.temaId, istek.ciktiKodu)
      : null;
    if (!bilgi) return { ok: false, hata: "hata" };
    konu = bilgi.odak ? `${bilgi.tema.ad} ${bilgi.odak.metin}` : bilgi.tema.ad;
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
    yedekSema: cizimsiz(hedef.sema),
    dogrula: hedef.dogrula,
  });
  if (sonuc.ok) {
    if (!sonuc.veri.ok || sonuc.veri.tur !== "plan") return sonuc.veri;
    return { ...sonuc.veri, plan: await denetleVeDuzelt(sonuc.veri.plan, istek, sistem, konu) };
  }
  // The provider refused a typed topic: the same message as an unsuitable topic.
  if (sonuc.reddedildi && istek.konu !== undefined) return { ok: false, hata: "konu" };
  return { ok: false, hata: sonuc.hata };
}
