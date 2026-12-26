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
import { useLocation } from "@tanstack/react-router";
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
/** Set once this tab has a lesson in use; a new tab opens the home page on its welcome. */
const ZIYARET_ANAHTARI = "firindan-taze:ders-acik";

function ziyaretVar(): boolean {
  try {
    return window.sessionStorage.getItem(ZIYARET_ANAHTARI) === "1";
  } catch {
    return false;
  }
}

function ziyaretiYaz() {
  try {
    window.sessionStorage.setItem(ZIYARET_ANAHTARI, "1");
  } catch {
    // Storage blocked: the home page opens on its welcome again after a reload.
  }
}

type Deger = {
  ders: Ders | null;
  /** False until the saved lesson has been read from the browser. */
  hazir: boolean;
  /** The saved lesson, offered on the home page's welcome until it is opened or replaced. */
  oncekiDers: Ders | null;
  dersiAyarla: (ders: Ders) => void;
  /** The "change lesson" dialog in the strip; any page can open it. */
  duzenleAcik: boolean;
  duzenleAyarla: (acik: boolean) => void;
  /** What opened the dialog: the focus goes back there when it closes. */
  duzenleAcan: RefObject<HTMLElement | null>;
};

const DersBaglami = createContext<Deger | null>(null);

export function DersSaglayici({ children }: { children: ReactNode }) {
  const [secili, setSecili] = useState<Ders | null>(null);
  const [bekleyen, setBekleyen] = useState<Ders | null>(null);
  const anaSayfa = useLocation({ select: (l) => l.pathname === "/" });
  // Off the home page the saved lesson is in use at once, so no page ever starts without it.
  const ders = secili ?? (anaSayfa ? null : bekleyen);
  const oncekiDers = ders ? null : bekleyen;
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
        const yukle = ziyaretVar() ? setSecili : setBekleyen;
        if (kayitli && serbestMi(kayitli)) {
          yukle(kayitli);
        } else if (kayitli) {
          const bulunan = temaBul(kayitli.sinif, kayitli.temaId);
          if (bulunan) {
            yukle({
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

  // Once a tool page has used the saved lesson, the home page keeps showing it in this tab.
  useEffect(() => {
    if (anaSayfa || secili || !bekleyen) return;
    setSecili(bekleyen);
    setBekleyen(null);
    ziyaretiYaz();
  }, [anaSayfa, secili, bekleyen]);

  const dersiAyarla = useCallback((yeni: Ders) => {
    setSecili(yeni);
    setBekleyen(null);
    ziyaretiYaz();
    try {
      window.localStorage.setItem(ANAHTAR, JSON.stringify(yeni));
    } catch {
      // Storage full or blocked: the lesson still works for this visit.
    }
  }, []);

  const deger = useMemo(
    () => ({ ders, hazir, oncekiDers, dersiAyarla, duzenleAcik, duzenleAyarla, duzenleAcan }),
    [ders, hazir, oncekiDers, dersiAyarla, duzenleAcik, duzenleAyarla],
  );
  return <DersBaglami.Provider value={deger}>{children}</DersBaglami.Provider>;
}

export function useDers(): Deger {
  const d = useContext(DersBaglami);
  if (!d) throw new Error("useDers, DersSaglayici içinde kullanılmalıdır.");
  return d;
}
