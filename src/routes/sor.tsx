import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Heart, Lightbulb, SearchCheck, Send } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent, ReactNode } from "react";

import { AlanHatasi } from "@/components/AlanHatasi";
import { DersGerekli } from "@/components/DersGerekli";
import { Firinda } from "@/components/Firinda";
import { HataKutusu } from "@/components/HataKutusu";
import { IpucuYolu } from "@/components/IpucuYolu";
import { Kurabiye } from "@/components/Kurabiye";
import { RehberGorseli } from "@/components/RehberGorseli";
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
import { baslangicSorulari } from "@/lib/baslangic-sorulari";
import type { HataKodu } from "@/lib/hatalar";
import { kisiselVeriVar } from "@/lib/kisisel-veri";
import { dersAnahtari, dersSatiri, serbestMi, useDers } from "@/lib/lesson-context";
import { matematikYaz } from "@/lib/matematik-yazi";
import { ogrenciSohbeti } from "@/lib/ogrenci-sohbeti.functions";
import { sohbetPozu, type Poz } from "@/lib/rehber";
import { sinyalKaydet } from "@/lib/sinyaller";
import { SohbetKayitSema, yanitiEkle, type Satir } from "@/lib/sohbet-kayit";
import { useIstek } from "@/lib/use-istek";
import { useGecikmeli, useRehber } from "@/lib/use-rehber";
import { useOturumTaslagi } from "@/lib/use-taslak";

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
const TASLAK_ANAHTARI = "firindan-taze:sohbet-taslak";
const IPUCU_METNI = "Bir ipucu daha verir misin?";

function sohbetOku(anahtar: string): { satirlar: Satir[]; hata: HataKodu | null } {
  const bos = { satirlar: [], hata: null };
  try {
    const ham = window.sessionStorage.getItem(ANAHTAR);
    if (!ham) return bos;
    const r = SohbetKayitSema.safeParse(JSON.parse(ham));
    // A conversation belongs to one lesson; a new class, theme, outcome or topic starts fresh.
    if (!r.success || r.data.anahtar !== anahtar) return bos;
    return { satirlar: r.data.satirlar, hata: r.data.hata ?? null };
  } catch {
    return bos;
  }
}

const CIP =
  "inline-flex min-h-11 cursor-pointer items-center rounded-full border border-yumusak-cizgi bg-yumusak px-4 py-2 text-left text-[16px] text-kabuk transition-colors hover:bg-beyaz disabled:cursor-not-allowed disabled:border-cizgi disabled:bg-pasif";

const AVATAR = "w-11 sm:w-12";

/**
 * The assistant's side of the chat. The guide sits only beside the newest turn; the earlier
 * ones keep its width empty, so every reply starts on the same line.
 */
function AsistanBalonu({ poz, children }: { poz: Poz | null; children: ReactNode }) {
  const { gorunur } = useRehber();
  return (
    <div className="belir grid max-w-[98%] grid-cols-[auto_minmax(0,1fr)] gap-2 sm:max-w-[90%] sm:gap-2.5">
      {!gorunur ? (
        <Kurabiye ince boyut={30} durum="pisti" className="mt-2" />
      ) : poz ? (
        <RehberGorseli poz={poz} golge={false} className={AVATAR} />
      ) : (
        <span aria-hidden="true" className={AVATAR} />
      )}
      <div className="min-w-0">{children}</div>
    </div>
  );
}

const ASISTAN_KUTU =
  "rounded-card rounded-tl-[4px] border border-cizgi bg-beyaz px-4 py-3 text-[18px] leading-[1.6]";
// What kind of help a reply is, said above it; an explanation needs no label.
const YANIT_TURU = {
  ipucu: { ad: "İpucu", Simge: Lightbulb },
  kontrol: { ad: "Cevabına baktım", Simge: SearchCheck },
} as const;

function YanitTuru({ tur }: { tur: string }) {
  if (tur !== "ipucu" && tur !== "kontrol") return null;
  const { ad, Simge } = YANIT_TURU[tur];
  return (
    <p className="mb-1 flex items-center gap-1.5 text-[15px] font-medium text-karamel">
      <Simge className="size-[18px]" strokeWidth={1.75} aria-hidden />
      {ad}
    </p>
  );
}

const ASISTAN_ADI = "Düşünme ortağın: ";
const KISISEL_UYARI =
  "Mesajında telefon, e-posta ya da kimlik numarası var gibi görünüyor. Onu silip tekrar gönder.";

function Paragraflar({ metin }: { metin: string }) {
  return matematikYaz(metin)
    .split(/\n+/)
    .map((p, k) => (
      <p key={k} className={k > 0 ? "mt-3" : undefined}>
        {p}
      </p>
    ));
}

function SorSayfasi() {
  const { ders, hazir } = useDers();
  const cagir = useServerFn(ogrenciSohbeti);
  const { mesgul, hata: istekHatasi, calistir, hatayiTemizle } = useIstek(cagir);

  const [satirlar, setSatirlar] = useState<Satir[]>([]);
  const [okunan, setOkunan] = useState<string | null>(null);
  const [taslak, setTaslak] = useOturumTaslagi(TASLAK_ANAHTARI, 600);
  const [kayitliHata, setKayitliHata] = useState<HataKodu | null>(null);
  const [kisiselUyari, setKisiselUyari] = useState(false);
  const satirRef = useRef<Satir[]>([]);
  satirRef.current = satirlar;
  const sonRef = useRef<HTMLDivElement>(null);
  const kimlik = useId();

  const anahtar = ders ? dersAnahtari(ders) : null;
  const anahtarRef = useRef<string | null>(null);
  anahtarRef.current = anahtar;
  // The lesson the running (or last) request was sent for: its reply, loader and error
  // belong to that lesson only.
  const istekAnahtari = useRef<string | null>(null);
  const buDersinIstegi = istekAnahtari.current === anahtar;
  const hata = buDersinIstegi ? istekHatasi : null;

  useEffect(() => {
    if (anahtar === null) return;
    const kayit = sohbetOku(anahtar);
    setSatirlar(kayit.satirlar);
    setKayitliHata(kayit.hata);
    setOkunan(anahtar);
  }, [anahtar]);

  const okundu = anahtar !== null && okunan === anahtar;

  useEffect(() => {
    if (!okundu || anahtar === null) return;
    try {
      if (satirlar.length > 0) {
        // The failure is saved with the turn, so a reload still shows why there is no reply.
        const kod = hata ?? kayitliHata;
        window.sessionStorage.setItem(
          ANAHTAR,
          JSON.stringify({ anahtar, satirlar, ...(kod ? { hata: kod } : {}) }),
        );
      } else {
        window.sessionStorage.removeItem(ANAHTAR);
      }
    } catch {
      // Storage blocked: the conversation stays for this page only.
    }
  }, [satirlar, okundu, anahtar, hata, kayitliHata]);

  useEffect(() => {
    if (satirlar.length > 0 || mesgul) sonRef.current?.scrollIntoView({ block: "nearest" });
  }, [satirlar.length, mesgul, hata]);

  async function yanitIste(liste: Satir[]) {
    if (!ders || anahtar === null || mesgul) return;
    setKayitliHata(null);
    // The reply belongs to the lesson it was asked for, even if the lesson changes meanwhile.
    const gonderilen = anahtar;
    istekAnahtari.current = gonderilen;
    const veri = await calistir({
      sinif: ders.sinif,
      ...(serbestMi(ders)
        ? { konu: ders.konu }
        : { temaId: ders.temaId, ...(ders.ciktiKodu ? { ciktiKodu: ders.ciktiKodu } : {}) }),
      mesajlar: liste
        .slice(-12)
        .map((s) =>
          s.rol === "ogrenci"
            ? { rol: "ogrenci" as const, icerik: s.icerik }
            : { rol: "asistan" as const, icerik: s.yanit.yanit },
        ),
    });
    if (!veri) return;
    // The two teacher-only fields never reach the chat or its saved copy: a finding becomes
    // a signal for the lesson it was seen in, without the student's words.
    const { yanilgi, etkinlik, ...balon } = veri;
    if (yanilgi && etkinlik) {
      sinyalKaydet({ dersAnahtari: gonderilen, kaynak: "sohbet", yanilgi, etkinlik });
    }
    setSatirlar((onceki) => yanitiEkle(onceki, balon, gonderilen, anahtarRef.current));
  }

  function gonder(metin: string) {
    const temiz = metin.trim().slice(0, 600);
    if (!temiz || mesgul || !okundu) return;
    // Nothing is sent while the message seems to hold a phone number, e-mail or ID number.
    if (kisiselVeriVar(temiz)) {
      setKisiselUyari(true);
      return;
    }
    setKisiselUyari(false);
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
  const bekleniyor = mesgul && buDersinIstegi && hata !== "timeout";
  // A student message never stays without something under it: a reply, the loader or an error.
  const yanitsiz = okundu && !mesgul && satirlar[sonSira]?.rol === "ogrenci";
  const gosterilenHata = hata ?? (yanitsiz ? (kayitliHata ?? "hata") : null);

  // One guide on the page: beside the wait once it is worth showing, else beside the error,
  // else beside the last reply. A safety message is left alone.
  const beklemede = useGecikmeli(bekleniyor);
  const sonYanit = satirlar.reduce((son, s, i) => (s.rol === "asistan" ? i : son), -1);
  const rehberSatiri = beklemede || gosterilenHata ? -1 : sonYanit;

  return (
    <div className="mx-auto w-full max-w-[760px]">
      <p className="text-[15px] text-ikincil">Öğrenci için</p>
      <h1 className="text-[28px] md:text-[32px]">Soru sor</h1>

      {!hazir ? (
        <div aria-hidden="true" className="mt-2 min-h-[420px]" />
      ) : !ders ? (
        <DersGerekli />
      ) : (
        <>
          <p className="mt-1 break-words">{dersSatiri(ders)}</p>

          <div
            role="log"
            aria-label="Sohbet"
            aria-live="polite"
            className="mt-6 flex min-h-[120px] flex-col gap-5"
          >
            {okundu && satirlar.length === 0 ? (
              <AsistanBalonu poz="selam">
                <div className={ASISTAN_KUTU}>
                  <p>Nerede takıldın? Birlikte bakalım.</p>
                  <p className="mt-2">
                    Alıştırma sorularında cevabı ben söylemem; ipuçlarıyla sen bulursun.
                  </p>
                </div>
                <p className="mt-4 text-[15px] font-medium text-ikincil">Şöyle başlayabilirsin:</p>
                <ul className="mt-2 flex flex-col items-start gap-2">
                  {baslangicSorulari(ders).map((b) => (
                    <li key={b}>
                      <button
                        type="button"
                        className={CIP}
                        disabled={mesgul}
                        onClick={() => gonder(b)}
                      >
                        {b}
                      </button>
                    </li>
                  ))}
                </ul>
              </AsistanBalonu>
            ) : null}

            {satirlar.map((s, i) =>
              s.rol === "ogrenci" ? (
                <div key={i} className="flex justify-end">
                  <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-card rounded-br-[4px] border border-yumusak-cizgi bg-yumusak px-4 py-3 text-[18px] leading-[1.6]">
                    <span className="sr-only">Sen: </span>
                    {matematikYaz(s.icerik)}
                  </p>
                </div>
              ) : s.yanit.tur === "destek" ? (
                <div
                  key={i}
                  className="grid max-w-[92%] grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-card bg-cini-acik px-4 py-3 text-[18px] text-kabuk sm:max-w-[85%]"
                >
                  <Heart className="mt-1.5 size-5 shrink-0" strokeWidth={1.75} aria-hidden />
                  <div className="min-w-0">
                    <span className="sr-only">{ASISTAN_ADI}</span>
                    <Paragraflar metin={s.yanit.yanit} />
                  </div>
                </div>
              ) : (
                <AsistanBalonu key={i} poz={i === rehberSatiri ? sohbetPozu(s.yanit.tur) : null}>
                  <div className={ASISTAN_KUTU}>
                    <span className="sr-only">{ASISTAN_ADI}</span>
                    <YanitTuru tur={s.yanit.tur} />
                    <Paragraflar metin={s.yanit.yanit} />
                  </div>
                  {s.yanit.alistirma ? (
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
                      <IpucuYolu duzey={s.yanit.ipucu_duzeyi} acik={i === sonSira} />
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
                    <ul aria-label="Devam soruları" className="mt-2 flex flex-wrap gap-2">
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
              <AsistanBalonu poz={beklemede ? "dusun" : sonYanit === -1 ? "selam" : null}>
                <div className={ASISTAN_KUTU}>
                  <Firinda mesaj="Düşünüyorum…" />
                </div>
              </AsistanBalonu>
            ) : null}

            {gosterilenHata ? (
              <AsistanBalonu poz="dusun">
                <HataKutusu
                  hata={gosterilenHata}
                  mesgul={mesgul}
                  onYeniden={() => void yanitIste(satirRef.current)}
                />
              </AsistanBalonu>
            ) : null}
          </div>

          <form
            onSubmit={formGonder}
            className="mt-6 flex flex-col gap-2 rounded-card border border-cizgi bg-beyaz p-3 sm:p-4"
          >
            <label htmlFor={`${kimlik}-soru`} className="font-medium">
              Sorun
            </label>
            <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
              <Textarea
                id={`${kimlik}-soru`}
                rows={2}
                maxLength={600}
                enterKeyHint="send"
                value={taslak}
                placeholder="Sorunu ya da cevabını buraya yaz"
                aria-invalid={kisiselUyari ? true : undefined}
                aria-describedby={`${kimlik}-uyari ${kimlik}-kisisel`}
                className="text-[17px]"
                onChange={(e) => {
                  setTaslak(e.target.value);
                  setKisiselUyari(false);
                }}
                onKeyDown={tusBasildi}
              />
              <Button type="submit" className="h-11 sm:self-end" disabled={mesgul || !okundu}>
                <Send strokeWidth={1.75} aria-hidden />
                Gönder
              </Button>
            </div>
            <p id={`${kimlik}-uyari`} className="text-[15px] text-ikincil">
              Adını, okulunu ya da telefonunu yazma.
            </p>
            <AlanHatasi id={`${kimlik}-kisisel`}>{kisiselUyari ? KISISEL_UYARI : null}</AlanHatasi>
          </form>
          <div ref={sonRef} className="scroll-mb-24" />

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
                      setTaslak("");
                      setKayitliHata(null);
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
