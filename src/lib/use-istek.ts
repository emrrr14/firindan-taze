import { useMutation } from "@tanstack/react-query";
import { useRef, useState } from "react";

import type { HataKodu, Sonuc } from "./hatalar";

const BEKLEME_MS = 45_000;

/**
 * Runs one AI request at a time. After 45 s the wait ends with the "timeout" message, but
 * a late answer is still returned, and no second request starts until the first settles.
 */
export function useIstek<G, V>(fn: (secenekler: { data: G }) => Promise<Sonuc<V>>) {
  const istek = useMutation({ mutationFn: fn });
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState<HataKodu | null>(null);
  const kilit = useRef(false);

  async function calistir(data: G): Promise<V | null> {
    if (kilit.current) return null;
    kilit.current = true;
    setMesgul(true);
    setHata(null);
    const sayac = window.setTimeout(() => setHata("timeout"), BEKLEME_MS);
    try {
      const sonuc = await istek.mutateAsync({ data });
      if (sonuc.ok) {
        setHata(null);
        return sonuc.veri;
      }
      setHata(sonuc.hata);
      return null;
    } catch {
      setHata("network");
      return null;
    } finally {
      window.clearTimeout(sayac);
      kilit.current = false;
      setMesgul(false);
    }
  }

  return { mesgul, hata, calistir, hatayiTemizle: () => setHata(null) };
}
