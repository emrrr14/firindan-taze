import { useEffect, useState } from "react";

/**
 * Text being written, kept in sessionStorage so it survives a move to another tool.
 * sessionStorage only: it can be student writing. Setting it to "" removes the saved copy.
 */
export function useOturumTaslagi(anahtar: string, sinir: number) {
  const [deger, setDeger] = useState("");
  const [okundu, setOkundu] = useState(false);

  useEffect(() => {
    try {
      const ham = window.sessionStorage.getItem(anahtar);
      if (ham) setDeger(ham.slice(0, sinir));
    } catch {
      // Storage blocked: the text stays for this page only.
    }
    setOkundu(true);
  }, [anahtar, sinir]);

  useEffect(() => {
    if (!okundu) return;
    try {
      if (deger) window.sessionStorage.setItem(anahtar, deger);
      else window.sessionStorage.removeItem(anahtar);
    } catch {
      // Storage blocked.
    }
  }, [anahtar, deger, okundu]);

  return [deger, setDeger] as const;
}
