export type HataKodu = "network" | "timeout" | "limit" | "invalid" | "hata";

export type Hatali = { ok: false; hata: HataKodu };
export type Sonuc<T> = { ok: true; veri: T } | Hatali;

export const HATA_MESAJLARI: Record<HataKodu, string> = {
  network: "Bağlantı kurulamadı. İnternetinizi kontrol edip yeniden deneyin.",
  timeout: "Yanıt gecikti. Yeniden deneyin.",
  limit: "Çok sık istek geldi. Birkaç dakika sonra yeniden deneyin.",
  invalid: "Yanıt beklenen biçimde gelmedi. Yeniden deneyin.",
  hata: "Yanıt üretilemedi. Biraz sonra yeniden deneyin.",
};
