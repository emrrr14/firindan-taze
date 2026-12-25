import { useSyncExternalStore } from "react";

import {
  BOS_DEPO,
  PLANLAR_ANAHTARI,
  depoOku,
  depoYaz,
  type DepoDurumu,
  type PlanDeposu,
} from "./plan-kayit";

// One copy of the saved plans for the whole tab: the plan page, the tray and the essay page
// read the same list, and a change made on one of them reaches the others at once.

type Durum = {
  depo: PlanDeposu;
  /** Plans in storage that could not be read and are not shown. */
  okunamayan: number;
  durum: DepoDurumu;
  /** The last change could not be written (storage full or blocked): it lives in this tab only. */
  yazilamadi: boolean;
};

let onbellek: Durum | null = null;
const aboneler = new Set<() => void>();

function oku(): Durum {
  return { ...depoOku(), yazilamadi: false };
}

function guncel(): Durum {
  onbellek ??= oku();
  return onbellek;
}

function bildir() {
  for (const a of aboneler) a();
}

function depolamaDegisti(e: StorageEvent) {
  // Another tab saved, or storage was cleared.
  if (e.key !== null && e.key !== PLANLAR_ANAHTARI) return;
  onbellek = oku();
  bildir();
}

function abone(a: () => void) {
  // First reader in the browser: storage is read here, after hydration, never while rendering.
  guncel();
  if (aboneler.size === 0) window.addEventListener("storage", depolamaDegisti);
  aboneler.add(a);
  return () => {
    aboneler.delete(a);
    if (aboneler.size === 0) window.removeEventListener("storage", depolamaDegisti);
  };
}

const anlik = () => onbellek;
const sunucuda = () => null;

/** The saved plans as they are now, read from storage if nobody has read them yet. */
export function planlariOku(): PlanDeposu {
  return guncel().depo;
}

/**
 * Applies a change to the saved plans and writes it. A change that returns the same list
 * writes nothing. Returns false when the browser refused the write.
 */
export function planlariDegistir(degisim: (depo: PlanDeposu) => PlanDeposu): boolean {
  const simdiki = guncel();
  const yeni = degisim(simdiki.depo);
  if (yeni === simdiki.depo) return !simdiki.yazilamadi;
  const yazildi = depoYaz(yeni);
  onbellek = {
    depo: yeni,
    okunamayan: simdiki.okunamayan,
    // Once a readable list is saved over an unreadable one, the copy kept aside is all that is left of it.
    durum: simdiki.durum === "kapali" ? "kapali" : simdiki.durum,
    yazilamadi: !yazildi,
  };
  bildir();
  return yazildi;
}

/** For tests: forget what was read. */
export function planlariUnut() {
  onbellek = null;
}

export function usePlanlar() {
  const d = useSyncExternalStore(abone, anlik, sunucuda);
  return {
    /** False until the saved plans have been read from the browser. */
    okundu: d !== null,
    depo: d?.depo ?? BOS_DEPO,
    okunamayan: d?.okunamayan ?? 0,
    durum: d?.durum ?? ("tamam" as DepoDurumu),
    yazilamadi: d?.yazilamadi ?? false,
  };
}
