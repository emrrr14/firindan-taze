import { Check, MoreHorizontal, Pencil, RefreshCw, Trash2, Undo2 } from "lucide-react";
import { useId, useState } from "react";
import type { FormEvent, ReactNode } from "react";

import { AlanHatasi } from "@/components/AlanHatasi";
import { BuyuyenMetin } from "@/components/BuyuyenMetin";
import { Firinda } from "@/components/Firinda";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Alan } from "@/lib/plan-blocks";
import { dakikaOku } from "@/lib/sure";
import { cn } from "@/lib/utils";

export function Blok({
  baslik,
  kisaAd,
  onayli,
  uretiliyor,
  kilitli,
  duzenleniyor,
  alanlar,
  onDuzenle,
  onKaydet,
  onVazgec,
  onOnayla,
  onOnayiGeriAl,
  onYeniden,
  onCikar,
  onUretimiBirak,
  children,
}: {
  baslik: string;
  /** The block's name without the slide title, for the loading message. */
  kisaAd: string;
  onayli: boolean;
  /** This block is being regenerated right now. */
  uretiliyor: boolean;
  /** Ends the wait for the regeneration; the section stays as it was. */
  onUretimiBirak?: () => void;
  /** Some request is running, so actions that start another are off. */
  kilitli: boolean;
  duzenleniyor: boolean;
  alanlar: Alan[];
  onDuzenle: () => void;
  onKaydet: (degerler: string[]) => void;
  onVazgec: () => void;
  onOnayla: () => void;
  onOnayiGeriAl: () => void;
  /** Regenerates the block; a section the teacher added has no such action. */
  onYeniden?: () => void;
  /** Takes an added section out of the plan. */
  onCikar?: () => void;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={baslik}
      className={cn(
        "blok rounded-card border p-4 transition-colors duration-200 sm:p-5",
        onayli ? "border-solid border-bal bg-beyaz" : "border-dashed border-karamel bg-hamur",
      )}
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <h3 className="text-[19px]">
          {baslik}
          {onayli ? null : (
            <span className="hidden font-sans font-normal print:inline"> (taslak)</span>
          )}
        </h3>
        <span
          className={cn(
            "yazdirma-gizle inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[14px] font-medium",
            onayli ? "border-bal bg-beyaz text-kabuk" : "border-karamel bg-beyaz text-karamel",
          )}
        >
          {onayli ? (
            <Check className="size-4" strokeWidth={1.75} aria-hidden />
          ) : (
            <Pencil className="size-4" strokeWidth={1.75} aria-hidden />
          )}
          {onayli ? "Onaylandı" : "Taslak"}
        </span>
      </div>

      {uretiliyor ? (
        <Firinda
          mesaj={`${kisaAd} yeniden hazırlanıyor…`}
          className="py-6"
          {...(onUretimiBirak ? { onVazgec: onUretimiBirak } : {})}
        />
      ) : duzenleniyor ? (
        <Duzenleyici alanlar={alanlar} onKaydet={onKaydet} onVazgec={onVazgec} />
      ) : (
        <>
          <div className="mt-3 max-w-[70ch]">{children}</div>
          <div className="yazdirma-gizle mt-4 flex flex-wrap items-center gap-2">
            {onayli ? null : (
              <Button variant="secondary" onClick={onOnayla}>
                <Check strokeWidth={1.75} aria-hidden />
                Onayla
              </Button>
            )}
            <Button variant="outline" onClick={onDuzenle}>
              <Pencil strokeWidth={1.75} aria-hidden />
              Düzenle
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label={`Diğer işlemler: ${baslik}`}>
                  <MoreHorizontal strokeWidth={1.75} aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                {onYeniden ? (
                  <DropdownMenuItem disabled={kilitli} onSelect={onYeniden}>
                    <RefreshCw strokeWidth={1.75} aria-hidden />
                    Yeniden üret
                  </DropdownMenuItem>
                ) : null}
                {onCikar ? (
                  <DropdownMenuItem onSelect={onCikar}>
                    <Trash2 strokeWidth={1.75} aria-hidden />
                    Plandan çıkar
                  </DropdownMenuItem>
                ) : null}
                {onayli ? (
                  <DropdownMenuItem onSelect={onOnayiGeriAl}>
                    <Undo2 strokeWidth={1.75} aria-hidden />
                    Onayı geri al
                  </DropdownMenuItem>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </>
      )}
    </section>
  );
}

function Duzenleyici({
  alanlar,
  onKaydet,
  onVazgec,
}: {
  alanlar: Alan[];
  onKaydet: (degerler: string[]) => void;
  onVazgec: () => void;
}) {
  const kimlik = useId();
  const [degerler, setDegerler] = useState(() => alanlar.map((a) => a.deger));
  const [hata, setHata] = useState(false);

  const bos = (i: number) => (degerler[i] ?? "").trim().length === 0;
  // A minutes field must hold a whole number within its limit.
  const sureHatali = (i: number) => {
    const enCok = alanlar[i]?.dakika;
    return enCok !== undefined && dakikaOku(degerler[i] ?? "", enCok) === null;
  };
  const bosVar = alanlar.some((_, i) => bos(i));
  const hataliSure = alanlar.findIndex((_, i) => !bos(i) && sureHatali(i));

  function gonder(e: FormEvent) {
    e.preventDefault();
    if (bosVar || hataliSure !== -1) {
      setHata(true);
      return;
    }
    onKaydet(degerler);
  }

  return (
    <form onSubmit={gonder} noValidate className="mt-3 flex max-w-[70ch] flex-col gap-3">
      {alanlar.map((a, i) => (
        <div key={a.etiket} className="flex flex-col gap-1">
          <label htmlFor={`${kimlik}-${i}`} className="text-[15px] font-medium">
            {a.etiket}
          </label>
          {a.dakika !== undefined ? (
            <Input
              id={`${kimlik}-${i}`}
              inputMode="numeric"
              autoComplete="off"
              maxLength={3}
              className="w-24"
              value={degerler[i] ?? ""}
              aria-invalid={hata && (bos(i) || sureHatali(i)) ? true : undefined}
              aria-describedby={hata ? `${kimlik}-hata` : undefined}
              onChange={(e) => {
                const v = e.target.value;
                setDegerler((d) => d.map((x, k) => (k === i ? v : x)));
              }}
            />
          ) : (
            <BuyuyenMetin
              id={`${kimlik}-${i}`}
              rows={1}
              maxLength={600}
              value={degerler[i] ?? ""}
              aria-invalid={hata && bos(i) ? true : undefined}
              aria-describedby={hata ? `${kimlik}-hata` : undefined}
              onChange={(e) => {
                const v = e.target.value;
                setDegerler((d) => d.map((x, k) => (k === i ? v : x)));
              }}
            />
          )}
        </div>
      ))}
      <AlanHatasi id={`${kimlik}-hata`}>
        {!hata
          ? null
          : bosVar
            ? "Boş alan kaldı. Her alanı doldurup yeniden kaydedin."
            : hataliSure !== -1
              ? `Süre 1 ile ${alanlar[hataliSure]?.dakika ?? 0} arasında tam dakika olmalıdır.`
              : null}
      </AlanHatasi>
      <div className="flex flex-wrap gap-2">
        <Button type="submit">Kaydet</Button>
        <Button type="button" variant="outline" onClick={onVazgec}>
          Vazgeç
        </Button>
      </div>
    </form>
  );
}
