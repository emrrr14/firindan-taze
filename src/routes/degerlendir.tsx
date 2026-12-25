import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Check, ClipboardCheck, Copy, Info, Minus, Pencil, Plus } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { z } from "zod";

import { AlanHatasi } from "@/components/AlanHatasi";
import { Gerekce, TUR_ADI, YorumKarti } from "@/components/degerlendir/YorumKarti";
import { DersGerekli } from "@/components/DersGerekli";
import { Firinda } from "@/components/Firinda";
import { HataKutusu } from "@/components/HataKutusu";
import { Kirintilar } from "@/components/Kirintilar";
import { SinyalKarti } from "@/components/SinyalKarti";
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
  enAzKelime,
  kelimeSayisi,
  kisaMesaji,
} from "@/lib/kompozisyon-schema";
import { dersAnahtari, dersSatiri, useDers } from "@/lib/lesson-context";
import { ORNEK_KOMPOZISYON, ORNEK_YONERGE } from "@/lib/ornek-kompozisyon";
import { ekEkle } from "@/lib/plan-blocks";
import { planKaydiOku, planKaydiYaz } from "@/lib/plan-kayit";
import { sinyalKaydet, useSinyaller } from "@/lib/sinyaller";
import { useIstek } from "@/lib/use-istek";
import { useOturumTaslagi } from "@/lib/use-taslak";
import { cn } from "@/lib/utils";

const BASLIK = "Kompozisyon değerlendirme | Fırından Taze";
const ACIKLAMA = "Kompozisyonu yapıştır, yapılandırılmış geri bildirim al.";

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

// sessionStorage only: the result contains student writing.
const ANAHTAR = "firindan-taze:degerlendirme";
// The essay being pasted, before it is sent: it survives a move to another tool.
const TASLAK_ANAHTARI = "firindan-taze:kompozisyon-taslak";

const YorumSema = z.object({
  id: z.number(),
  alinti: z.string(),
  tur: z.enum(["guclu", "gelistir"]),
  yorum: z.string(),
  ornek: z.string().optional(),
});
type Yorum = z.infer<typeof YorumSema>;

const KayitSema = z.object({
  sinif: z.number(),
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
  /** A misconception seen in the essay, and the signal (for which lesson) that holds it. */
  tespit: z
    .object({
      sinyalId: z.string(),
      anahtar: z.string(),
      yanilgi: z.string(),
      etkinlik: z.string(),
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
    ...k.olcutler.map((o, i) => `- ${OLCUT_ADLARI[i] ?? ""}: ${o.puan} / 5. ${o.gerekce}`),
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
  const { ders, hazir } = useDers();
  const cagir = useServerFn(kompozisyon);
  const { mesgul, hata, calistir, hatayiTemizle } = useIstek(cagir);
  const kimlik = useId();

  const [kayit, setKayit] = useState<Kayit | null>(null);
  const [okundu, setOkundu] = useState(false);
  const [metin, setMetin] = useOturumTaslagi(TASLAK_ANAHTARI, 6000);
  const [yonerge, setYonerge] = useState("");
  const [formHata, setFormHata] = useState<string | null>(null);
  const [kopyalanan, setKopyalanan] = useState<"not" | "tum" | null>(null);
  const [kisiselUyari, setKisiselUyari] = useState(false);
  // The chosen mark-and-comment pair stays highlighted until another is chosen.
  const [secili, setSecili] = useState<number | null>(null);
  const [uzerinde, setUzerinde] = useState<number | null>(null);
  const metinRef = useRef<HTMLTextAreaElement>(null);
  const { sinyaller, durumDegistir, yenile } = useSinyaller();
  // The lesson of the saved plan, to know whether a finding can go straight into it.
  const [planAnahtari, setPlanAnahtari] = useState<string | null>(null);

  useEffect(() => {
    setKayit(kayitOku());
    const plan = planKaydiOku();
    setPlanAnahtari(plan ? dersAnahtari(plan.girdi) : null);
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

  const konu = ders?.konu;
  // The assignment prompt follows the lesson: it resets whenever the topic changes.
  const varsayilanYonerge = konu ? `Konu: ${konu}`.slice(0, 200) : "";
  useEffect(() => {
    setYonerge(varsayilanYonerge);
  }, [varsayilanYonerge]);

  const kelime = kelimeSayisi(metin);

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
    const veri = await calistir({ sinif: ders.sinif, yonerge: y, metin: temiz });
    if (!veri) return;
    if (!("olcutler" in veri)) {
      setFormHata(veri.durum === "kisa" ? kisaMesaji(ders.sinif) : KOMPOZISYON_DEGIL_MESAJI);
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
        ...(tespit && sinyalId ? { tespit: { ...tespit, sinyalId } } : {}),
        sinif: ders.sinif,
        yonerge: y,
        metin: temiz,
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
      // The essay now lives in the result; the draft copy is no longer needed.
      setMetin("");
    }
  }

  function gonder(e: FormEvent) {
    e.preventDefault();
    if (!ders) return;
    if (kelime < enAzKelime(ders.sinif)) {
      setFormHata(kisaMesaji(ders.sinif));
      metinRef.current?.focus();
      return;
    }
    setFormHata(null);
    void hazirla();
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

  if (!hazir || !okundu) {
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
      <div className="max-w-[760px]">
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
              className="mt-6 flex flex-col gap-4 rounded-card border border-cizgi bg-beyaz p-4 sm:p-6"
            >
              <div className="flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-3">
                  <label htmlFor={`${kimlik}-metin`} className="font-medium">
                    Kompozisyon
                  </label>
                  <span className="text-[15px] text-ikincil">{kelime} kelime</span>
                </div>
                <Textarea
                  ref={metinRef}
                  id={`${kimlik}-metin`}
                  rows={10}
                  maxLength={6000}
                  value={metin}
                  aria-invalid={formHata || kisiselUyari ? true : undefined}
                  aria-describedby={`${kimlik}-ipucu ${kimlik}-kisisel ${kimlik}-hata`}
                  onChange={(e) => {
                    setMetin(e.target.value);
                    setFormHata(null);
                    setKisiselUyari(false);
                  }}
                />
                <p id={`${kimlik}-ipucu`} className="text-[15px] text-ikincil">
                  Öğrencinin adını yazmayın.
                </p>
                <AlanHatasi id={`${kimlik}-kisisel`}>
                  {kisiselUyari
                    ? "Metinde telefon, e-posta ya da kimlik numarası var gibi görünüyor. Göndermeden önce silin."
                    : null}
                </AlanHatasi>
                <AlanHatasi id={`${kimlik}-hata`}>{formHata}</AlanHatasi>
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor={`${kimlik}-yonerge`} className="font-medium">
                  Ödev yönergesi <span className="font-normal text-ikincil">(isteğe bağlı)</span>
                </label>
                <Input
                  id={`${kimlik}-yonerge`}
                  value={yonerge}
                  maxLength={200}
                  autoComplete="off"
                  onChange={(e) => {
                    setYonerge(e.target.value);
                  }}
                />
              </div>
              <div>
                <Button
                  type="button"
                  variant="link"
                  className="px-0"
                  onClick={() => {
                    setMetin(ORNEK_KOMPOZISYON);
                    setYonerge(ORNEK_YONERGE);
                    setFormHata(null);
                    setKisiselUyari(false);
                  }}
                >
                  Örnek kompozisyonu dene
                </Button>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <Button type="submit" disabled={mesgul} className="w-full sm:w-auto">
                  Geri bildirim hazırla
                </Button>
                {mesgul && hata !== "timeout" ? (
                  <Firinda mesaj="Metin analiz ediliyor, geri bildirim hazırlanıyor…" />
                ) : null}
              </div>
            </form>
            <div className="mt-4">
              <HataKutusu hata={hata} mesgul={mesgul} onYeniden={() => void hazirla()} />
            </div>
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

  // Straight into the plan saved for the same lesson, as a draft section.
  function planaEkle() {
    if (!tespit) return;
    const plan = planKaydiOku();
    if (!plan || dersAnahtari(plan.girdi) !== tespit.anahtar) {
      setPlanAnahtari(plan ? dersAnahtari(plan.girdi) : null);
      return;
    }
    planKaydiYaz({ ...plan, ekler: ekEkle(plan.ekler, tespit.sinyalId, tespit) });
    durumDegistir(tespit.sinyalId, "eklendi");
  }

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
        <p className="mt-1">
          {kayit.sinif}. sınıf{kayit.yonerge ? `, ${kayit.yonerge}` : ""}
        </p>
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
      </div>

      <div>
        <TaslakBolum
          baslik="Ölçütler"
          onayli={kayit.onay.olcutler}
          onOnayla={() => guncelle((k) => ({ ...k, onay: { ...k.onay, olcutler: true } }))}
        >
          <ul className="grid gap-3 sm:grid-cols-2 min-[68.75rem]:grid-cols-4">
            {kayit.olcutler.map((o, i) => {
              const ad = OLCUT_ADLARI[i] ?? "";
              return (
                <li
                  key={ad}
                  className="flex h-full flex-col rounded-control border border-cizgi bg-beyaz p-3"
                >
                  <h3 className="text-[18px]">{ad}</h3>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                    <Kirintilar dolu={o.puan} toplam={5} />
                    <span className="font-medium">{o.puan} / 5</span>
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
              const Simge = b.yorum.tur === "guclu" ? Check : Pencil;
              parcalar.push(
                <mark
                  key={b.yorum.id}
                  onMouseEnter={() => setUzerinde(b.yorum.id)}
                  onMouseLeave={() => setUzerinde(null)}
                  className={cn(
                    "rounded-[4px] box-decoration-clone px-0.5 py-0.5 text-kabuk",
                    b.yorum.tur === "guclu"
                      ? "bg-fistik-acik"
                      : "bg-tereyagi underline decoration-karamel decoration-2 underline-offset-4",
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
                      b.yorum.tur === "guclu" ? "text-fistik" : "text-karamel",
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
                className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-6"
              >
                <p className="max-w-[70ch] rounded-control bg-beyaz px-3 py-2 leading-[1.9] lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:self-start lg:overflow-y-auto">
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
        {tespit && (sinyalDurumu === "yeni" || sinyalDurumu === "eklendi") ? (
          <div className="mt-4 max-w-[760px]">
            <SinyalKarti yanilgi={tespit.yanilgi} etkinlik={tespit.etkinlik}>
              {sinyalDurumu === "eklendi" ? (
                <p role="status">
                  Plana eklendi.{" "}
                  <Link
                    to="/hazirla"
                    className="inline-flex min-h-11 items-center text-baglanti underline underline-offset-4 hover:text-cini-koyu"
                  >
                    Planı aç
                  </Link>
                </p>
              ) : (
                <>
                  {planAnahtari === tespit.anahtar ? (
                    <Button variant="secondary" onClick={planaEkle}>
                      Ders planına ekle
                    </Button>
                  ) : (
                    <p className="text-[15px]">
                      Ders planı hazırlanınca Hazırla sayfasında görünecek.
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
            </SinyalKarti>
          </div>
        ) : null}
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
                    setMetin("");
                    setYonerge(varsayilanYonerge);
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
    </div>
  );
}
