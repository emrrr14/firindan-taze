import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import {
  BEKLEME_ESIGI_MS,
  BOS_REHBER,
  KUTLAMA_MS,
  REHBER_ANAHTARI,
  rehberOku,
  rehberYaz,
  type RehberKaydi,
  type RehberTercihi,
} from "./rehber";

// One copy of the guide's preference for the whole tab, read after hydration (as use-planlar).

let onbellek: RehberKaydi | null = null;
const aboneler = new Set<() => void>();

const guncel = (): RehberKaydi => (onbellek ??= rehberOku());

function bildir() {
  for (const a of aboneler) a();
}

function depolamaDegisti(e: StorageEvent) {
  if (e.key !== null && e.key !== REHBER_ANAHTARI) return;
  onbellek = rehberOku();
  bildir();
}

function abone(a: () => void) {
  guncel();
  if (aboneler.size === 0) window.addEventListener("storage", depolamaDegisti);
  aboneler.add(a);
  return () => {
    aboneler.delete(a);
    if (aboneler.size === 0) window.removeEventListener("storage", depolamaDegisti);
  };
}

export function rehberiDegistir(degisim: (k: RehberKaydi) => RehberKaydi): void {
  const simdiki = guncel();
  const yeni = degisim(simdiki);
  if (yeni === simdiki) return;
  onbellek = yeni;
  rehberYaz(yeni);
  bildir();
}

export const tercihiAyarla = (tercih: RehberTercihi) =>
  rehberiDegistir((k) => (k.tercih === tercih ? k : { ...k, tercih }));

/** For tests: forget what was read. */
export function rehberiUnut() {
  onbellek = null;
}

export function useRehber() {
  const k = useSyncExternalStore(
    abone,
    () => onbellek,
    () => null,
  );
  const kayit = k ?? BOS_REHBER;
  return {
    /** False until the preference has been read: the guide's place is kept, empty. */
    okundu: k !== null,
    tercih: kayit.tercih,
    gorunur: kayit.tercih !== "gizle",
    hareketli: kayit.tercih === "goster",
    kapatilan: kayit.kapatilan,
  };
}

/** True once in this browser: on the first visit to the home page, for as long as it is open. */
export function useIlkSelam(etkin: boolean): boolean {
  const [selam, setSelam] = useState(false);
  const soruldu = useRef(false);
  useEffect(() => {
    if (!etkin || soruldu.current) return;
    soruldu.current = true;
    if (guncel().selam) return;
    setSelam(true);
    rehberiDegistir((k) => ({ ...k, selam: true }));
  }, [etkin]);
  return selam;
}

/** `etkin`, but only after it has lasted: short work never flashes a waiting pose. */
export function useGecikmeli(etkin: boolean, ms: number = BEKLEME_ESIGI_MS): boolean {
  const [gecti, setGecti] = useState(false);
  useEffect(() => {
    if (!etkin) return;
    const sayac = window.setTimeout(() => setGecti(true), ms);
    return () => {
      window.clearTimeout(sayac);
      setGecti(false);
    };
  }, [etkin, ms]);
  return etkin && gecti;
}

export type Kutlama = { planId: string; yer: string; an: boolean };

/**
 * The one-time sign of success. It lives in memory only, so a reload or an older plan never
 * starts it again; an error, a cancel or another plan ends it.
 */
export function useKutlama() {
  const [kutlama, setKutlama] = useState<Kutlama | null>(null);
  const sayac = useRef(0);
  const yapilan = useRef(new Set<string>());
  useEffect(() => () => window.clearTimeout(sayac.current), []);

  const kutla = useCallback((planId: string, olay: "yeni" | "onay", yer: string) => {
    const anahtar = `${planId}:${olay}`;
    if (yapilan.current.has(anahtar)) return;
    yapilan.current.add(anahtar);
    window.clearTimeout(sayac.current);
    // Nothing plays in a tab nobody is looking at.
    const an = document.visibilityState !== "hidden";
    setKutlama({ planId, yer, an });
    if (an) {
      sayac.current = window.setTimeout(
        () => setKutlama((k) => (k ? { ...k, an: false } : k)),
        KUTLAMA_MS,
      );
    }
  }, []);
  const birak = useCallback(() => {
    window.clearTimeout(sayac.current);
    setKutlama(null);
  }, []);
  return { kutlama, kutla, birak };
}
