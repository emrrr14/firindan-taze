import * as Dialog from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, Pencil, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { KeyboardEvent } from "react";

import { Button } from "@/components/ui/button";
import type { OnayDurumu } from "@/lib/plan-blocks";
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
          className="yazdirma-gizle fixed inset-0 z-50 flex flex-col bg-krem text-kabuk outline-hidden"
        >
          <Dialog.Title className="sr-only">Sunum</Dialog.Title>
          <p aria-live="polite" className="sr-only">
            {slayt ? `Slayt ${sira + 1} / ${toplam}: ${slayt.baslik}` : ""}
          </p>

          <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-8">
            <p className="flex items-center gap-3 text-[18px] font-medium tabular-nums">
              <span aria-hidden="true">
                {sira + 1} / {toplam}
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

          <div className="flex min-h-0 flex-1 flex-col justify-center overflow-y-auto px-5 py-4 sm:px-[6vw]">
            {slayt ? (
              <div className="mx-auto w-full max-w-[1400px]">
                <h2 className="break-words font-display text-[clamp(30px,6vw,84px)] font-semibold leading-[1.1]">
                  {slayt.baslik}
                </h2>
                <ul className="mt-[clamp(16px,3vw,48px)] list-disc space-y-[clamp(8px,1.4vw,24px)] pl-[1.2em] text-[clamp(21px,3.3vw,46px)] leading-[1.3]">
                  {slayt.maddeler.map((m, i) => (
                    <li key={i} className="break-words">
                      {m}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>

          {notlar && slayt ? (
            <div className="max-h-[32vh] overflow-y-auto border-t border-cizgi bg-beyaz px-4 py-3 text-[16.5px] sm:px-8">
              {slayt.sureDk ? (
                <p>
                  <span className="font-medium text-ikincil">Süre: </span>
                  {slayt.sureDk} dk
                </p>
              ) : null}
              <p className={slayt.sureDk ? "mt-1" : undefined}>
                <span className="font-medium text-ikincil">Görsel önerisi: </span>
                {slayt.gorsel}
              </p>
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
          <div className="flex flex-col gap-2 border-t border-cizgi px-4 py-3 sm:grid sm:grid-cols-[minmax(11rem,1fr)_auto_minmax(11rem,1fr)] sm:items-center sm:px-8">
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
