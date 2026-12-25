import { Check, LocateFixed, Pencil, X } from "lucide-react";
import { useId, useState } from "react";
import type { FormEvent } from "react";

import { AlanHatasi } from "@/components/AlanHatasi";
import { BuyuyenMetin } from "@/components/BuyuyenMetin";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type Yorum = {
  id: number;
  alinti: string;
  tur: "guclu" | "gelistir";
  yorum: string;
  ornek?: string | undefined;
};

export const TUR_ADI = { guclu: "Güçlü", gelistir: "Geliştir" } as const;

function TurRozeti({ tur, no }: { tur: Yorum["tur"]; no: number }) {
  const Simge = tur === "guclu" ? Check : Pencil;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[14px] font-medium",
        tur === "guclu" ? "bg-fistik-acik text-fistik" : "bg-tereyagi text-karamel",
      )}
    >
      <Simge className="size-4" strokeWidth={1.75} aria-hidden />
      {no}. {TUR_ADI[tur]}
    </span>
  );
}

/** One comment on the essay. The teacher can edit its text and example, never the quote. */
export function YorumKarti({
  yorum,
  no,
  domId,
  secili = false,
  karsiligiUzerinde = false,
  onKaldir,
  onKaydet,
  onMetindeGoster,
  onUzerinde,
}: {
  yorum: Yorum;
  no: number;
  domId: string;
  /** This comment and its mark are the chosen pair. */
  secili?: boolean;
  /** The pointer is over this comment's mark in the text. */
  karsiligiUzerinde?: boolean;
  onKaldir: () => void;
  onKaydet: (yorum: string, ornek: string) => void;
  /** Absent when the quote could not be found in the text. */
  onMetindeGoster?: () => void;
  onUzerinde?: (uzerinde: boolean) => void;
}) {
  const kimlik = useId();
  const [duzenleniyor, setDuzenleniyor] = useState(false);
  const [metin, setMetin] = useState("");
  const [ornek, setOrnek] = useState("");
  const [hata, setHata] = useState(false);

  function ac() {
    setMetin(yorum.yorum);
    setOrnek(yorum.ornek ?? "");
    setHata(false);
    setDuzenleniyor(true);
  }

  function gonder(e: FormEvent) {
    e.preventDefault();
    if (!metin.trim()) {
      setHata(true);
      return;
    }
    onKaydet(metin.trim(), ornek.trim());
    setDuzenleniyor(false);
  }

  return (
    <li
      id={domId}
      tabIndex={-1}
      onMouseEnter={() => onUzerinde?.(true)}
      onMouseLeave={() => onUzerinde?.(false)}
      className={cn(
        "scroll-my-28 rounded-control border bg-beyaz p-3 text-[16px]",
        secili
          ? "border-kabuk ring-2 ring-kabuk"
          : karsiligiUzerinde
            ? "border-kabuk"
            : "border-cizgi",
      )}
    >
      <TurRozeti tur={yorum.tur} no={no} />
      {duzenleniyor ? (
        <form onSubmit={gonder} noValidate className="mt-2 flex flex-col gap-2">
          <div className="flex flex-col gap-1">
            <label htmlFor={`${kimlik}-yorum`} className="text-[15px] font-medium">
              Yorum
            </label>
            <BuyuyenMetin
              id={`${kimlik}-yorum`}
              rows={2}
              maxLength={1200}
              value={metin}
              aria-invalid={hata ? true : undefined}
              aria-describedby={`${kimlik}-hata`}
              onChange={(e) => {
                setMetin(e.target.value);
                setHata(false);
              }}
            />
            <AlanHatasi id={`${kimlik}-hata`}>
              {hata ? "Yorum boş olamaz. Yorumu yazıp yeniden kaydedin." : null}
            </AlanHatasi>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor={`${kimlik}-ornek`} className="text-[15px] font-medium">
              Örnek <span className="font-normal text-ikincil">(isteğe bağlı)</span>
            </label>
            <BuyuyenMetin
              id={`${kimlik}-ornek`}
              rows={1}
              maxLength={1200}
              value={ornek}
              onChange={(e) => setOrnek(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="secondary">
              Kaydet
            </Button>
            <Button type="button" variant="outline" onClick={() => setDuzenleniyor(false)}>
              Vazgeç
            </Button>
          </div>
        </form>
      ) : (
        <>
          <p className="mt-1.5">{yorum.yorum}</p>
          {yorum.ornek ? (
            <p className="mt-1.5">
              <span className="font-medium">Örnek: </span>
              {yorum.ornek}
            </p>
          ) : null}
          <div className="mt-1 flex flex-wrap gap-x-4">
            {onMetindeGoster ? (
              <Button
                variant="link"
                className="px-0 text-[15px]"
                aria-label={`${no}. yorumu metinde göster`}
                onClick={onMetindeGoster}
              >
                <LocateFixed strokeWidth={1.75} aria-hidden />
                Metinde göster
              </Button>
            ) : null}
            <Button
              variant="link"
              className="px-0 text-[15px]"
              aria-label={`${no}. yorumu düzenle`}
              onClick={ac}
            >
              <Pencil strokeWidth={1.75} aria-hidden />
              Düzenle
            </Button>
            <Button
              variant="link"
              className="px-0 text-[15px]"
              aria-label={`${no}. yorumu kaldır`}
              onClick={onKaldir}
            >
              <X strokeWidth={1.75} aria-hidden />
              Kaldır
            </Button>
          </div>
        </>
      )}
    </li>
  );
}

/** A criterion's one-sentence reason, editable in place. */
export function Gerekce({
  ad,
  deger,
  onKaydet,
}: {
  ad: string;
  deger: string;
  onKaydet: (deger: string) => void;
}) {
  const kimlik = useId();
  const [duzenleniyor, setDuzenleniyor] = useState(false);
  const [metin, setMetin] = useState("");
  const [hata, setHata] = useState(false);

  if (!duzenleniyor) {
    return (
      <div className="flex flex-1 flex-col">
        <p className="mt-1.5 text-[16px]">{deger}</p>
        <div className="mt-auto pt-3">
          <Button
            variant="link"
            className="px-0 text-[15px]"
            aria-label={`Gerekçeyi düzenle: ${ad}`}
            onClick={() => {
              setMetin(deger);
              setHata(false);
              setDuzenleniyor(true);
            }}
          >
            <Pencil strokeWidth={1.75} aria-hidden />
            Gerekçeyi düzenle
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      noValidate
      className="mt-1.5 flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!metin.trim()) {
          setHata(true);
          return;
        }
        onKaydet(metin.trim());
        setDuzenleniyor(false);
      }}
    >
      <label htmlFor={`${kimlik}-gerekce`} className="sr-only">
        Gerekçe: {ad}
      </label>
      <BuyuyenMetin
        id={`${kimlik}-gerekce`}
        rows={2}
        maxLength={1200}
        value={metin}
        aria-invalid={hata ? true : undefined}
        aria-describedby={`${kimlik}-hata`}
        onChange={(e) => {
          setMetin(e.target.value);
          setHata(false);
        }}
      />
      <AlanHatasi id={`${kimlik}-hata`}>
        {hata ? "Gerekçe boş olamaz. Gerekçeyi yazıp yeniden kaydedin." : null}
      </AlanHatasi>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="secondary">
          Kaydet
        </Button>
        <Button type="button" variant="outline" onClick={() => setDuzenleniyor(false)}>
          Vazgeç
        </Button>
      </div>
    </form>
  );
}
