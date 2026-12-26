import * as Dialog from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, Pencil, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";

import { Kurabiye } from "@/components/Kurabiye";
import { SlaytYuzu } from "@/components/plan/SlaytYuzu";
import { AdimAraclari, UygulamaAraclari } from "@/components/plan/SunumAraclari";
import { RehberGorseli } from "@/components/RehberGorseli";
import { Button } from "@/components/ui/button";
import { cizimNotlari, type OnayDurumu } from "@/lib/plan-blocks";
import { COZULMUS, type CizimDurumu } from "@/lib/cizim-durum";
import { cizimAciklamasi } from "@/lib/cizim-hesap";
import { BLOK_IDLERI, type Plan } from "@/lib/plan-schema";
import { slaytDuzeni } from "@/lib/slayt-duzeni";
import { cevapDurumu, sunumAdimlari, sunumBaslangici } from "@/lib/sunum-adimlari";
import { useRehber } from "@/lib/use-rehber";

/** What is open on the slide in front of the class. Never saved. */
type Ekran = { durum: CizimDurumu; gecmis: CizimDurumu[]; ipucu: boolean; cevap: boolean };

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
  // Null: as the slide opens. Going to another slide or starting again closes everything.
  const [ekran, setEkran] = useState<Ekran | null>(null);
  const [rehberde, setRehberde] = useState(false);
  const rehber = useRehber();
  const toplam = plan.slaytlar.length;
  const icerik = useRef<HTMLDivElement>(null);

  // Escape, the button and the end of native fullscreen all come here, often two of them for
  // one key press: the first closes, the rest find it closed.
  const kapandi = useRef(false);
  const onKapatSon = useRef(onKapat);
  useEffect(() => {
    onKapatSon.current = onKapat;
  });
  const kapat = useCallback(() => {
    if (kapandi.current) return;
    kapandi.current = true;
    onKapatSon.current();
  }, []);

  useEffect(() => {
    if (acik) {
      kapandi.current = false;
      setSira(0);
      setNotlar(false);
      setEkran(null);
      setRehberde(false);
    }
  }, [acik]);

  useEffect(() => {
    if (!acik) return;
    // Browsers can consume Escape when leaving native fullscreen, before Radix sees it.
    const tamEkranDegisti = () => {
      if (!document.fullscreenElement) kapat();
    };
    document.addEventListener("fullscreenchange", tamEkranDegisti);
    return () => document.removeEventListener("fullscreenchange", tamEkranDegisti);
  }, [acik, kapat]);

  // A button that switches itself off ("Sonraki" on the last slide) or leaves with its slide
  // takes the focus along, and the browser then drops the keys: they go back to the show.
  useEffect(() => {
    if (!acik) return;
    const odak = document.activeElement;
    if (!odak || odak === document.body || odak.matches(":disabled")) {
      icerik.current?.focus({ preventScroll: true });
    }
  }, [acik, sira, ekran]);

  const slayt = plan.slaytlar[sira];
  const blokId = BLOK_IDLERI[sira + 2];
  const onayli = blokId ? onay[blokId] : false;
  const git = (n: number) => {
    const yeni = Math.min(toplam - 1, Math.max(0, n));
    if (yeni === sira) return;
    setSira(yeni);
    setEkran(null);
  };

  const duzen = slayt ? slaytDuzeni(slayt, sira, plan.slaytlar) : null;
  const ilk: Ekran = {
    durum: duzen ? sunumBaslangici(duzen) : COZULMUS,
    gecmis: [],
    ipucu: false,
    cevap: false,
  };
  const simdi = ekran ?? ilk;
  const adimlar = duzen ? sunumAdimlari(duzen, simdi.durum) : [];
  const uygulama = duzen?.tur === "uygulama";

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
        if (!a) kapat();
      }}
    >
      <Dialog.Portal>
        {/* The overlay is what locks the page behind: no scrolling, no page scrollbar. */}
        <Dialog.Overlay className="yazdirma-gizle fixed inset-0 z-50 bg-krem" />
        <Dialog.Content
          ref={icerik}
          aria-describedby={undefined}
          onKeyDown={tus}
          onEscapeKeyDown={(e) => {
            // Closed here once; without this Radix would report the same key a second time.
            e.preventDefault();
            kapat();
          }}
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

          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 bg-beyaz px-4 py-1.5 sm:px-8">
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
            {adimlar.length > 0 || uygulama ? (
              <div
                role="group"
                aria-label={uygulama ? "Uygulama araçları" : "Örnek adımları"}
                className="order-last flex w-full flex-wrap items-center justify-center gap-1.5 lg:order-none lg:w-auto"
              >
                {uygulama && duzen ? (
                  <UygulamaAraclari
                    key={sira}
                    ipucuVar={duzen.ipucu !== null}
                    cevapVar={duzen.cevapVar}
                    ipucuAcik={simdi.ipucu}
                    cevapAcik={simdi.cevap}
                    onIpucu={() => setEkran({ ...simdi, ipucu: !simdi.ipucu })}
                    onCevap={() =>
                      setEkran({
                        ...simdi,
                        cevap: !simdi.cevap,
                        durum: cevapDurumu(!simdi.cevap),
                      })
                    }
                  />
                ) : (
                  <AdimAraclari
                    adimlar={adimlar}
                    gecmisVar={simdi.gecmis.length > 0}
                    onAdim={(a) =>
                      setEkran({
                        ...simdi,
                        durum: a.uygula(simdi.durum),
                        gecmis: [...simdi.gecmis, simdi.durum],
                      })
                    }
                    onGeriAl={() => {
                      const once = simdi.gecmis[simdi.gecmis.length - 1];
                      if (once) {
                        setEkran({ ...simdi, durum: once, gecmis: simdi.gecmis.slice(0, -1) });
                      }
                    }}
                    onSifirla={() => setEkran(null)}
                  />
                )}
              </div>
            ) : null}
            {/* What a click opened, said once for those who do not see it. */}
            <p aria-live="polite" className="sr-only">
              {ekran && duzen
                ? [
                    ...duzen.cizimler.map((c) => cizimAciklamasi(c, simdi.durum)),
                    simdi.ipucu ? (duzen.ipucu ?? "") : "",
                    simdi.cevap ? duzen.cevaplar.join(" ") : "",
                  ].join(" ")
                : ""}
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
              <SlaytYuzu
                key={sira}
                slayt={slayt}
                sira={sira}
                toplam={toplam}
                ders={plan.slaytlar}
                sunumda
                durum={simdi.durum}
                ipucuAcik={simdi.ipucu}
                cevapAcik={simdi.cevap}
              />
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
              {cizimNotlari(slayt, sira, plan.slaytlar)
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
              {/* Off at every start, and not offered to a teacher who hid the guide. */}
              {rehber.gorunur ? (
                <Button
                  variant="ghost"
                  className="min-h-11 whitespace-nowrap px-2"
                  aria-pressed={rehberde}
                  onClick={() => setRehberde((r) => !r)}
                >
                  {rehberde ? "Rehberi gizle" : "Rehberi göster"}
                </Button>
              ) : null}
              {rehberde && rehber.gorunur ? (
                <RehberGorseli durgun poz="selam" className="ml-2 w-9 max-sm:hidden" />
              ) : null}
            </div>
            <div aria-hidden="true" className="hidden sm:order-3 sm:block" />
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
