import { useMemo } from "react";

import { COZULMUS, type CizimDurumu } from "@/lib/cizim-durum";
import { SekilSvg } from "@/components/plan/SekilSvg";
import { cizimAciklamasi } from "@/lib/cizim-hesap";
import type { Cizim } from "@/lib/cizim-schema";
import { TUVAL, cizimiYerlestir, darTuval } from "@/lib/cizim-yerlesim";

/**
 * A slide's drawing. Two layouts are in the page and the slide's own width shows one of them
 * (`styles.css`), so a phone gets readable labels without measuring anything.
 */
export function CizimSvg({
  cizim,
  durum = COZULMUS,
  tuval = TUVAL.genis,
}: {
  cizim: Cizim;
  /** How much of it is open; the words for screen readers follow it. */
  durum?: CizimDurumu;
  /** The drawing's place on the slide, in the slide's units. */
  tuval?: { en: number; boy: number };
}) {
  const { en, boy } = tuval;
  const genis = useMemo(() => cizimiYerlestir(cizim, { en, boy }, durum), [cizim, durum, en, boy]);
  const dar = useMemo(() => cizimiYerlestir(cizim, darTuval(cizim), durum), [cizim, durum]);
  const ad = cizimAciklamasi(cizim, durum);
  return (
    <>
      <SekilSvg {...genis} ad={ad} className="cizim-genis" />
      <SekilSvg {...dar} ad={ad} className="cizim-dar" />
    </>
  );
}
