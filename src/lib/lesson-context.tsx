import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { z } from "zod";

export const DersSema = z.object({
  sinif: z.number().int().min(1).max(12),
  konu: z.string().trim().min(2).max(80),
  ders: z.string().trim().max(40).optional(),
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
        const r = DersSema.safeParse(JSON.parse(ham));
        if (r.success) setDers(r.data);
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
