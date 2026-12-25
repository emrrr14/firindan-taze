import { ETKINLIK_SINIRI, YANILGI_SINIRI } from "./yanilgi";

/** Prompt rules for the two teacher-only fields; `kosul` says when they may be filled. */
export function tespitKurallari(kosul: string): string {
  return `Öğretmen için iki alan daha var: yanilgi ve etkinlik. ${kosul}
yanilgi: öğretmen için tek cümlelik, kişisiz bir tespit (örnek: "İş hesaplanırken kuvvet ile yol çarpılacağı yerde toplanıyor."). etkinlik: bu yanılgıyı gidermek için sınıfta yapılabilecek 5 dakikalık pekiştirme etkinliği, 1 ile 3 cümle.
Basit işlem hatası, yazım ya da dil hatası, "bilmiyorum" demek, soru sormak yanılgı değildir. Emin değilsen ikisini de null yaz; ikisi ya birlikte dolu ya birlikte null olur.
Tespitte öğrencinin adını, kişisel bilgisini ya da cümlesini aynen yazma; kavramı anlat. Etkinlik 5 dakikayı geçmesin ve özel malzeme gerektirmesin. yanilgi en çok ${YANILGI_SINIRI}, etkinlik en çok ${ETKINLIK_SINIRI} karakter olsun.`;
}
