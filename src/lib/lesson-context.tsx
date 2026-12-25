import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { z } from "zod";

import { temaBul } from "./mufredat";

// A lesson is a pick from the official programme: grade, course, theme and, optionally, one
// learning outcome. `konu` is the theme name and `ders` the course name, for display.
export const DersSema = z.object({
  sinif: z.number().int().min(1).max(12),
  dersKodu: z.string().min(1).max(20),
  ders: z.string().trim().min(1).max(40),
  temaId: z.string().min(2).max(40),
  konu: z.string().trim().min(2).max(120),
  ciktiKodu: z.string().min(1).max(24).optional(),
});
export type Ders = z.infer<typeof DersSema>;

const ANAHTAR = "firindan-taze:ders";

type Deger = {
  ders: Ders | null;
  /** False until the saved lesson has been read from the browser. */
  hazir: boolean;
  dersiAyarla: (ders: Ders) => void;
  /** The "change lesson" dialog in the strip; any page can open it. */
  duzenleAcik: boolean;
  duzenleAyarla: (acik: boolean) => void;
};

const DersBaglami = createContext<Deger | null>(null);

export function DersSaglayici({ children }: { children: ReactNode }) {
  const [ders, setDers] = useState<Ders | null>(null);
  const [hazir, setHazir] = useState(false);
  const [duzenleAcik, duzenleAyarla] = useState(false);

  useEffect(() => {
    try {
      const ham = window.localStorage.getItem(ANAHTAR);
      if (ham) {
        // A lesson saved before the programme picker has no theme id: it counts as no lesson.
        const r = DersSema.safeParse(JSON.parse(ham));
        const bulunan = r.success ? temaBul(r.data.sinif, r.data.temaId) : null;
        if (r.success && bulunan) {
          setDers({
            ...r.data,
            dersKodu: bulunan.liste.dersKodu,
            ders: bulunan.liste.ders,
            konu: bulunan.tema.ad,
          });
        }
      }
    } catch {
      // Unreadable storage: start without a lesson.
    }
    setHazir(true);
  }, []);

  const dersiAyarla = useCallback((yeni: Ders) => {
    setDers(yeni);
    try {
      window.localStorage.setItem(ANAHTAR, JSON.stringify(yeni));
    } catch {
      // Storage full or blocked: the lesson still works for this visit.
    }
  }, []);

  const deger = useMemo(
    () => ({ ders, hazir, dersiAyarla, duzenleAcik, duzenleAyarla }),
    [ders, hazir, dersiAyarla, duzenleAcik],
  );
  return <DersBaglami.Provider value={deger}>{children}</DersBaglami.Provider>;
}

export function useDers(): Deger {
  const d = useContext(DersBaglami);
  if (!d) throw new Error("useDers, DersSaglayici içinde kullanılmalıdır.");
  return d;
}
