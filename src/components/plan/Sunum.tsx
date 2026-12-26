import * as Dialog from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, Pencil, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { KeyboardEvent } from "react";

import { Kurabiye } from "@/components/Kurabiye";
import { SlaytYuzu } from "@/components/plan/SlaytYuzu";
import { Button } from "@/components/ui/button";
import { cizimNotlari, type OnayDurumu } from "@/lib/plan-blocks";
import { BLOK_IDLERI, type Plan } from "@/lib/plan-schema";

/**
 * The plan's slides, one at a time, for the classroom screen. A layer over the whole
 * window; real fullscreen is asked for by the button that opens it and is optional.
 */
export function Sunum({
  plan,
  onay,
  acik,
  onKapat,
  onOdakDonsun,
}: {
  plan: Plan;
  onay: OnayDurumu;
  acik: boolean;
  onKapat: () => void;
  /** Puts the focus back on the button that opened the presentation. */
  onOdakDonsun: () => void;
}) {
  const [sira, setSira] = useState(0);
  const [notlar, setNotlar] = useState(false);
  const toplam = plan.slaytlar.length;

  useEffect(() => {
    if (acik) {
      setSira(0);
      setNotlar(false);
    }
  }, [acik]);

  useEffect(() => {
    if (!acik) return;
    // Browsers can consume Escape when leaving native fullscreen, before Radix sees it.
    const tamEkranDegisti = () => {
      if (!document.fullscreenElement) onKapat();
    };
    document.addEventListener("fullscreenchange", tamEkranDegisti);
    return () => document.removeEventListener("fullscreenchange", tamEkranDegisti);
  }, [acik, onKapat]);

  const slayt = plan.slaytlar[sira];
  const blokId = BLOK_IDLERI[sira + 2];
  const onayli = blokId ? onay[blokId] : false;
  const git = (n: number) => setSira(Math.min(toplam - 1, Math.max(0, n)));

  function tus(e: KeyboardEvent) {
    const dugmede = (e.target as HTMLElement).closest("button") !== null;
    if (e.key === "ArrowRight" || e.key === "PageDown" || (e.key === " " && !dugmede)) {
      e.preventDefault();
      git(sira + 1);
    } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
      e.preventDefault();
      git(sira - 1);
    } else if (e.key === "Home") {
      e.preventDefault();
      git(0);
    } else if (e.key === "End") {
      e.preventDefault();
      git(toplam - 1);
    }
  }

  return (
    <Dialog.Root
      open={acik}
      onOpenChange={(a) => {
        if (!a) onKapat();
      }}
    >
      <Dialog.Portal>
        {/* The overlay is what locks the page behind: no scrolling, no page scrollbar. */}
        <Dialog.Overlay className="yazdirma-gizle fixed inset-0 z-50 bg-krem" />
        <Dialog.Content
          aria-describedby={undefined}
          onKeyDown={tus}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            onOdakDonsun();
          }}
          className="yazdirma-gizle fixed inset-0 z-50 flex flex-col bg-[#e9e3db] text-kabuk outline-hidden"
        >
          <Dialog.Title className="sr-only">Sunum</Dialog.Title>
          <p aria-live="polite" className="sr-only">
            {slayt ? `Slayt ${sira + 1} / ${toplam}: ${slayt.baslik}` : ""}
          </p>

          <div className="flex items-center justify-between gap-3 bg-beyaz px-4 py-1.5 sm:px-8">
            <p className="flex items-center gap-3 text-[17px] font-medium tabular-nums">
              <span className="flex items-center gap-1" aria-hidden="true">
                {plan.slaytlar.map((_, i) => (
                  <Kurabiye key={i} ince boyut={20} durum={i <= sira ? "pisti" : "bos"} />
                ))}
              </span>
              {onayli ? null : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-karamel bg-beyaz px-2.5 py-0.5 text-[14px] font-medium text-karamel">
                  <Pencil className="size-4" strokeWidth={1.75} aria-hidden />
                  Taslak
                </span>
              )}
            </p>
            <Dialog.Close asChild>
              <Button variant="outline" className="min-h-11">
                <X strokeWidth={1.75} aria-hidden />
                Kapat
              </Button>
            </Dialog.Close>
          </div>

          <div className="sahne">
            {slayt ? (
              <SlaytYuzu key={sira} slayt={slayt} sira={sira} toplam={toplam} sunumda />
            ) : null}
          </div>

          {notlar && slayt ? (
            <div className="belir max-h-[32vh] overflow-y-auto border-t border-cizgi bg-beyaz px-4 py-3 text-[16.5px] sm:px-8">
              {slayt.sureDk ? (
                <p>
                  <span className="font-medium text-ikincil">Süre: </span>
                  {slayt.sureDk} dk
                </p>
              ) : null}
              {cizimNotlari(slayt, sira)
                .filter((n) => !n.startsWith("Çizim:"))
                .map((n) => (
                  <p key={n} className="mt-1">
                    {n}
                  </p>
                ))}
              {slayt.ogretmenNotu ? (
                <p className="mt-1">
                  <span className="font-medium text-ikincil">Öğretmen notu: </span>
                  {slayt.ogretmenNotu}
                </p>
              ) : null}
            </div>
          ) : null}

          {/*
            Previous / Next sit in the middle. The bottom right corner (about 11rem by 3rem)
            holds nothing to click: on the published site a badge can cover it.
          */}
          <div className="flex flex-col gap-1 border-t border-cizgi bg-beyaz px-4 py-1.5 sm:grid sm:grid-cols-[minmax(11rem,1fr)_auto_minmax(11rem,1fr)] sm:items-center sm:px-8">
            <div className="flex items-center justify-center gap-2 sm:order-2">
              <Button
                variant="outline"
                className="min-h-11"
                disabled={sira === 0}
                onClick={() => git(sira - 1)}
              >
                <ChevronLeft strokeWidth={1.75} aria-hidden />
                Önceki
              </Button>
              <Button
                variant="outline"
                className="min-h-11"
                disabled={sira === toplam - 1}
                onClick={() => git(sira + 1)}
              >
                Sonraki
                <ChevronRight strokeWidth={1.75} aria-hidden />
              </Button>
            </div>
            <div className="flex min-h-12 items-center pr-[11rem] sm:order-1 sm:pr-0">
              <Button
                variant="ghost"
                className="min-h-11 whitespace-nowrap px-2"
                aria-pressed={notlar}
                onClick={() => setNotlar((n) => !n)}
              >
                {notlar ? "Notları gizle" : "Notları göster"}
              </Button>
            </div>
            <div aria-hidden="true" className="hidden sm:order-3 sm:block" />
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
