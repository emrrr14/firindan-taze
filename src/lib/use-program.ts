import { useEffect, useState } from "react";

import { programBilgisi, type ProgramBilgisi } from "./mufredat";

/** The programme data of a theme, loaded in the browser; null while loading or when unknown. */
export function useProgramBilgisi(
  sinif: number | undefined,
  temaId: string | undefined,
  ciktiKodu: string | undefined,
): ProgramBilgisi | null {
  const [bilgi, setBilgi] = useState<ProgramBilgisi | null>(null);

  useEffect(() => {
    setBilgi(null);
    if (sinif === undefined || temaId === undefined) return;
    let iptal = false;
    programBilgisi(sinif, temaId, ciktiKodu)
      .then((b) => {
        if (!iptal) setBilgi(b);
      })
      .catch(() => {
        // The detail file could not be loaded: the page works without the official lines.
      });
    return () => {
      iptal = true;
    };
  }, [sinif, temaId, ciktiKodu]);

  return bilgi;
}
