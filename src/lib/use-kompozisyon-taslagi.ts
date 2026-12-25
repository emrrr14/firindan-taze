import { useEffect, useState } from "react";

import {
  BOS_TASLAK,
  ORNEK_ANAHTARI,
  TASLAK_ANAHTARI,
  dersleEsitle,
  ornekBul,
  ornekEkle,
  taslakCoz,
  taslakMetni,
  type KompozisyonTaslagi,
  type OrnekKompozisyon,
} from "./kompozisyon-taslak";

/**
 * The essay form's draft: the text, the assignment prompt and the criteria, saved together
 * in sessionStorage so that a move to another tool or a reload brings all of them back.
 * `anahtar` and `varsayilan` come from the lesson in the strip; `dersHazir` says it was read.
 */
export function useKompozisyonTaslagi(
  anahtar: string | null,
  varsayilan: string,
  dersHazir: boolean,
) {
  const [taslak, setTaslak] = useState<KompozisyonTaslagi>(BOS_TASLAK);
  const [okundu, setOkundu] = useState(false);

  useEffect(() => {
    try {
      const kayitli = taslakCoz(window.sessionStorage.getItem(TASLAK_ANAHTARI));
      if (kayitli) setTaslak(kayitli);
    } catch {
      // Storage blocked: the draft stays for this page only.
    }
    setOkundu(true);
  }, []);

  // Once both the saved draft and the lesson are known, the draft is matched with the lesson.
  // Only what the app wrote itself changes here; see `dersleEsitle`.
  useEffect(() => {
    if (!okundu || !dersHazir) return;
    setTaslak((t) => dersleEsitle(t, anahtar, varsayilan));
  }, [okundu, dersHazir, anahtar, varsayilan]);

  useEffect(() => {
    if (!okundu) return;
    try {
      const metin = taslakMetni(taslak);
      if (metin) window.sessionStorage.setItem(TASLAK_ANAHTARI, metin);
      else window.sessionStorage.removeItem(TASLAK_ANAHTARI);
    } catch {
      // Storage blocked.
    }
  }, [taslak, okundu]);

  return { taslak, setTaslak, okundu };
}

/** This visit's sample for a lesson, if one was already written for it. */
export function ornekOku(anahtar: string): OrnekKompozisyon | null {
  try {
    return ornekBul(window.sessionStorage.getItem(ORNEK_ANAHTARI), anahtar);
  } catch {
    return null;
  }
}

export function ornekYaz(anahtar: string, ornek: OrnekKompozisyon): void {
  try {
    const ham = window.sessionStorage.getItem(ORNEK_ANAHTARI);
    window.sessionStorage.setItem(ORNEK_ANAHTARI, ornekEkle(ham, anahtar, ornek));
  } catch {
    // Storage blocked: the sample is asked for again next time.
  }
}
