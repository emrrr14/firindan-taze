import { useCallback, useEffect, useState } from "react";
import { z } from "zod";

import { ETKINLIK_SINIRI, YANILGI_SINIRI, type Tespit } from "./yanilgi";

// Signals: misconceptions seen in this browser's chat and essay answers, for the teacher.
// sessionStorage only, and never the student's own words.

export const SINYAL_ANAHTARI = "firindan-taze:sinyaller";
export const SINYAL_SINIRI = 20;

export const SinyalSema = z.object({
  id: z.string().min(1).max(80),
  dersAnahtari: z.string().min(1).max(200),
  kaynak: z.enum(["sohbet", "kompozisyon"]),
  yanilgi: z.string().min(1).max(YANILGI_SINIRI),
  etkinlik: z.string().min(1).max(ETKINLIK_SINIRI),
  zaman: z.number(),
  durum: z.enum(["yeni", "eklendi", "yoksayildi"]),
});
export type Sinyal = z.infer<typeof SinyalSema>;
export type SinyalDurumu = Sinyal["durum"];
export type SinyalGirdisi = Tespit & Pick<Sinyal, "dersAnahtari" | "kaynak">;

export const KAYNAK_ADLARI: Record<Sinyal["kaynak"], string> = {
  sohbet: "öğrenci sohbeti",
  kompozisyon: "kompozisyon değerlendirmesi",
};

const esitle = (metin: string) => metin.replace(/\s+/g, " ").trim().toLocaleLowerCase("tr");

/**
 * Adds a signal as "yeni". The same finding for the same lesson and source is kept once,
 * whatever its state; past 20 signals the oldest drop out. Returns the id that now holds it.
 */
export function sinyalEkle(
  liste: Sinyal[],
  girdi: SinyalGirdisi,
  id: string,
  zaman: number,
): { liste: Sinyal[]; id: string } {
  const ayni = liste.find(
    (s) =>
      s.dersAnahtari === girdi.dersAnahtari &&
      s.kaynak === girdi.kaynak &&
      esitle(s.yanilgi) === esitle(girdi.yanilgi),
  );
  if (ayni) return { liste, id: ayni.id };
  const yeni: Sinyal = {
    id,
    dersAnahtari: girdi.dersAnahtari,
    kaynak: girdi.kaynak,
    yanilgi: girdi.yanilgi,
    etkinlik: girdi.etkinlik,
    zaman,
    durum: "yeni",
  };
  return { liste: [...liste, yeni].slice(-SINYAL_SINIRI), id };
}

export function durumAyarla(liste: Sinyal[], id: string, durum: SinyalDurumu): Sinyal[] {
  return liste.map((s) => (s.id === id ? { ...s, durum } : s));
}

/** The signals of one lesson the teacher has not acted on yet, oldest first. */
export function dersinYeniSinyalleri(liste: Sinyal[], dersAnahtari: string | null): Sinyal[] {
  if (dersAnahtari === null) return [];
  return liste.filter((s) => s.dersAnahtari === dersAnahtari && s.durum === "yeni");
}

export function sinyalleriOku(): Sinyal[] {
  try {
    const ham = window.sessionStorage.getItem(SINYAL_ANAHTARI);
    if (!ham) return [];
    const r = z.array(z.unknown()).safeParse(JSON.parse(ham));
    if (!r.success) return [];
    return r.data
      .flatMap((x) => {
        const s = SinyalSema.safeParse(x);
        return s.success ? [s.data] : [];
      })
      .slice(-SINYAL_SINIRI);
  } catch {
    return [];
  }
}

function sinyalleriYaz(liste: Sinyal[]) {
  try {
    if (liste.length > 0) window.sessionStorage.setItem(SINYAL_ANAHTARI, JSON.stringify(liste));
    else window.sessionStorage.removeItem(SINYAL_ANAHTARI);
  } catch {
    // Storage blocked: the signal is lost, the answer is not.
  }
}

function yeniKimlik(): string {
  try {
    return window.crypto.randomUUID();
  } catch {
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}

/** Saves a finding that came with an answer; returns the id of the signal that holds it. */
export function sinyalKaydet(girdi: SinyalGirdisi): string {
  const sonuc = sinyalEkle(sinyalleriOku(), girdi, yeniKimlik(), Date.now());
  sinyalleriYaz(sonuc.liste);
  return sonuc.id;
}

/** The saved signals, read after the page has loaded. */
export function useSinyaller() {
  const [sinyaller, setSinyaller] = useState<Sinyal[]>([]);

  const yenile = useCallback(() => setSinyaller(sinyalleriOku()), []);
  useEffect(yenile, [yenile]);

  const durumDegistir = useCallback((id: string, durum: SinyalDurumu) => {
    const yeni = durumAyarla(sinyalleriOku(), id, durum);
    sinyalleriYaz(yeni);
    setSinyaller(yeni);
  }, []);

  return { sinyaller, durumDegistir, yenile };
}
