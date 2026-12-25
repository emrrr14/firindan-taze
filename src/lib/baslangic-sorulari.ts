import { serbestMi, type Ders } from "./ders";
import { dersinOlcutTuru, konununOlcutTuru, type OlcutTuru } from "./olcutler";

// The chat's first suggestions, chosen from the lesson in the strip alone: nothing from an
// earlier lesson or conversation can show up here.

const KONU_SORULARI: { konu: RegExp; sorular: [string, string] }[] = [
  {
    konu: /ortalama|ortanca/u,
    sorular: ["Ortanca ile ortalama arasındaki fark ne?", "Birlikte bir örnek çözelim mi?"],
  },
  {
    konu: /enerji/u,
    sorular: ["Enerji neden kaybolmaz?", "Günlük hayattan bir enerji örneği verir misin?"],
  },
  {
    konu: /kesir/u,
    sorular: ["Kesirleri nasıl karşılaştırırım?", "Birlikte bir kesir örneği çözelim mi?"],
  },
  {
    konu: /fotosentez/u,
    sorular: ["Bitkiler besinini nasıl üretir?", "Fotosentez neden önemli?"],
  },
  {
    konu: /su döngüsü/u,
    sorular: ["Yağmur suyu nereden gelir?", "Su döngüsünü adım adım anlatır mısın?"],
  },
];

const TUR_SORULARI: Record<OlcutTuru, [string, string]> = {
  genel: ["Bu konuyu kısaca anlatır mısın?", "Günlük hayattan bir örnek verir misin?"],
  fen: ["Bu konuyu kısaca anlatır mısın?", "Bunu günlük hayatta nerede görürüm?"],
  matematik: ["Bu konuyu bir örnekle anlatır mısın?", "Birlikte bir örnek çözelim mi?"],
  turkce: ["Bu konuyu kısaca anlatır mısın?", "Bir metin üzerinde örnek gösterir misin?"],
  sosyal: ["Bu konuyu kısaca anlatır mısın?", "Bu konu bugün hayatımızı nasıl etkiliyor?"],
  "yabanci-dil": ["Bu konuyu kısaca anlatır mısın?", "Birlikte örnek cümle kuralım mı?"],
};

export function baslangicSorulari(ders: Ders): string[] {
  const konu = ders.konu.toLocaleLowerCase("tr");
  const ozel = KONU_SORULARI.find((k) => k.konu.test(konu))?.sorular;
  const tur = serbestMi(ders) ? konununOlcutTuru(ders.konu) : dersinOlcutTuru(ders.dersKodu);
  return [...(ozel ?? TUR_SORULARI[tur]), "Bana çözebileceğim bir soru sor."];
}
