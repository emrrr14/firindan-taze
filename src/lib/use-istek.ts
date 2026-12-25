import { useMutation } from "@tanstack/react-query";
import { useRef, useState } from "react";

import type { HataKodu, Sonuc } from "./hatalar";

const BEKLEME_MS = 45_000;

/** False only when the browser itself reports that there is no connection. */
export function cevrimici(): boolean {
  return typeof navigator === "undefined" || navigator.onLine !== false;
}

/**
 * Runs one AI request at a time. Without a connection nothing is sent and the "network"
 * message shows at once. After 45 s the wait ends with the "timeout" message, but a late
 * answer is still returned, and no second request starts until the first settles. `iptal`
 * ends the wait: the answer of a cancelled request is dropped when it arrives, so it can
 * never overwrite what the user did in the meantime.
 */
export function useIstek<G, V>(fn: (secenekler: { data: G }) => Promise<Sonuc<V>>) {
  const istek = useMutation({ mutationFn: fn });
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState<HataKodu | null>(null);
  const kilit = useRef(false);
  // Each request has a number; a request whose number is no longer current was cancelled.
  const sira = useRef(0);

  async function calistir(data: G): Promise<V | null> {
    if (kilit.current) return null;
    if (!cevrimici()) {
      setHata("network");
      return null;
    }
    const no = ++sira.current;
    const guncel = () => no === sira.current;
    kilit.current = true;
    setMesgul(true);
    setHata(null);
    const sayac = window.setTimeout(() => {
      if (guncel()) setHata("timeout");
    }, BEKLEME_MS);
    try {
      const sonuc = await istek.mutateAsync({ data });
      if (!guncel()) return null;
      if (sonuc.ok) {
        setHata(null);
        return sonuc.veri;
      }
      setHata(sonuc.hata);
      return null;
    } catch {
      if (guncel()) setHata("network");
      return null;
    } finally {
      window.clearTimeout(sayac);
      if (guncel()) {
        kilit.current = false;
        setMesgul(false);
      }
    }
  }

  /** Stop waiting. True when there was a request to cancel. */
  function iptal(): boolean {
    if (!kilit.current) return false;
    sira.current++;
    kilit.current = false;
    setMesgul(false);
    setHata(null);
    return true;
  }

  return { mesgul, hata, calistir, iptal, hatayiTemizle: () => setHata(null) };
}
