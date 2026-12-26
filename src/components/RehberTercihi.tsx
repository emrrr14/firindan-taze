import { useId } from "react";

import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { TERCIHLER, type RehberTercihi as Tercih } from "@/lib/rehber";
import { tercihiAyarla, useRehber } from "@/lib/use-rehber";

const SECENEKLER: Record<Tercih, { ad: string; aciklama: string }> = {
  goster: { ad: "Göster", aciklama: "Yaptığınız işe küçük hareketlerle eşlik eder." },
  hareketsiz: { ad: "Hareketsiz göster", aciklama: "Yerinde durur, geçişler kapanır." },
  gizle: { ad: "Gizle", aciklama: "Notlar, ipuçları ve bütün işlemler olduğu gibi kalır." },
};

/** Whether the lesson guide is shown, still or not at all. Kept in this browser. */
export function RehberTercihi() {
  const { tercih } = useRehber();
  const kimlik = useId();
  return (
    <section aria-labelledby={`${kimlik}-ad`} className="rounded-card bg-yumusak p-4">
      <h3 id={`${kimlik}-ad`} className="text-[18px]">
        Ders rehberi
      </h3>
      <RadioGroup
        aria-labelledby={`${kimlik}-ad`}
        value={tercih}
        onValueChange={(v) => {
          const secilen = TERCIHLER.find((t) => t === v);
          if (secilen) tercihiAyarla(secilen);
        }}
        className="mt-1 gap-0"
      >
        {TERCIHLER.map((t) => (
          <label
            key={t}
            htmlFor={`${kimlik}-${t}`}
            className="grid min-h-11 cursor-pointer grid-cols-[auto_minmax(0,1fr)] items-center gap-3 py-1.5"
          >
            <RadioGroupItem
              id={`${kimlik}-${t}`}
              value={t}
              aria-describedby={`${kimlik}-${t}-aciklama`}
              className="size-6 bg-beyaz"
            />
            <span className="min-w-0 leading-snug">
              <span className="font-medium">{SECENEKLER[t].ad}</span>
              <span
                id={`${kimlik}-${t}-aciklama`}
                aria-hidden="true"
                className="block text-[15px] text-ikincil"
              >
                {SECENEKLER[t].aciklama}
              </span>
            </span>
          </label>
        ))}
      </RadioGroup>
    </section>
  );
}
