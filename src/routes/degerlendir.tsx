import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Check, ClipboardCheck, Copy, Info, Minus, Plus, Undo2 } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { z } from "zod";

import { AlanHatasi } from "@/components/AlanHatasi";
import { OlcutSecimi } from "@/components/degerlendir/OlcutSecimi";
import { SonrakiDersOnerisi } from "@/components/degerlendir/SonrakiDersOnerisi";
import { Gerekce, YorumKarti } from "@/components/degerlendir/YorumKarti";
import { TUR_ADI, TUR_GORUNUMU } from "@/components/degerlendir/yorum-turleri";
import { DersGerekli } from "@/components/DersGerekli";
import { Firinda } from "@/components/Firinda";
import { HataKutusu } from "@/components/HataKutusu";
import { Kirintilar } from "@/components/Kirintilar";
import { EtkinlikEkle } from "@/components/plan/SureDiyaloglari";
import { RehberGorseli } from "@/components/RehberGorseli";
import { RehberOnerisi } from "@/components/RehberOnerisi";
import { TaslakBolum } from "@/components/TaslakBolum";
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
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { alintilariEsle, paragraflar } from "@/lib/alinti-esle";
import { kisiselVeriVar } from "@/lib/kisisel-veri";
import { kompozisyon } from "@/lib/kompozisyon.functions";
import {
  KOMPOZISYON_DEGIL_MESAJI,
  OLCUT_ADLARI,
  YORUM_TURLERI,
  enAzKelime,
  kelimeSayisi,
  kisaMesaji,
} from "@/lib/kompozisyon-schema";
import {
  METIN_SINIRI,
  YONERGE_SINIRI,
  etkinOlcutler,
  metinYaz,
  ogretmeninMetniVar,
  olcutTuruSec,
  olcutleriSifirla,
  olcutleriYaz,
  ornekYukle,
  taslakSifirla,
  varsayilanYonerge,
  yonergeYaz,
  type KompozisyonTaslagi,
} from "@/lib/kompozisyon-taslak";
import { dersAnahtari, dersSatiri, serbestMi, useDers } from "@/lib/lesson-context";
import { OLCUT_SETLERI, OlcutlerSema } from "@/lib/olcutler";
import { ornekKompozisyon } from "@/lib/ornek-kompozisyon.functions";
import { ekEkle } from "@/lib/plan-blocks";
import {
  dersinPlanlari,
  planAc,
  planAnahtari,
  planDegistir,
  planinDersi,
  sonPlanlar,
} from "@/lib/plan-kayit";
import { degerlendirmeHedefi } from "@/lib/rehber";
import { sinyalKaydet, useSinyaller } from "@/lib/sinyaller";
import { EK_SURESI, sureEtiketi, sureOzeti, sureleriUygula } from "@/lib/sure";
import { useIstek } from "@/lib/use-istek";
import { ornekOku, ornekYaz, useKompozisyonTaslagi } from "@/lib/use-kompozisyon-taslagi";
import { planlariDegistir, usePlanlar } from "@/lib/use-planlar";
import { useGecikmeli, useRehber } from "@/lib/use-rehber";
import { cn } from "@/lib/utils";

const BASLIK = "Kompozisyon değerlendirme | Fırından Taze";
const ACIKLAMA = "Kompozisyonu yapıştır, yapılandırılmış geri bildirim al.";

const BOLUM_BAGI =
  "inline-flex min-h-11 items-center rounded-full border border-yumusak-cizgi bg-yumusak px-4 py-2 text-[16px] text-kabuk transition-colors hover:bg-beyaz";

export const Route = createFileRoute("/degerlendir")({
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
  component: DegerlendirSayfasi,
});

// sessionStorage only: the result contains student writing. (The form before it is sent is
// kept by `useKompozisyonTaslagi`, in sessionStorage too.)
const ANAHTAR = "firindan-taze:degerlendirme";

const YorumSema = z.object({
  id: z.number(),
  alinti: z.string(),
  tur: z.enum(YORUM_TURLERI),
  yorum: z.string(),
  ornek: z.string().optional(),
});
type Yorum = z.infer<typeof YorumSema>;

const KayitSema = z.object({
  sinif: z.number(),
  /** The lesson the evaluation was made for, as a line of text; missing on older results. */
  ders: z.string().optional(),
  /** The four criteria that were scored; missing on results made with the general ones. */
  olcutAdlari: z.array(z.string()).length(4).optional(),
  /** The set they came from ("Fen bilimleri"); missing on older results. */
  olcutSeti: z.string().optional(),
  yonerge: z.string(),
  metin: z.string(),
  olcutler: z
    .array(
      z.object({
        taslak: z.number(),
        puan: z.number().min(1).max(5),
        gerekce: z.string(),
        /** The model's reason, kept to tell whether the teacher changed it. */
        taslakGerekce: z.string().optional(),
      }),
    )
    .length(4),
  yorumlar: z.array(YorumSema),
  not: z.string(),
  onay: z.object({ olcutler: z.boolean(), yorumlar: z.boolean(), not: z.boolean() }),
  /** The guide's suggestion was closed for this evaluation. */
  rehberKapali: z.boolean().optional(),
  /** A misconception seen in the essay, and the signal (for which lesson) that holds it. */
  tespit: z
    .object({
      sinyalId: z.string(),
      anahtar: z.string(),
      yanilgi: z.string(),
      etkinlik: z.string(),
      /** The words of the essay it was seen in: kept with the essay, never in the signal. */
      kanit: z.string().optional(),
      neden: z.string().optional(),
    })
    .optional(),
});
type Kayit = z.infer<typeof KayitSema>;

function kayitOku(): Kayit | null {
  try {
    const ham = window.sessionStorage.getItem(ANAHTAR);
    if (!ham) return null;
    const r = KayitSema.safeParse(JSON.parse(ham));
    return r.success ? r.data : null;
  } catch {
    return null;
  }
}

function tumMetin(k: Kayit, sirali: { yorum: Yorum; no: number }[]): string {
  const isaret = (onayli: boolean) => (onayli ? "" : " (taslak)");
  return [
    `Kompozisyon geri bildirimi: ${k.sinif}. sınıf${k.yonerge ? `, ${k.yonerge}` : ""}`,
    "",
    `Ölçütler${isaret(k.onay.olcutler)}`,
    ...k.olcutler.map(
      (o, i) => `- ${k.olcutAdlari?.[i] ?? OLCUT_ADLARI[i] ?? ""}: ${o.puan} / 5. ${o.gerekce}`,
    ),
    "",
    `Metin üzerinde geri bildirim${isaret(k.onay.yorumlar)}`,
    ...sirali.map(
      ({ yorum, no }) =>
        `${no}. ${TUR_ADI[yorum.tur]}: "${yorum.alinti}" ${yorum.yorum}${yorum.ornek ? ` Örnek: ${yorum.ornek}` : ""}`,
    ),
    "",
    `Öğrenciye not${isaret(k.onay.not)}`,
    k.not,
  ].join("\n");
}

function DegerlendirSayfasi() {
  const { ders, hazir, dersiAyarla } = useDers();
  const cagir = useServerFn(kompozisyon);
  const { mesgul, hata, calistir, iptal, hatayiTemizle } = useIstek(cagir);
  const ornekCagir = useServerFn(ornekKompozisyon);
  const ornekIstegi = useIstek(ornekCagir);
  const kimlik = useId();

  const [kayit, setKayit] = useState<Kayit | null>(null);
  const [okundu, setOkundu] = useState(false);
  const [formHata, setFormHata] = useState<string | null>(null);
  const [kopyalanan, setKopyalanan] = useState<"not" | "tum" | null>(null);
  const [kisiselUyari, setKisiselUyari] = useState(false);
  // The chosen mark-and-comment pair stays highlighted until another is chosen.
  const [secili, setSecili] = useState<number | null>(null);
  const [uzerinde, setUzerinde] = useState<number | null>(null);
  const metinRef = useRef<HTMLTextAreaElement>(null);
  const { sinyaller, durumDegistir, yenile } = useSinyaller();
  // The saved plans, to know where a finding can go.
  const { depo } = usePlanlar();
  // Loading a sample: the question asked before it replaces the teacher's text, and the way back.
  const [ornekOnayi, setOrnekOnayi] = useState(false);
  const [geriAl, setGeriAl] = useState<KompozisyonTaslagi | null>(null);
  const [ornekDurumu, setOrnekDurumu] = useState<"yok" | "yuklendi" | "geri-alindi">("yok");
  const [iptalBilgisi, setIptalBilgisi] = useState<string | null>(null);
  const [planaEkleAcik, setPlanaEkleAcik] = useState(false);
  // The plan the activity went into, while this page stays open: "Planı aç" opens that one.
  const [eklenenPlanId, setEklenenPlanId] = useState<string | null>(null);

  useEffect(() => {
    setKayit(kayitOku());
    setOkundu(true);
  }, []);

  useEffect(() => {
    if (!okundu) return;
    try {
      if (kayit) window.sessionStorage.setItem(ANAHTAR, JSON.stringify(kayit));
      else window.sessionStorage.removeItem(ANAHTAR);
    } catch {
      // Storage blocked: the result stays for this page only.
    }
  }, [kayit, okundu]);

  // The form's draft: text, assignment prompt and criteria together. The prompt starts from
  // the lesson; once the teacher types in it, it is theirs and is never rewritten.
  const anahtar = ders ? dersAnahtari(ders) : null;
  const varsayilan = varsayilanYonerge(ders?.konu);
  const {
    taslak,
    setTaslak,
    okundu: taslakOkundu,
  } = useKompozisyonTaslagi(anahtar, varsayilan, hazir);
  const taslakRef = useRef(taslak);
  taslakRef.current = taslak;
  const metin = taslak.metin;
  const yonerge = taslak.yonerge;
  const olcutSecimi =
    ders && serbestMi(ders)
      ? etkinOlcutler(taslak, undefined, ders.konu)
      : etkinOlcutler(taslak, ders?.dersKodu);

  // Typing in either field ends the chance to undo a loaded sample: the form has moved on.
  function formDegisti() {
    setIptalBilgisi(null);
    setFormHata(null);
    setKisiselUyari(false);
    setGeriAl(null);
    setOrnekDurumu("yok");
  }

  const kelime = kelimeSayisi(metin);
  const { gorunur: rehberVar } = useRehber();
  const okunuyor = useGecikmeli(mesgul && hata !== "timeout");
  const bolumlerRef = useRef<HTMLElement>(null);

  async function hazirla() {
    if (!ders || mesgul) return;
    // Nothing is sent while the text seems to hold a phone number, e-mail or ID number.
    if (kisiselVeriVar(metin)) {
      setKisiselUyari(true);
      metinRef.current?.focus();
      return;
    }
    const temiz = metin.trim();
    const y = yonerge.trim();
    const { tur } = olcutSecimi;
    const olcutler = OlcutlerSema.safeParse(olcutSecimi.olcutler);
    if (!olcutler.success) {
      setFormHata("Ölçütlerde eksik ya da yinelenen ad var. Ölçütleri düzenleyip yeniden deneyin.");
      return;
    }
    const dersSatirim = dersSatiri(ders);
    const veri = await calistir({
      sinif: ders.sinif,
      yonerge: y,
      metin: temiz,
      olcutler: olcutler.data,
      olcutTuru: tur,
    });
    if (!veri) return;
    if (!("olcutler" in veri)) {
      setFormHata(veri.durum === "kisa" ? kisaMesaji(ders.sinif, tur) : KOMPOZISYON_DEGIL_MESAJI);
    } else {
      // A finding becomes a signal for this lesson; the essay itself is not part of it.
      const tespit =
        veri.yanilgi && veri.etkinlik
          ? { anahtar: dersAnahtari(ders), yanilgi: veri.yanilgi, etkinlik: veri.etkinlik }
          : null;
      const sinyalId = tespit
        ? sinyalKaydet({ dersAnahtari: tespit.anahtar, kaynak: "kompozisyon", ...tespit })
        : null;
      if (sinyalId) yenile();
      setKayit({
        ...(tespit && sinyalId
          ? {
              tespit: {
                ...tespit,
                sinyalId,
                // Shown only when the quote really is in the essay.
                ...(veri.kanit && alintilariEsle(temiz, [veri.kanit])[0]
                  ? { kanit: veri.kanit }
                  : {}),
                ...(veri.neden ? { neden: veri.neden } : {}),
              },
            }
          : {}),
        sinif: ders.sinif,
        ders: dersSatirim,
        yonerge: y,
        metin: temiz,
        olcutAdlari: olcutler.data.map((o) => o.ad),
        olcutSeti: `${OLCUT_SETLERI[tur].ad}${olcutSecimi.ozel ? " (düzenlendi)" : ""}`,
        olcutler: veri.olcutler.map((o) => ({
          taslak: o.puan,
          puan: o.puan,
          gerekce: o.gerekce,
          taslakGerekce: o.gerekce,
        })),
        yorumlar: veri.geri_bildirimler.map((g, i) => ({ ...g, id: i })),
        not: veri.ogrenciye_not,
        onay: { olcutler: false, yorumlar: false, not: false },
      });
      // The essay now lives in the result; the form is empty for the next one, criteria kept.
      setTaslak((t) => taslakSifirla(t, varsayilan));
      setGeriAl(null);
      setOrnekDurumu("yok");
      setEklenenPlanId(null);
    }
  }

  function gonder(e: FormEvent) {
    e.preventDefault();
    if (!ders) return;
    // Clearly too short: said here, without asking the model.
    if (kelime < enAzKelime(ders.sinif, olcutSecimi.tur)) {
      setFormHata(kisaMesaji(ders.sinif, olcutSecimi.tur));
      metinRef.current?.focus();
      return;
    }
    setFormHata(null);
    void hazirla();
  }

  /**
   * Loads a sample student text written for the lesson in the strip. It is asked for once
   * per lesson; after that it comes from this visit's cache. When it cannot be made, the
   * teacher's own text stays exactly as it was.
   */
  async function ornekGetir() {
    setOrnekOnayi(false);
    if (!ders || !anahtar || ornekIstegi.mesgul) return;
    let ornek = ornekOku(anahtar);
    if (!ornek) {
      const veri = await ornekIstegi.calistir(
        serbestMi(ders)
          ? { sinif: ders.sinif, konu: ders.konu }
          : {
              sinif: ders.sinif,
              temaId: ders.temaId,
              ...(ders.ciktiKodu ? { ciktiKodu: ders.ciktiKodu } : {}),
            },
      );
      if (!veri) return;
      ornek = veri;
      ornekYaz(anahtar, veri);
    }
    const simdiki = taslakRef.current;
    // The lesson changed while the sample was being written: it belongs to the other lesson.
    if (simdiki.anahtar !== null && simdiki.anahtar !== anahtar) return;
    // The same sample is already on screen, untouched: nothing to replace, and "Geri al"
    // still leads back to what the teacher had before it.
    if (simdiki.ornekMetin && simdiki.metin === ornek.metin && simdiki.yonerge === ornek.yonerge) {
      setOrnekDurumu("yuklendi");
      return;
    }
    setGeriAl((onceki) => (simdiki.ornekMetin && onceki ? onceki : simdiki));
    setTaslak(ornekYukle(simdiki, ornek));
    setOrnekDurumu("yuklendi");
    setFormHata(null);
    setKisiselUyari(false);
  }

  async function kopyala(tur: "not" | "tum", yazi: string) {
    try {
      await navigator.clipboard.writeText(yazi);
      setKopyalanan(tur);
      window.setTimeout(() => setKopyalanan(null), 2500);
    } catch {
      setKopyalanan(null);
    }
  }

  // Where each kept comment sits in the essay, and its number.
  const yerlesim = useMemo(() => {
    if (!kayit) return null;
    const eslesmeler = alintilariEsle(
      kayit.metin,
      kayit.yorumlar.map((y) => y.alinti),
    );
    const bulunan = kayit.yorumlar
      .flatMap((yorum, i) => {
        const e = eslesmeler[i];
        return e ? [{ yorum, bas: e.bas, son: e.son }] : [];
      })
      .sort((a, b) => a.bas - b.bas)
      .map((x, i) => ({ ...x, no: i + 1 }));
    const genel = kayit.yorumlar
      .filter((_, i) => !eslesmeler[i])
      .map((yorum, i) => ({ yorum, no: bulunan.length + i + 1 }));
    return { bulunan, genel, paragraflar: paragraflar(kayit.metin) };
  }, [kayit]);

  const baslik = (
    <>
      <p className="text-[15px] text-ikincil">Öğretmen için</p>
      <h1 className="text-[28px] md:text-[32px]">Kompozisyon değerlendirme</h1>
    </>
  );

  if (!hazir || !okundu || !taslakOkundu) {
    return (
      <div className="max-w-[760px]">
        {baslik}
        <div aria-hidden="true" className="mt-2 flex min-h-[54px] items-start pt-1.5">
          <div className="h-4 w-full max-w-[34rem] rounded-full bg-hamur" />
        </div>
        <div
          aria-hidden="true"
          className="mt-6 h-[640px] rounded-card border border-cizgi bg-beyaz sm:h-[620px]"
        />
      </div>
    );
  }
  if (!kayit || !yerlesim) {
    return (
      <div className={ders ? undefined : "max-w-[760px]"}>
        {baslik}
        {!ders ? (
          <DersGerekli />
        ) : (
          <>
            <p className="mt-1 break-words">{dersSatiri(ders)}</p>
            <p className="mt-2 max-w-[70ch]">
              {ders.sinif}. sınıf düzeyine göre puan taslağı, metin üzerinde yorumlar ve öğrenciye
              kısa bir not hazırlanır. Hepsini siz düzeltir ve onaylarsınız.
            </p>
            <form
              onSubmit={gonder}
              noValidate
              className="mt-6 grid items-start gap-6 min-[960px]:grid-cols-[minmax(0,1fr)_minmax(0,25rem)]"
            >
              <div className="flex flex-col gap-1.5 rounded-card border border-cizgi bg-beyaz p-4 sm:p-6">
                <div className="flex items-baseline justify-between gap-3">
                  <label htmlFor={`${kimlik}-metin`} className="font-medium">
                    Kompozisyon
                  </label>
                  <span className="text-[15px] tabular-nums text-ikincil">
                    {kelime} kelime
                    {kelime < enAzKelime(ders.sinif, olcutSecimi.tur)
                      ? ` · en az ${enAzKelime(ders.sinif, olcutSecimi.tur)}`
                      : ""}
                  </span>
                </div>
                <Textarea
                  ref={metinRef}
                  id={`${kimlik}-metin`}
                  rows={13}
                  className="text-[17px] leading-[1.85]"
                  maxLength={METIN_SINIRI}
                  value={metin}
                  aria-invalid={formHata || kisiselUyari ? true : undefined}
                  aria-describedby={`${kimlik}-ipucu ${kimlik}-kisisel ${kimlik}-hata`}
                  onChange={(e) => {
                    const v = e.target.value;
                    setTaslak((t) => metinYaz(t, v));
                    formDegisti();
                  }}
                />
                <p id={`${kimlik}-ipucu`} className="text-[15px] text-ikincil">
                  Öğrencinin adını yazmayın. Metin sunucuda saklanmaz; bu sekme kapanınca silinir.
                </p>
                <AlanHatasi id={`${kimlik}-kisisel`}>
                  {kisiselUyari
                    ? "Metinde telefon, e-posta ya da kimlik numarası var gibi görünüyor. Göndermeden önce silin."
                    : null}
                </AlanHatasi>
                <AlanHatasi id={`${kimlik}-hata`}>{formHata}</AlanHatasi>
                <div className="flex flex-col gap-2">
                  <div>
                    <Button
                      type="button"
                      variant="link"
                      className="px-0"
                      disabled={ornekIstegi.mesgul || mesgul}
                      onClick={() => {
                        // Asked first only when the teacher has something to lose.
                        if (ogretmeninMetniVar(taslak)) setOrnekOnayi(true);
                        else void ornekGetir();
                      }}
                    >
                      Örnek kompozisyonu dene
                    </Button>
                  </div>
                  {ornekIstegi.mesgul && ornekIstegi.hata !== "timeout" ? (
                    <Firinda
                      mesaj="Bu derse uygun örnek öğrenci metni hazırlanıyor…"
                      onVazgec={() => {
                        if (ornekIstegi.iptal()) setIptalBilgisi("Örnek isteği iptal edildi.");
                      }}
                    />
                  ) : null}
                  {ornekDurumu !== "yok" ? (
                    <p role="status" className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      {ornekDurumu === "yuklendi"
                        ? "Örnek kompozisyon yüklendi."
                        : "Önceki metin ve yönerge geri yüklendi."}
                      {ornekDurumu === "yuklendi" && geriAl ? (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => {
                            // Both fields go back together, exactly as they were.
                            setTaslak(geriAl);
                            setGeriAl(null);
                            setOrnekDurumu("geri-alindi");
                            setFormHata(null);
                            setKisiselUyari(false);
                          }}
                        >
                          <Undo2 strokeWidth={1.75} aria-hidden />
                          Geri al
                        </Button>
                      ) : null}
                    </p>
                  ) : null}
                </div>
              </div>
              <div className="flex flex-col gap-5 rounded-card border border-cizgi bg-beyaz p-4 sm:p-6">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor={`${kimlik}-yonerge`} className="font-medium">
                    Ödev yönergesi <span className="font-normal text-ikincil">(isteğe bağlı)</span>
                  </label>
                  <Input
                    id={`${kimlik}-yonerge`}
                    value={yonerge}
                    maxLength={YONERGE_SINIRI}
                    autoComplete="off"
                    onChange={(e) => {
                      const v = e.target.value;
                      setTaslak((t) => yonergeYaz(t, v));
                      formDegisti();
                    }}
                  />
                </div>
                <OlcutSecimi
                  tur={olcutSecimi.tur}
                  olcutler={olcutSecimi.olcutler}
                  ozel={olcutSecimi.ozel}
                  onerilen={olcutSecimi.onerilen}
                  varsayilanda={taslak.olcutTuru === null && taslak.olcutler === null}
                  onTur={(tur) => {
                    setTaslak((t) => olcutTuruSec(t, tur));
                    setFormHata(null);
                  }}
                  onOlcutler={(olcutler) => {
                    setTaslak((t) => olcutleriYaz(t, olcutler));
                    setFormHata(null);
                  }}
                  onSifirla={() => {
                    setTaslak(olcutleriSifirla);
                    setFormHata(null);
                  }}
                />
                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex w-full items-center gap-3">
                    {/* It only sits here while the teacher writes: no advice, no movement. */}
                    <RehberGorseli
                      poz={okunuyor ? "incele" : "dusun"}
                      className="w-14 sm:w-[72px]"
                    />
                    <Button
                      type="submit"
                      disabled={mesgul || ornekIstegi.mesgul}
                      className="min-w-0 flex-1"
                    >
                      Geri bildirim hazırla
                    </Button>
                  </div>
                  {mesgul && hata !== "timeout" ? (
                    <Firinda
                      mesaj="Metin analiz ediliyor, geri bildirim hazırlanıyor…"
                      onVazgec={() => {
                        if (iptal())
                          setIptalBilgisi("Değerlendirme iptal edildi; metniniz duruyor.");
                      }}
                    />
                  ) : null}
                  {iptalBilgisi && !mesgul && !ornekIstegi.mesgul ? (
                    <p role="status">{iptalBilgisi}</p>
                  ) : null}
                </div>
              </div>
            </form>
            {ornekIstegi.hata ? (
              <div className="mt-4">
                <p className="mb-2">Örnek hazırlanamadı; yazdıklarınız değişmedi.</p>
                <HataKutusu
                  hata={ornekIstegi.hata}
                  mesgul={ornekIstegi.mesgul}
                  onYeniden={() => void ornekGetir()}
                />
              </div>
            ) : null}
            <div className="mt-4">
              <HataKutusu hata={hata} mesgul={mesgul} onYeniden={() => void hazirla()} />
            </div>
            <AlertDialog open={ornekOnayi} onOpenChange={setOrnekOnayi}>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Mevcut metin değiştirilsin mi?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Örnek kompozisyonu açarsanız yazdığınız metin ve ödev yönergesi değiştirilecek.
                    Yükledikten sonra “Geri al” ile eski hâline dönebilirsiniz.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Vazgeç</AlertDialogCancel>
                  <AlertDialogAction onClick={() => void ornekGetir()}>
                    Örneği yükle
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </>
        )}
      </div>
    );
  }

  const guncelle = (degisim: (k: Kayit) => Kayit) => setKayit((k) => (k ? degisim(k) : k));
  const tumSirali = [...yerlesim.bulunan, ...yerlesim.genel];

  function kaldir(id: number) {
    guncelle((k) => ({
      ...k,
      yorumlar: k.yorumlar.filter((y) => y.id !== id),
      onay: { ...k.onay, yorumlar: false },
    }));
  }

  // An edit sends its part back to draft only when the text really changed.
  function yorumKaydet(id: number, yorum: string, ornek: string) {
    guncelle((k) => {
      const eski = k.yorumlar.find((y) => y.id === id);
      if (!eski || (eski.yorum === yorum && (eski.ornek ?? "") === ornek)) return k;
      return {
        ...k,
        yorumlar: k.yorumlar.map((y) => {
          if (y.id !== id) return y;
          const { ornek: _eskiOrnek, ...kalan } = y;
          return { ...kalan, yorum, ...(ornek ? { ornek } : {}) };
        }),
        onay: { ...k.onay, yorumlar: false },
      };
    });
  }

  function gerekceKaydet(i: number, gerekce: string) {
    guncelle((k) =>
      k.olcutler[i]?.gerekce === gerekce
        ? k
        : {
            ...k,
            olcutler: k.olcutler.map((o, n) => (n === i ? { ...o, gerekce } : o)),
            onay: { ...k.onay, olcutler: false },
          },
    );
  }

  // Brings a mark or a comment into view (inside the sticky text column too) and focuses it.
  function git(id: number, hedef: "isaret" | "yorum") {
    setSecili(id);
    const el = document.getElementById(`${kimlik}-${hedef}-${id}`);
    if (!el) return;
    const sade = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.focus({ preventScroll: true });
    el.scrollIntoView({
      block: hedef === "isaret" ? "center" : "nearest",
      behavior: sade ? "auto" : "smooth",
    });
  }

  const yorumKarti = (yorum: Yorum, no: number, metinde: boolean) => (
    <YorumKarti
      key={yorum.id}
      yorum={yorum}
      no={no}
      domId={`${kimlik}-yorum-${yorum.id}`}
      secili={secili === yorum.id}
      karsiligiUzerinde={uzerinde === yorum.id}
      onKaldir={() => kaldir(yorum.id)}
      onKaydet={(y, o) => yorumKaydet(yorum.id, y, o)}
      onUzerinde={(u) => setUzerinde(u ? yorum.id : null)}
      {...(metinde ? { onMetindeGoster: () => git(yorum.id, "isaret") } : {})}
    />
  );

  const tespit = kayit.tespit;
  const sinyalDurumu = tespit
    ? (sinyaller.find((s) => s.id === tespit.sinyalId)?.durum ?? null)
    : null;
  const olcutAdi = (i: number) => kayit.olcutAdlari?.[i] ?? OLCUT_ADLARI[i] ?? "";

  // Where the activity can go: the plans of the lesson it was found in first, then the rest.
  const eslesenPlanlar = tespit ? dersinPlanlari(depo, tespit.anahtar) : [];
  const digerPlanlar = tespit
    ? sonPlanlar(depo).filter((p) => planAnahtari(p) !== tespit.anahtar)
    : [];
  const adayPlanlar = [...eslesenPlanlar, ...digerPlanlar];
  // Said in the dialog when the choice is not the obvious one.
  const planAciklamasi =
    !tespit || (eslesenPlanlar.length > 0 && anahtar === tespit.anahtar)
      ? undefined
      : eslesenPlanlar.length === 0
        ? `Bu etkinlik ${kayit.ders ? `“${kayit.ders}”` : "değerlendirilen"} dersi için oluşturuldu ve o dersin kayıtlı planı yok. Eklerseniz başka bir dersin planına girer.`
        : `Bu etkinlik ${kayit.ders ? `“${kayit.ders}”` : "değerlendirilen"} dersi için oluşturuldu. Şu anda ${ders ? `“${dersSatiri(ders)}”` : "başka bir ders"} seçili. Hangi plana eklemek istediğinizi seçin.`;
  const eklenenPlan = eklenenPlanId ? depo.planlar.find((p) => p.id === eklenenPlanId) : undefined;

  const onayliBolum = Object.values(kayit.onay).filter(Boolean).length;

  // Where to start reading the draft: nothing here is new, it only leads to what is marked.
  const hedef = degerlendirmeHedefi(yerlesim.bulunan);
  const rehberKarti =
    rehberVar && !kayit.rehberKapali && !kayit.onay.yorumlar ? (
      <RehberOnerisi
        poz="incele"
        baslik="Değerlendirme taslağı hazır"
        metin={hedef.metin}
        className="mt-4 max-w-[760px]"
        eylemler={
          <>
            <Button
              onClick={() => {
                if (hedef.tur === "cumle") {
                  git(hedef.id, "isaret");
                  return;
                }
                const el = document.getElementById("olcutler");
                el?.focus({ preventScroll: true });
                el?.scrollIntoView({ block: "start" });
              }}
            >
              {hedef.tur === "cumle" ? "İlgili cümleyi göster" : "Ölçütlere git"}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                guncelle((k) => ({ ...k, rehberKapali: true }));
                bolumlerRef.current?.focus({ preventScroll: true });
              }}
            >
              Şimdi değil
            </Button>
          </>
        }
      />
    ) : null;

  function puanla(i: number, fark: number) {
    guncelle((k) => ({
      ...k,
      olcutler: k.olcutler.map((o, n) =>
        n === i ? { ...o, puan: Math.min(5, Math.max(1, o.puan + fark)) } : o,
      ),
      onay: { ...k.onay, olcutler: false },
    }));
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        {baslik}
        <p className="mt-1 break-words">
          {kayit.ders ?? `${kayit.sinif}. sınıf`}
          {kayit.yonerge && !kayit.ders?.includes(kayit.yonerge.replace(/^Konu: /, ""))
            ? ` · ${kayit.yonerge}`
            : ""}
        </p>
        <dl className="mt-4 grid gap-x-8 gap-y-3 rounded-card border border-cizgi bg-beyaz p-4 sm:grid-cols-[auto_auto_minmax(0,1fr)] sm:p-5">
          <div>
            <dt className="text-[15px] text-ikincil">Yorumlar</dt>
            <dd className="font-medium">
              {kayit.yorumlar.filter((y) => y.tur === "guclu").length} güçlü yön ·{" "}
              {kayit.yorumlar.filter((y) => y.tur !== "guclu").length} geliştirme önerisi
            </dd>
          </div>
          <div>
            <dt className="text-[15px] text-ikincil">Ölçüt türü</dt>
            <dd className="font-medium">{kayit.olcutSeti ?? "Genel yazma"}</dd>
          </div>
          <div>
            <dt className="text-[15px] text-ikincil">Onayınız</dt>
            <dd className="font-medium" aria-live="polite">
              {onayliBolum === 3 ? "Üç bölüm de onaylandı" : `3 bölümden ${onayliBolum} onaylı`}
            </dd>
          </div>
        </dl>
        <nav
          ref={bolumlerRef}
          tabIndex={-1}
          aria-label="Değerlendirmenin bölümleri"
          className="mt-3 w-fit"
        >
          <ul className="flex flex-wrap gap-2">
            {[
              ...(tespit && (sinyalDurumu === "yeni" || sinyalDurumu === "eklendi")
                ? [["pekistirme", "Bir sonraki ders için öneri"]]
                : []),
              ["olcutler", "Ölçütler"],
              ["metin-geri-bildirim", "Metin üzerinde geri bildirim"],
              ["ogrenciye-not", "Öğrenciye not"],
            ].map(([hedef, ad]) => (
              <li key={hedef}>
                <a href={`#${hedef}`} className={BOLUM_BAGI}>
                  {ad}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        {ders && ders.sinif !== kayit.sinif ? (
          <div
            role="status"
            className="mt-4 grid max-w-[760px] grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-card border border-yumusak-cizgi bg-yumusak p-4"
          >
            <Info className="mt-0.5 size-5 text-kabuk" strokeWidth={1.75} aria-hidden />
            <p className="min-w-0">
              Bu değerlendirme {kayit.sinif}. sınıf düzeyine göre yapıldı. Seçili ders {ders.sinif}.
              sınıf.
            </p>
          </div>
        ) : null}
        {rehberKarti}
      </div>

      {tespit && (sinyalDurumu === "yeni" || sinyalDurumu === "eklendi") ? (
        <SonrakiDersOnerisi
          yanilgi={tespit.yanilgi}
          kanit={tespit.kanit}
          neden={tespit.neden}
          etkinlik={tespit.etkinlik}
          sureDk={EK_SURESI}
          hedefPlan={sinyalDurumu === "yeni" ? eslesenPlanlar[0]?.ad : undefined}
        >
          {sinyalDurumu === "eklendi" ? (
            <p role="status" className="belir rounded-control bg-fistik-acik px-3 py-2">
              <Check
                className="mr-1.5 inline size-5 align-[-4px] text-fistik"
                strokeWidth={2}
                aria-hidden
              />
              {eklenenPlan ? `“${eklenenPlan.ad}” planına eklendi.` : "Plana eklendi."}{" "}
              {eklenenPlan
                ? `Yeni süre ${sureEtiketi(sureOzeti(eklenenPlan.plan, eklenenPlan.ekler, eklenenPlan.girdi.sure))}. `
                : ""}
              <Link
                to="/hazirla"
                onClick={() => {
                  // The plan page follows the lesson in the strip: open that plan's lesson.
                  if (!eklenenPlan) return;
                  planlariDegistir((d) => planAc(d, eklenenPlan.id));
                  const planDersi = planinDersi(eklenenPlan.girdi);
                  if (planDersi && dersAnahtari(planDersi) !== anahtar) dersiAyarla(planDersi);
                }}
                className="inline-flex min-h-11 items-center text-baglanti underline underline-offset-4 hover:text-cini-koyu"
              >
                Planı aç
              </Link>
            </p>
          ) : (
            <>
              {adayPlanlar.length > 0 ? (
                <Button onClick={() => setPlanaEkleAcik(true)}>Ders planına ekle</Button>
              ) : (
                <p className="text-[15px]">
                  Bu ders için henüz plan yok. Plan hazırlanınca bu etkinlik Hazırla sayfasında
                  görünür.
                </p>
              )}
              <Button
                variant="outline"
                onClick={() => durumDegistir(tespit.sinyalId, "yoksayildi")}
              >
                Yok say
              </Button>
            </>
          )}
        </SonrakiDersOnerisi>
      ) : null}

      <div>
        <TaslakBolum
          id="olcutler"
          baslik="Ölçütler"
          onayli={kayit.onay.olcutler}
          onOnayla={() => guncelle((k) => ({ ...k, onay: { ...k.onay, olcutler: true } }))}
        >
          <ul className="grid gap-3 sm:grid-cols-2 min-[68.75rem]:grid-cols-4">
            {kayit.olcutler.map((o, i) => {
              const ad = olcutAdi(i);
              return (
                <li
                  key={ad}
                  className="flex h-full flex-col rounded-control border border-cizgi bg-beyaz p-3"
                >
                  <h3 className="text-[18px]">{ad}</h3>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                    <Kirintilar dolu={o.puan} toplam={5} />
                    <span className="font-display text-[22px] font-semibold leading-none">
                      {o.puan} / 5
                    </span>
                    {o.puan !== o.taslak ||
                    (o.taslakGerekce !== undefined && o.gerekce !== o.taslakGerekce) ? (
                      <span className="rounded-full border border-ikincil bg-beyaz px-2 py-0.5 text-[14px] font-medium text-ikincil">
                        Öğretmen düzeltti
                      </span>
                    ) : null}
                    {o.puan !== o.taslak ? (
                      <span className="text-[14px] text-ikincil">Taslak: {o.taslak}</span>
                    ) : null}
                  </p>
                  <Gerekce ad={ad} deger={o.gerekce} onKaydet={(g) => gerekceKaydet(i, g)} />
                  <div className="mt-auto flex items-center gap-2 pt-3">
                    <Button
                      variant="outline"
                      size="icon"
                      aria-label={`Puanı azalt: ${ad}`}
                      disabled={o.puan <= 1}
                      onClick={() => puanla(i, -1)}
                    >
                      <Minus strokeWidth={1.75} aria-hidden />
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      aria-label={`Puanı artır: ${ad}`}
                      disabled={o.puan >= 5}
                      onClick={() => puanla(i, 1)}
                    >
                      <Plus strokeWidth={1.75} aria-hidden />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-[15px]">Toplam not verilmez; notu siz verirsiniz.</p>
        </TaslakBolum>
      </div>

      <TaslakBolum
        id="metin-geri-bildirim"
        baslik="Metin üzerinde geri bildirim"
        onayli={kayit.onay.yorumlar}
        onOnayla={() => guncelle((k) => ({ ...k, onay: { ...k.onay, yorumlar: true } }))}
      >
        <div className="flex flex-col gap-4">
          {yerlesim.paragraflar.map((p) => {
            const buradaki = yerlesim.bulunan.filter((b) => b.bas >= p.bas && b.bas < p.son);
            const parcalar: ReactNode[] = [];
            let imlec = p.bas;
            for (const b of buradaki) {
              const son = Math.min(b.son, p.son);
              if (b.bas > imlec) parcalar.push(kayit.metin.slice(imlec, b.bas));
              const { Simge, isaret } = TUR_GORUNUMU[b.yorum.tur];
              parcalar.push(
                <mark
                  key={b.yorum.id}
                  onMouseEnter={() => setUzerinde(b.yorum.id)}
                  onMouseLeave={() => setUzerinde(null)}
                  className={cn(
                    "rounded-[4px] box-decoration-clone px-0.5 py-0.5 text-kabuk transition-shadow duration-200",
                    isaret,
                    secili === b.yorum.id
                      ? "ring-2 ring-kabuk"
                      : uzerinde === b.yorum.id
                        ? "ring-1 ring-kabuk"
                        : null,
                  )}
                >
                  <button
                    type="button"
                    id={`${kimlik}-isaret-${b.yorum.id}`}
                    aria-label={`${b.no}. yoruma git`}
                    title={`${b.no}. yoruma git (${TUR_ADI[b.yorum.tur]})`}
                    onClick={() => git(b.yorum.id, "yorum")}
                    className={cn(
                      // Small in the line of text; the touch area around it is 44 px.
                      "relative mr-1 inline-flex cursor-pointer items-center gap-0.5 rounded-[4px] px-1 align-baseline text-[14px] font-medium no-underline after:absolute after:left-1/2 after:top-1/2 after:size-11 after:-translate-x-1/2 after:-translate-y-1/2 hover:bg-beyaz",
                      b.yorum.tur === "guclu"
                        ? "text-fistik"
                        : b.yorum.tur === "yanilgi"
                          ? "text-tugla"
                          : b.yorum.tur === "yazim"
                            ? "text-kabuk"
                            : "text-karamel",
                    )}
                  >
                    <Simge className="size-3.5" strokeWidth={2} aria-hidden />
                    {b.no}
                  </button>
                  {kayit.metin.slice(b.bas, son)}
                </mark>,
              );
              imlec = son;
            }
            if (imlec < p.son) parcalar.push(kayit.metin.slice(imlec, p.son));

            return (
              <div
                key={p.bas}
                className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_23rem] lg:items-start lg:gap-6"
              >
                <p className="min-w-0 max-w-[70ch] break-words rounded-control border border-cizgi bg-krem px-4 py-3 text-[17px] leading-[2] lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:self-start lg:overflow-y-auto">
                  {parcalar}
                </p>
                {buradaki.length > 0 ? (
                  <ul className="flex flex-col gap-2">
                    {buradaki.map((b) => yorumKarti(b.yorum, b.no, true))}
                  </ul>
                ) : null}
              </div>
            );
          })}

          {yerlesim.genel.length > 0 ? (
            <div className="max-w-[760px]">
              <h3 className="text-[18px]">Genel notlar</h3>
              <ul className="mt-2 flex flex-col gap-2">
                {yerlesim.genel.map((g) => yorumKarti(g.yorum, g.no, false))}
              </ul>
            </div>
          ) : null}
          {tumSirali.length === 0 ? <p>Bütün yorumları kaldırdınız.</p> : null}
        </div>
      </TaslakBolum>

      <div>
        <TaslakBolum
          id="ogrenciye-not"
          baslik="Öğrenciye not"
          onayli={kayit.onay.not}
          onOnayla={() => {
            if (kayit.not.trim()) guncelle((k) => ({ ...k, onay: { ...k.onay, not: true } }));
          }}
          eylemler={
            // Always there: on a draft note one click approves and copies it.
            <Button
              disabled={!kayit.not.trim()}
              onClick={() => {
                guncelle((k) => ({ ...k, onay: { ...k.onay, not: true } }));
                void kopyala("not", kayit.not.trim());
              }}
            >
              {kopyalanan === "not" ? (
                <ClipboardCheck strokeWidth={1.75} aria-hidden />
              ) : (
                <Copy strokeWidth={1.75} aria-hidden />
              )}
              {kopyalanan === "not"
                ? "Kopyalandı"
                : kayit.onay.not
                  ? "Notu kopyala"
                  : "Notu onayla ve kopyala"}
            </Button>
          }
        >
          <label htmlFor={`${kimlik}-not`} className="sr-only">
            Öğrenciye not
          </label>
          <Textarea
            id={`${kimlik}-not`}
            rows={6}
            maxLength={1200}
            value={kayit.not}
            onChange={(e) => {
              const v = e.target.value;
              guncelle((k) => ({ ...k, not: v, onay: { ...k.onay, not: false } }));
            }}
          />
        </TaslakBolum>
      </div>

      <div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={() => void kopyala("tum", tumMetin(kayit, tumSirali))}>
            {kopyalanan === "tum" ? (
              <ClipboardCheck strokeWidth={1.75} aria-hidden />
            ) : (
              <Copy strokeWidth={1.75} aria-hidden />
            )}
            {kopyalanan === "tum" ? "Kopyalandı" : "Tümünü kopyala"}
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost">Yeni değerlendirme</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Bu değerlendirme silinsin mi?</AlertDialogTitle>
                <AlertDialogDescription>
                  Yeni değerlendirme için kompozisyon, puanlar, yorumlar ve not silinir. Saklamak
                  isterseniz önce kopyalayın.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Vazgeç</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    setKayit(null);
                    setTaslak((t) => taslakSifirla(t, varsayilan));
                    setGeriAl(null);
                    setOrnekDurumu("yok");
                    setEklenenPlanId(null);
                    setFormHata(null);
                    setKisiselUyari(false);
                    hatayiTemizle();
                    window.scrollTo({ top: 0 });
                  }}
                >
                  Değerlendirmeyi sil
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <span aria-live="polite" className="sr-only">
            {kopyalanan ? "Panoya kopyalandı." : ""}
          </span>
        </div>
        <p className="mt-2 text-[15px] text-ikincil">
          Onaylanmayan bölümler kopyada “(taslak)” olarak işaretlenir.
        </p>
      </div>
      {tespit ? (
        <EtkinlikEkle
          acik={planaEkleAcik}
          adaylar={adayPlanlar}
          aciklama={planAciklamasi}
          onceHazirla={eslesenPlanlar.length === 0 && anahtar === tespit.anahtar}
          onKapat={() => setPlanaEkleAcik(false)}
          onEkle={(planId, sureler) => {
            // Into the chosen plan, as a draft section; the same finding is never added twice.
            planlariDegistir((d) =>
              planDegistir(
                d,
                planId,
                (k) => ({
                  ...k,
                  plan: sureler ? sureleriUygula(k.plan, sureler) : k.plan,
                  ekler: ekEkle(k.ekler, tespit.sinyalId, tespit),
                }),
                Date.now(),
              ),
            );
            durumDegistir(tespit.sinyalId, "eklendi");
            setEklenenPlanId(planId);
            setPlanaEkleAcik(false);
          }}
        />
      ) : null}
    </div>
  );
}
