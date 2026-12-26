import {
  Check,
  ChartNoAxesColumn,
  ImageOff,
  MoreHorizontal,
  Pencil,
  RefreshCw,
  SearchCheck,
  Trash2,
  Undo2,
} from "lucide-react";
import { useEffect, useId, useState } from "react";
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
import { cizimOku } from "@/lib/cizim-metin";
import type { Alan } from "@/lib/plan-blocks";
import type { Uyari } from "@/lib/plan-denetim";
import { dakikaOku } from "@/lib/sure";
import { cn } from "@/lib/utils";

export function Blok({
  domId,
  baslik,
  gorunenBaslik,
  uyarilar = [],
  uyariEki,
  rehber,
  uretimRehberi,
  altNot,
  onCizimKaldir,
  onOtomatikGorsel,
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
  /** Anchor for the section navigation. */
  domId?: string;
  baslik: string;
  /** A shorter heading, when the content shows the rest itself (a slide's title). */
  gorunenBaslik?: string;
  /** What the check found in this section; shown until the teacher approves it. */
  uyarilar?: Uyari[];
  /** What a note offers under its own text, such as an example. */
  uyariEki?: (u: Uyari) => ReactNode;
  /** The guide's suggestion, right under the notes. */
  rehber?: ReactNode;
  /** The guide beside the loader while the section is written again. */
  uretimRehberi?: ReactNode;
  /** A line after the actions: what the teacher has just finished. */
  altNot?: ReactNode;
  /** Takes the picture off a slide, or goes back to the one made from its content. */
  onCizimKaldir?: () => void;
  onOtomatikGorsel?: () => void;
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
      id={domId}
      // Focus can be brought here from a note or the guide.
      tabIndex={-1}
      aria-label={baslik}
      className={cn(
        "blok scroll-mt-24 rounded-card border bg-beyaz p-4 transition-colors duration-300 sm:p-5",
        onayli ? "border-solid border-bal" : "border-dashed border-karamel",
      )}
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <h3 className="text-[20px]">
          {gorunenBaslik ?? baslik}
          {onayli ? null : (
            <span className="hidden font-sans font-normal print:inline"> (taslak)</span>
          )}
        </h3>
        <span
          className={cn(
            "yazdirma-gizle inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[14px] font-medium",
            onayli ? "border-bal bg-tereyagi text-kabuk" : "border-karamel bg-hamur text-karamel",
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
        <div className="flex min-h-24 items-center gap-4 py-2">
          {uretimRehberi}
          <Firinda
            mesaj={`${kisaAd} yeniden hazırlanıyor…`}
            className="min-w-0"
            {...(onUretimiBirak ? { onVazgec: onUretimiBirak } : {})}
          />
        </div>
      ) : duzenleniyor ? (
        <Duzenleyici alanlar={alanlar} onKaydet={onKaydet} onVazgec={onVazgec} />
      ) : (
        <>
          {!onayli && uyarilar.length > 0 ? (
            <ul className="yazdirma-gizle mt-3 flex flex-col gap-2">
              {uyarilar.map((u) => (
                <li
                  key={u.kod}
                  className="grid grid-cols-[auto_minmax(0,1fr)] gap-2.5 rounded-control bg-yumusak px-3 py-2 text-[15px]"
                >
                  <SearchCheck
                    className="mt-0.5 size-5 text-baglanti"
                    strokeWidth={1.75}
                    aria-hidden
                  />
                  <div className="min-w-0 break-words">
                    <span className="font-medium">Kontrol edin: </span>
                    {u.mesaj}
                    {uyariEki?.(u)}
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
          {rehber ? <div className="mt-3">{rehber}</div> : null}
          <div className="mt-3">{children}</div>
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
                {onOtomatikGorsel ? (
                  <DropdownMenuItem onSelect={onOtomatikGorsel}>
                    <ChartNoAxesColumn strokeWidth={1.75} aria-hidden />
                    Otomatik görsele dön
                  </DropdownMenuItem>
                ) : null}
                {onCizimKaldir ? (
                  <DropdownMenuItem onSelect={onCizimKaldir}>
                    <ImageOff strokeWidth={1.75} aria-hidden />
                    Görseli kaldır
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
          {altNot}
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

  // Unsaved writing: the browser asks before the page is refreshed or closed.
  const degisti = degerler.some((d, i) => d !== alanlar[i]?.deger);
  useEffect(() => {
    if (!degisti) return;
    const sor = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", sor);
    return () => window.removeEventListener("beforeunload", sor);
  }, [degisti]);

  const bos = (i: number) => (degerler[i] ?? "").trim().length === 0;
  // A minutes field must hold a whole number within its limit.
  const sureHatali = (i: number) => {
    const enCok = alanlar[i]?.dakika;
    return enCok !== undefined && dakikaOku(degerler[i] ?? "", enCok) === null;
  };
  // A drawing's data must still be readable as the same kind of drawing.
  const cizimHatali = (i: number) => {
    const c = alanlar[i]?.cizim;
    return c !== undefined && cizimOku(degerler[i] ?? "", c) === null;
  };
  const bosVar = alanlar.some((_, i) => bos(i));
  const hataliSure = alanlar.findIndex((_, i) => !bos(i) && sureHatali(i));
  const hataliCizim = alanlar.some((_, i) => !bos(i) && cizimHatali(i));

  function gonder(e: FormEvent) {
    e.preventDefault();
    if (bosVar || hataliSure !== -1 || hataliCizim) {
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
              maxLength={a.cizim ? 1200 : 600}
              value={degerler[i] ?? ""}
              aria-invalid={hata && (bos(i) || cizimHatali(i)) ? true : undefined}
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
              : hataliCizim
                ? "Çizimin verisi okunamadı. Alanın adındaki biçimi kullanın; çizimi menüden kaldırabilirsiniz."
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
