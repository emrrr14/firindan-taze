import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent, ReactNode } from "react";
import { z } from "zod";

import { DersGerekli } from "@/components/DersGerekli";
import { Firinda } from "@/components/Firinda";
import { HataKutusu } from "@/components/HataKutusu";
import { Kabuk } from "@/components/Kabuk";
import { Kirintilar } from "@/components/Kirintilar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useDers } from "@/lib/lesson-context";
import { ogrenciSohbeti } from "@/lib/ogrenci-sohbeti.functions";
import { SohbetYanitSema } from "@/lib/sohbet-schema";
import { useIstek } from "@/lib/use-istek";

const BASLIK = "Öğrenci sohbeti | Fırından Taze";
const ACIKLAMA = "Öğrenci sorar; cevap yerine ipucu alır.";

export const Route = createFileRoute("/sor")({
  head: () => ({
    meta: [
      { title: BASLIK },
      { name: "description", content: ACIKLAMA },
      { property: "og:title", content: BASLIK },
      { property: "og:description", content: ACIKLAMA },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SorSayfasi,
});

const ANAHTAR = "firindan-taze:sohbet";
const BASLANGICLAR = [
  "Bu konuyu kısaca anlatır mısın?",
  "Günlük hayattan bir örnek verir misin?",
  "Bana bir alıştırma sorusu sorar mısın?",
];
const IPUCU_METNI = "Bir ipucu daha verir misin?";

const SatirSema = z.discriminatedUnion("rol", [
  z.object({ rol: z.literal("ogrenci"), icerik: z.string().min(1).max(600) }),
  z.object({ rol: z.literal("asistan"), yanit: SohbetYanitSema }),
]);
type Satir = z.infer<typeof SatirSema>;

const KayitSema = z.object({
  sinif: z.number(),
  konu: z.string(),
  satirlar: z.array(SatirSema).max(200),
});

function sohbetOku(sinif: number, konu: string): Satir[] {
  try {
    const ham = window.sessionStorage.getItem(ANAHTAR);
    if (!ham) return [];
    const r = KayitSema.safeParse(JSON.parse(ham));
    // A conversation belongs to one lesson; a new class or topic starts fresh.
    if (!r.success || r.data.sinif !== sinif || r.data.konu !== konu) return [];
    return r.data.satirlar;
  } catch {
    return [];
  }
}

const CIP =
  "inline-flex min-h-11 cursor-pointer items-center rounded-full border border-cizgi bg-beyaz px-4 py-2 text-left text-[16px] text-kabuk transition-colors hover:bg-tereyagi disabled:cursor-not-allowed disabled:bg-hamur";

function AsistanBalonu({ children }: { children: ReactNode }) {
  return (
    <div className="grid max-w-[92%] grid-cols-[auto_minmax(0,1fr)] gap-2 sm:max-w-[85%]">
      <Kabuk dolu className="mt-3 size-6 text-cini" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

const ASISTAN_KUTU = "rounded-card border border-cizgi bg-beyaz px-4 py-3 text-[18px]";

function SorSayfasi() {
  const { ders, hazir } = useDers();
  const cagir = useServerFn(ogrenciSohbeti);
  const { mesgul, hata, calistir, hatayiTemizle } = useIstek(cagir);

  const [satirlar, setSatirlar] = useState<Satir[]>([]);
  const [okunan, setOkunan] = useState<string | null>(null);
  const [taslak, setTaslak] = useState("");
  const satirRef = useRef<Satir[]>([]);
  satirRef.current = satirlar;
  const sonRef = useRef<HTMLDivElement>(null);
  const kimlik = useId();

  const sinif = ders?.sinif;
  const konu = ders?.konu;
  const dersAnahtari = sinif !== undefined && konu !== undefined ? `${sinif}|${konu}` : null;

  useEffect(() => {
    if (sinif === undefined || konu === undefined) return;
    setSatirlar(sohbetOku(sinif, konu));
    setOkunan(`${sinif}|${konu}`);
  }, [sinif, konu]);

  const okundu = dersAnahtari !== null && okunan === dersAnahtari;

  useEffect(() => {
    if (!okundu || sinif === undefined || konu === undefined) return;
    try {
      if (satirlar.length > 0) {
        window.sessionStorage.setItem(ANAHTAR, JSON.stringify({ sinif, konu, satirlar }));
      } else {
        window.sessionStorage.removeItem(ANAHTAR);
      }
    } catch {
      // Storage blocked: the conversation stays for this page only.
    }
  }, [satirlar, okundu, sinif, konu]);

  useEffect(() => {
    if (satirlar.length > 0 || mesgul) sonRef.current?.scrollIntoView({ block: "nearest" });
  }, [satirlar.length, mesgul, hata]);

  async function yanitIste(liste: Satir[]) {
    if (sinif === undefined || konu === undefined) return;
    const veri = await calistir({
      sinif,
      konu,
      mesajlar: liste
        .slice(-12)
        .map((s) =>
          s.rol === "ogrenci"
            ? { rol: "ogrenci" as const, icerik: s.icerik }
            : { rol: "asistan" as const, icerik: s.yanit.yanit },
        ),
    });
    if (veri) setSatirlar((onceki) => [...onceki, { rol: "asistan", yanit: veri }]);
  }

  function gonder(metin: string) {
    const temiz = metin.trim().slice(0, 600);
    if (!temiz || mesgul || !okundu) return;
    const liste: Satir[] = [...satirRef.current, { rol: "ogrenci", icerik: temiz }];
    setSatirlar(liste);
    setTaslak("");
    void yanitIste(liste);
  }

  function formGonder(e: FormEvent) {
    e.preventDefault();
    gonder(taslak);
  }

  function tusBasildi(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      gonder(taslak);
    }
  }

  const sonSira = satirlar.length - 1;
  const bekleniyor = mesgul && hata !== "timeout";

  return (
    <div className="max-w-[760px]">
      <p className="text-[15px] text-karamel">Öğrenci için</p>
      <h1 className="text-[28px] md:text-[32px]">Soru sor</h1>

      {!hazir ? (
        <div aria-hidden="true" className="mt-2 min-h-[420px]" />
      ) : !ders ? (
        <DersGerekli />
      ) : (
        <>
          <p className="mt-1">
            {ders.sinif}. sınıf, {ders.konu}
          </p>
          <p className="mt-4 rounded-control bg-tereyagi px-4 py-3">
            Alıştırma sorularında cevabı ben söylemem; ipuçlarıyla birlikte buluruz.
          </p>

          <div
            role="log"
            aria-label="Sohbet"
            aria-live="polite"
            className="mt-6 flex min-h-[120px] flex-col gap-4"
          >
            {okundu && satirlar.length === 0 ? (
              <ul className="flex flex-col items-start gap-2">
                {BASLANGICLAR.map((b) => (
                  <li key={b}>
                    <button type="button" className={CIP} disabled={mesgul} onClick={() => gonder(b)}>
                      {b}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}

            {satirlar.map((s, i) =>
              s.rol === "ogrenci" ? (
                <div key={i} className="flex justify-end">
                  <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-card bg-tereyagi px-4 py-3 text-[18px]">
                    <span className="sr-only">Sen: </span>
                    {s.icerik}
                  </p>
                </div>
              ) : (
                <AsistanBalonu key={i}>
                  <div className={ASISTAN_KUTU}>
                    <span className="sr-only">Çalışma arkadaşın: </span>
                    {s.yanit.yanit.split(/\n+/).map((p, k) => (
                      <p key={k} className={k > 0 ? "mt-2" : undefined}>
                        {p}
                      </p>
                    ))}
                  </div>
                  {s.yanit.alistirma ? (
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
                      <span className="inline-flex items-center gap-2 text-[15px] font-semibold text-karamel">
                        <Kirintilar dolu={s.yanit.ipucu_duzeyi} toplam={3} />
                        İpucu {s.yanit.ipucu_duzeyi}/3
                      </span>
                      {i !== sonSira ? null : s.yanit.ipucu_duzeyi >= 3 ? (
                        <span className="text-[16px]">Şimdi sen dene: cevabını yaz.</span>
                      ) : (
                        <Button
                          variant="secondary"
                          disabled={mesgul}
                          onClick={() => gonder(IPUCU_METNI)}
                        >
                          Bir ipucu daha
                        </Button>
                      )}
                    </div>
                  ) : i === sonSira && s.yanit.oneriler.length > 0 ? (
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {s.yanit.oneriler.map((o) => (
                        <li key={o}>
                          <button
                            type="button"
                            className={CIP}
                            disabled={mesgul}
                            onClick={() => gonder(o)}
                          >
                            {o}
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </AsistanBalonu>
              ),
            )}

            {bekleniyor ? (
              <AsistanBalonu>
                <div className={ASISTAN_KUTU}>
                  <Firinda />
                </div>
              </AsistanBalonu>
            ) : null}

            <HataKutusu
              hata={hata}
              mesgul={mesgul}
              onYeniden={() => void yanitIste(satirRef.current)}
            />
            <div ref={sonRef} />
          </div>

          <form onSubmit={formGonder} className="mt-6 flex flex-col gap-2">
            <label htmlFor={`${kimlik}-soru`} className="font-semibold">
              Sorun
            </label>
            <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
              <Textarea
                id={`${kimlik}-soru`}
                rows={2}
                maxLength={600}
                value={taslak}
                placeholder="Sorunu buraya yaz"
                aria-describedby={`${kimlik}-uyari`}
                className="text-[17px]"
                onChange={(e) => setTaslak(e.target.value)}
                onKeyDown={tusBasildi}
              />
              <Button type="submit" disabled={mesgul || !okundu}>
                Gönder
              </Button>
            </div>
            <p id={`${kimlik}-uyari`} className="text-[15px] text-karamel">
              Adını, okulunu ya da telefonunu yazma.
            </p>
          </form>

          {satirlar.length > 0 ? (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="link" className="mt-2 px-0" disabled={mesgul}>
                  Yeni sohbet
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Bu sohbet silinsin mi?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Yeni sohbet için buradaki mesajlar silinir.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Vazgeç</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => {
                      setSatirlar([]);
                      hatayiTemizle();
                    }}
                  >
                    Sohbeti sil
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          ) : null}
        </>
      )}
    </div>
  );
}
