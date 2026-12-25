import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { RefObject } from "react";
import type { ReactNode } from "react";
import { temaBul } from "./mufredat";

import { DersSema, serbestMi, type Ders } from "./ders";

export {
  DersSema,
  SerbestDersSema,
  SerbestKonuSema,
  SERBEST_SATIRI,
  dersAnahtari,
  dersSatiri,
  serbestMi,
} from "./ders";
export type { Ders, MebDers, SerbestDers } from "./ders";

const ANAHTAR = "firindan-taze:ders";

type Deger = {
  ders: Ders | null;
  /** False until the saved lesson has been read from the browser. */
  hazir: boolean;
  dersiAyarla: (ders: Ders) => void;
  /** The "change lesson" dialog in the strip; any page can open it. */
  duzenleAcik: boolean;
  duzenleAyarla: (acik: boolean) => void;
  /** What opened the dialog: the focus goes back there when it closes. */
  duzenleAcan: RefObject<HTMLElement | null>;
};

const DersBaglami = createContext<Deger | null>(null);

export function DersSaglayici({ children }: { children: ReactNode }) {
  const [ders, setDers] = useState<Ders | null>(null);
  const [hazir, setHazir] = useState(false);
  const [duzenleAcik, setDuzenleAcik] = useState(false);
  const duzenleAcan = useRef<HTMLElement | null>(null);
  const duzenleAyarla = useCallback((acik: boolean) => {
    if (acik) {
      // A chip records itself on click; elsewhere the focused control is the opener.
      const odak = document.activeElement;
      if (odak instanceof HTMLElement && odak !== document.body) duzenleAcan.current = odak;
    }
    setDuzenleAcik(acik);
  }, []);

  useEffect(() => {
    try {
      const ham = window.localStorage.getItem(ANAHTAR);
      if (ham) {
        // A lesson saved before the programme picker has neither a theme id nor the
        // typed-topic mark: it counts as no lesson.
        const r = DersSema.safeParse(JSON.parse(ham));
        const kayitli: Ders | null = r.success ? r.data : null;
        if (kayitli && serbestMi(kayitli)) {
          setDers(kayitli);
        } else if (kayitli) {
          const bulunan = temaBul(kayitli.sinif, kayitli.temaId);
          if (bulunan) {
            setDers({
              ...kayitli,
              dersKodu: bulunan.liste.dersKodu,
              ders: bulunan.liste.ders,
              konu: bulunan.tema.ad,
            });
          }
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
    () => ({ ders, hazir, dersiAyarla, duzenleAcik, duzenleAyarla, duzenleAcan }),
    [ders, hazir, dersiAyarla, duzenleAcik, duzenleAyarla],
  );
  return <DersBaglami.Provider value={deger}>{children}</DersBaglami.Provider>;
}

export function useDers(): Deger {
  const d = useContext(DersBaglami);
  if (!d) throw new Error("useDers, DersSaglayici içinde kullanılmalıdır.");
  return d;
}
