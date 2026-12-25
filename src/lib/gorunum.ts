import { createContext, useContext } from "react";

// Which side of the classroom the screen is shown for. The teacher sees every tool; the
// student preview shows only what a student would use. This is a presentation choice kept
// for the tab: it is not a login and not a security boundary.

export const GORUNUM_ANAHTARI = "firindan-taze:gorunum";
export type Gorunum = "ogretmen" | "ogrenci";

/** Pages that belong to the teacher; the student preview shows a notice instead. */
export const OGRETMEN_SAYFALARI = ["/hazirla", "/degerlendir"] as const;

export function ogretmenSayfasi(yol: string): boolean {
  return OGRETMEN_SAYFALARI.some((s) => yol === s || yol.startsWith(`${s}/`));
}

export function gorunumCoz(ham: string | null): Gorunum {
  return ham === "ogrenci" ? "ogrenci" : "ogretmen";
}

export type GorunumDegeri = {
  gorunum: Gorunum;
  /** The saved choice has been read; before that the teacher view is shown. */
  okundu: boolean;
  gorunumAyarla: (g: Gorunum) => void;
};

export const GorunumBaglami = createContext<GorunumDegeri>({
  gorunum: "ogretmen",
  okundu: false,
  gorunumAyarla: () => {},
});

export function useGorunum(): GorunumDegeri {
  return useContext(GorunumBaglami);
}
