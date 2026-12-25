export const HATA_KODLARI = ["network", "timeout", "limit", "invalid", "hata", "konu"] as const;
export type HataKodu = (typeof HATA_KODLARI)[number];

/** `reddedildi`: the provider refused or filtered the content, even after the retry. */
export type Hatali = { ok: false; hata: HataKodu; reddedildi?: true };
export type Sonuc<T> = { ok: true; veri: T } | Hatali;

export const HATA_MESAJLARI: Record<HataKodu, string> = {
  network: "Bağlantı kurulamadı. İnternetinizi kontrol edip yeniden deneyin.",
  timeout: "Yanıt gecikti. Yeniden deneyin.",
  limit: "Çok sık istek geldi. Birkaç dakika sonra yeniden deneyin.",
  invalid: "Yanıt beklenen biçimde gelmedi. Yeniden deneyin.",
  hata: "Yanıt üretilemedi. Biraz sonra yeniden deneyin.",
  konu: "Bu konu için içerik hazırlanamadı. Okulda işlenebilecek bir konu yazın.",
};
