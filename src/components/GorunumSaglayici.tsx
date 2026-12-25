import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";

import { GORUNUM_ANAHTARI, GorunumBaglami, gorunumCoz, type Gorunum } from "@/lib/gorunum";

/** Holds the teacher/student view for the tab (sessionStorage): a new tab starts as teacher. */
export function GorunumSaglayici({ children }: { children: ReactNode }) {
  // The server always renders the teacher view; the saved choice is read after mounting.
  const [gorunum, setGorunum] = useState<Gorunum>("ogretmen");
  const [okundu, setOkundu] = useState(false);

  useEffect(() => {
    try {
      setGorunum(gorunumCoz(window.sessionStorage.getItem(GORUNUM_ANAHTARI)));
    } catch {
      // Storage blocked: the view lasts for this page only.
    }
    setOkundu(true);
  }, []);

  const gorunumAyarla = useCallback((g: Gorunum) => {
    setGorunum(g);
    try {
      if (g === "ogrenci") window.sessionStorage.setItem(GORUNUM_ANAHTARI, g);
      else window.sessionStorage.removeItem(GORUNUM_ANAHTARI);
    } catch {
      // Storage blocked: the view lasts for this page only.
    }
  }, []);

  const deger = useMemo(
    () => ({ gorunum, okundu, gorunumAyarla }),
    [gorunum, okundu, gorunumAyarla],
  );
  return <GorunumBaglami.Provider value={deger}>{children}</GorunumBaglami.Provider>;
}
