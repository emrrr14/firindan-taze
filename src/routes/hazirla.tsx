import { useMutation } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  AlertCircle,
  Check,
  ChevronDown,
  ClipboardCheck,
  Copy,
  Download,
  Info,
  Presentation,
  Printer,
} from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { Firinda } from "@/components/Firinda";
import { Blok } from "@/components/plan/Blok";
import { BlokIcerigi } from "@/components/plan/BlokIcerigi";
import { Sunum } from "@/components/plan/Sunum";
import { SinyalKarti } from "@/components/SinyalKarti";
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
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { dersPlani } from "@/lib/ders-plani.functions";
import {
  SERBEST_SATIRI,
  SerbestDersSema,
  SerbestKonuSema,
  dersAnahtari,
  dersSatiri,
  serbestMi,
  useDers,
  type Ders,
} from "@/lib/lesson-context";
import {
  blokAlanlari,
  blokBasligi,
  blokKisaAdi,
  bolumSayisi,
  bosOnay,
  duzenlemeyiKaydet,
  ekAlanlari,
  ekBasligi,
  ekCikar,
  ekEkle,
  ekOnayla,
  ekiDuzenle,
  ilerlemeMetni,
  onayliSayisi,
  onaysizBloklar,
  planMetni,
  tumEkleriOnayla,
  tumunuOnayla,
  yamaUygula,
} from "@/lib/plan-blocks";
import { planKaydiOku, planKaydiYaz, type PlanKaydi } from "@/lib/plan-kayit";
import { HATA_MESAJLARI, type BlokId, type HataKodu, type PlanGirdi } from "@/lib/plan-schema";
import { KAYNAK_ADLARI, dersinYeniSinyalleri, useSinyaller } from "@/lib/sinyaller";
import { resmiDayanak } from "@/lib/mufredat";
import { pptxIndir } from "@/lib/pptx";
import { useProgramBilgisi } from "@/lib/use-program";

const BASLIK = "Ders hazırlığı | Fırından Taze";
const ACIKLAMA = "Konu ve sınıftan, derse hazır bir plan taslağı. Her bölümü öğretmen onaylar.";

export const Route = createFileRoute("/hazirla")({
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
  component: HazirlaSayfasi,
});

const BEKLEME_MS = 45_000;

type Kayit = PlanKaydi;
type Hedef = "plan" | BlokId;

const saat = (zaman: number) =>
  new Date(zaman).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });

function HazirlaSayfasi() {
  const { ders, hazir, dersiAyarla, duzenleAyarla } = useDers();
  const { sinyaller, durumDegistir } = useSinyaller();
  const cagir = useServerFn(dersPlani);
  const istek = useMutation({ mutationFn: cagir });

  const [kayit, setKayit] = useState<Kayit | null>(null);
  const [okundu, setOkundu] = useState(false);
  const [sure, setSure] = useState<"40" | "80">("40");
  const [mesgul, setMesgul] = useState<Hedef | null>(null);
  const [hata, setHata] = useState<HataKodu | null>(null);
  // A block id, or the id of an added activity.
  const [duzenlenen, setDuzenlenen] = useState<string | null>(null);
  const [kopyalandi, setKopyalandi] = useState(false);
  const [silAcik, setSilAcik] = useState(false);
  const [sunumAcik, setSunumAcik] = useState(false);
  const sunumDugmesi = useRef<HTMLButtonElement>(null);
  const sunumOncesi = useRef(0);
  const [pptx, setPptx] = useState<"bos" | "hazirlaniyor" | "hata">("bos");
  const mesgulRef = useRef(false);
  const sonHedef = useRef<Hedef>("plan");
  const kayitRef = useRef<Kayit | null>(null);
  kayitRef.current = kayit;
  const kimlik = useId();

  useEffect(() => {
    setKayit(planKaydiOku());
    setOkundu(true);
  }, []);

  useEffect(() => {
    if (!okundu) return;
    planKaydiYaz(kayit);
  }, [kayit, okundu]);

  // A topic that could not be used is fixed by changing the lesson: its error goes with it.
  const seciliAnahtar = ders ? dersAnahtari(ders) : null;
  useEffect(() => {
    setHata((h) => (h === "konu" ? null : h));
  }, [seciliAnahtar]);

  // The official basis shown with the plan comes from the programme data, never from the model.
  const planGirdisi = kayit?.girdi;
  const planBilgisi = useProgramBilgisi(
    planGirdisi?.temaId ? planGirdisi.sinif : undefined,
    planGirdisi?.temaId,
    planGirdisi?.ciktiKodu,
  );
  // A plan without a theme (a typed topic, or one saved before the programme picker) says so.
  const serbestPlan = planGirdisi !== undefined && !planGirdisi.temaId;
  const resmi = serbestPlan ? SERBEST_SATIRI : planBilgisi ? resmiDayanak(planBilgisi) : null;

  async function iste(hedef: Hedef) {
    if (mesgulRef.current) return;
    const mevcut = kayitRef.current;
    let girdi: PlanGirdi;
    if (hedef === "plan") {
      if (!ders) return;
      const dakika = sure === "80" ? 80 : 40;
      girdi = serbestMi(ders)
        ? { sinif: ders.sinif, konu: ders.konu, sure: dakika }
        : {
            sinif: ders.sinif,
            konu: ders.konu,
            ders: ders.ders,
            dersKodu: ders.dersKodu,
            temaId: ders.temaId,
            sure: dakika,
            ...(ders.ciktiKodu ? { ciktiKodu: ders.ciktiKodu } : {}),
          };
    } else {
      if (!mevcut) return;
      girdi = mevcut.girdi;
    }
    // Without a theme the plan is regenerated from its topic, as a typed topic.
    const konu = SerbestKonuSema.safeParse(girdi.konu);
    if (!girdi.temaId && !konu.success) {
      sonHedef.current = hedef;
      setHata("konu");
      return;
    }
    const temel = girdi.temaId
      ? {
          sinif: girdi.sinif,
          temaId: girdi.temaId,
          sure: girdi.sure,
          ...(girdi.ciktiKodu ? { ciktiKodu: girdi.ciktiKodu } : {}),
        }
      : { sinif: girdi.sinif, konu: konu.success ? konu.data : girdi.konu, sure: girdi.sure };

    mesgulRef.current = true;
    sonHedef.current = hedef;
    setMesgul(hedef);
    setHata(null);
    setDuzenlenen(null);
    // After 45 s the wait ends for the teacher; a late answer is still shown.
    const sayac = window.setTimeout(() => setHata("timeout"), BEKLEME_MS);
    try {
      const sonuc = await istek.mutateAsync({
        data: hedef === "plan" || !mevcut ? temel : { ...temel, sadece: hedef, plan: mevcut.plan },
      });
      if (!sonuc.ok) {
        setHata(sonuc.hata);
      } else if (sonuc.tur === "plan") {
        setHata(null);
        setKayit({ plan: sonuc.plan, onay: bosOnay(), girdi, ekler: [] });
      } else if (hedef !== "plan") {
        setHata(null);
        const yama = sonuc.yama;
        setKayit((k) =>
          k
            ? {
                ...k,
                plan: yamaUygula(k.plan, hedef, yama),
                onay: { ...k.onay, [hedef]: false },
              }
            : k,
        );
      }
    } catch {
      setHata("network");
    } finally {
      window.clearTimeout(sayac);
      mesgulRef.current = false;
      setMesgul(null);
    }
  }

  async function kopyala() {
    if (!kayit) return;
    try {
      await navigator.clipboard.writeText(
        planMetni(kayit.plan, kayit.onay, kayit.girdi, resmi, kayit.ekler),
      );
      setKopyalandi(true);
      window.setTimeout(() => setKopyalandi(false), 2500);
    } catch {
      setKopyalandi(false);
    }
  }

  function sunumuBaslat() {
    sunumOncesi.current = window.scrollY;
    setSunumAcik(true);
    // Real fullscreen when the browser allows it; the layer works without it.
    try {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    } catch {
      // No fullscreen here.
    }
  }

  function sunumuKapat() {
    setSunumAcik(false);
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  }

  async function pptxHazirla() {
    if (!kayit || pptx === "hazirlaniyor") return;
    setPptx("hazirlaniyor");
    try {
      await pptxIndir(kayit.plan, kayit.onay, kayit.girdi);
      setPptx("bos");
    } catch {
      setPptx("hata");
    }
  }

  const hataKutusu = hata ? (
    <div
      role="alert"
      className="yazdirma-gizle mt-4 grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-card border border-tugla bg-tugla-acik p-4"
    >
      <AlertCircle className="mt-0.5 size-5 text-tugla" strokeWidth={1.75} aria-hidden />
      <div className="min-w-0">
        <p className="text-tugla">{HATA_MESAJLARI[hata]}</p>
        {mesgul ? (
          <p className="mt-1 text-[15px]">
            Önceki istek hâlâ sürüyor; yanıt gelirse burada görünür.
          </p>
        ) : null}
        {hata === "konu" ? (
          // The same topic would fail again: the way on is another topic.
          <Button variant="outline" className="mt-3" onClick={() => duzenleAyarla(true)}>
            Konuyu değiştir
          </Button>
        ) : (
          <Button
            variant="outline"
            className="mt-3"
            disabled={mesgul !== null}
            onClick={() => void iste(sonHedef.current)}
          >
            Yeniden dene
          </Button>
        )}
      </div>
    </div>
  ) : null;

  if (!hazir || !okundu) {
    return (
      <div className="max-w-[760px]">
        <p className="text-[15px] text-ikincil">Öğretmen için</p>
        <h1 className="text-[28px] md:text-[32px]">Ders hazırlığı</h1>
        <div
          aria-hidden="true"
          className="mt-2 flex min-h-[54px] items-start pt-1.5 sm:min-h-[27px]"
        >
          <div className="h-4 w-full max-w-[34rem] rounded-full bg-hamur" />
        </div>
        <div
          aria-hidden="true"
          className="mt-6 h-[130px] rounded-card border border-cizgi bg-beyaz sm:h-[146px]"
        />
      </div>
    );
  }

  if (!kayit) {
    return (
      <div className="max-w-[760px]">
        <p className="text-[15px] text-ikincil">Öğretmen için</p>
        <h1 className="text-[28px] md:text-[32px]">Ders hazırlığı</h1>
        {!ders ? (
          <div className="mt-6 rounded-card border border-cizgi bg-beyaz p-5">
            <p>Plan hazırlamak için önce sınıfı ve konuyu seçin.</p>
            <Link
              to="/"
              className="mt-2 inline-flex min-h-11 items-center text-baglanti underline underline-offset-4 hover:text-cini-koyu"
            >
              Ders seç
            </Link>
          </div>
        ) : (
          <>
            <p className="mt-2 max-w-[70ch]">
              {dersSatiri(ders)} için bir plan taslağı hazırlanır. Her bölümü siz düzenler ve
              onaylarsınız.
            </p>
            {dersinYeniSinyalleri(sinyaller, seciliAnahtar).length > 0 ? (
              <p className="mt-2 max-w-[70ch] text-[15px] text-ikincil">
                Bu ders için öğrencilerden {dersinYeniSinyalleri(sinyaller, seciliAnahtar).length}{" "}
                sinyal var; plan hazırlanınca ekleyebilirsiniz.
              </p>
            ) : null}
            <form
              className="mt-6 rounded-card border border-cizgi bg-beyaz p-4 sm:p-6"
              onSubmit={(e) => {
                e.preventDefault();
                void iste("plan");
              }}
            >
              <Collapsible>
                <CollapsibleTrigger className="group inline-flex min-h-11 cursor-pointer items-center gap-2 font-medium text-kabuk">
                  İsteğe bağlı
                  <ChevronDown
                    className="size-5 text-ikincil transition-transform group-data-[state=open]:rotate-180"
                    strokeWidth={1.75}
                    aria-hidden
                  />
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <div className="grid gap-4 pb-4 pt-2 sm:grid-cols-[11rem]">
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor={`${kimlik}-sure`} className="font-medium">
                        Süre
                      </label>
                      <Select value={sure} onValueChange={(v) => setSure(v === "80" ? "80" : "40")}>
                        <SelectTrigger id={`${kimlik}-sure`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="40">40 dk</SelectItem>
                          <SelectItem value="80">80 dk</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </CollapsibleContent>
              </Collapsible>
              <div className="mt-2 flex flex-wrap items-center gap-4">
                <Button type="submit" disabled={mesgul !== null} className="w-full sm:w-auto">
                  Ders planını hazırla
                </Button>
                {mesgul && hata !== "timeout" ? (
                  <Firinda mesaj="Ders hedefleri, slayt içerikleri ve tartışma soruları hazırlanıyor…" />
                ) : null}
              </div>
            </form>
            {hataKutusu}
          </>
        )}
      </div>
    );
  }

  const { plan, onay, girdi, ekler } = kayit;
  const sayi = onayliSayisi(onay, ekler);
  const toplam = bolumSayisi(ekler);
  // What is left to approve, in plan order: the blocks, then the added activities.
  const onaysiz = [
    ...onaysizBloklar(onay).map((id) => ({ id: id as string, ad: blokBasligi(plan, id) })),
    ...ekler.flatMap((e, i) =>
      e.onayli ? [] : [{ id: `ek-${e.id}`, ad: ekBasligi(i, ekler.length) }],
    ),
  ];
  const yeniSinyaller = dersinYeniSinyalleri(sinyaller, dersAnahtari(girdi));
  const ekleriDegistir = (degisim: (e: Kayit["ekler"]) => Kayit["ekler"]) =>
    setKayit((k) => (k ? { ...k, ekler: degisim(k.ekler) } : k));
  // The saved plan can belong to a lesson other than the one in the strip.
  const baskaDers = ders !== null && dersAnahtari(ders) !== dersAnahtari(girdi);
  // Same theme, different outcome: the notice names the outcome so the two lines differ.
  const ayniTemaBaska =
    ders !== null && !serbestMi(ders) && ders.sinif === girdi.sinif && ders.temaId === girdi.temaId;
  const ozet = (d: { sinif: number; konu: string; ciktiKodu?: string | undefined }) =>
    `${d.sinif}. sınıf, ${d.konu}${
      d.ciktiKodu ? ` (${d.ciktiKodu})` : ayniTemaBaska ? " (temanın geneli)" : ""
    }`;
  const serbestPlanDersi = SerbestDersSema.safeParse({
    sinif: girdi.sinif,
    serbest: true,
    konu: girdi.konu,
  });
  const planDersi: Ders | null =
    girdi.temaId && girdi.dersKodu && girdi.ders
      ? {
          sinif: girdi.sinif,
          dersKodu: girdi.dersKodu,
          ders: girdi.ders,
          temaId: girdi.temaId,
          konu: girdi.konu,
          ...(girdi.ciktiKodu ? { ciktiKodu: girdi.ciktiKodu } : {}),
        }
      : !girdi.temaId && serbestPlanDersi.success
        ? serbestPlanDersi.data
        : null;

  const blok = (id: BlokId) => (
    <Blok
      key={id}
      baslik={blokBasligi(plan, id)}
      kisaAd={blokKisaAdi(id)}
      onayli={onay[id]}
      uretiliyor={mesgul === id && hata !== "timeout"}
      kilitli={mesgul !== null}
      duzenleniyor={duzenlenen === id}
      alanlar={blokAlanlari(plan, id)}
      // Opening the editor keeps the approval; only a real change sends the block back to draft.
      onDuzenle={() => setDuzenlenen(id)}
      onKaydet={(degerler) => {
        setKayit((k) => (k ? { ...k, ...duzenlemeyiKaydet(k.plan, k.onay, id, degerler) } : k));
        setDuzenlenen(null);
      }}
      onVazgec={() => setDuzenlenen(null)}
      onOnayla={() => setKayit((k) => (k ? { ...k, onay: { ...k.onay, [id]: true } } : k))}
      onOnayiGeriAl={() => setKayit((k) => (k ? { ...k, onay: { ...k.onay, [id]: false } } : k))}
      onYeniden={() => void iste(id)}
    >
      <BlokIcerigi plan={plan} id={id} />
    </Blok>
  );

  return (
    <div>
      <p className="yazdirma-gizle text-[15px] text-ikincil">Öğretmen için</p>
      <h1 className="text-[28px] md:text-[32px]">Ders hazırlığı</h1>
      <p className="mt-1">
        {dersSatiri(girdi)} ({girdi.sure} dk)
      </p>
      {serbestPlan ? (
        <p className="mt-1 max-w-[760px] text-[15px] text-ikincil">{SERBEST_SATIRI}</p>
      ) : planBilgisi?.odak ? (
        <p className="mt-1 max-w-[760px] text-[15px] text-ikincil">{resmi}</p>
      ) : planBilgisi && planBilgisi.cikti.length > 0 ? (
        <>
          <Collapsible className="yazdirma-gizle max-w-[760px]">
            <CollapsibleTrigger className="group inline-flex min-h-11 cursor-pointer items-center gap-2 text-left text-[15px] text-ikincil">
              Bu temanın MEB öğrenme çıktıları ({planBilgisi.cikti.length})
              <ChevronDown
                className="size-5 shrink-0 transition-transform group-data-[state=open]:rotate-180"
                strokeWidth={1.75}
                aria-hidden
              />
            </CollapsibleTrigger>
            <CollapsibleContent>
              <ul className="flex flex-col gap-1 pb-2 text-[15px] text-ikincil">
                {planBilgisi.cikti.map((c) => (
                  <li key={c.kod}>
                    {c.kod} {c.metin}
                  </li>
                ))}
              </ul>
            </CollapsibleContent>
          </Collapsible>
          <p className="mt-1 hidden text-[15px] print:block">{resmi}</p>
        </>
      ) : null}

      {baskaDers && ders ? (
        <div
          role="status"
          className="yazdirma-gizle mt-4 grid max-w-[760px] grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-card border border-yumusak-cizgi bg-yumusak p-4"
        >
          <Info className="mt-0.5 size-5 text-kabuk" strokeWidth={1.75} aria-hidden />
          <div className="min-w-0">
            <p>
              Bu plan {ozet(girdi)} için hazırlandı. Seçili ders: {ozet(ders)}.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {planDersi ? (
                <Button
                  variant="outline"
                  disabled={mesgul !== null}
                  onClick={() => dersiAyarla(planDersi)}
                >
                  Planın dersine dön
                </Button>
              ) : null}
              <Button variant="outline" disabled={mesgul !== null} onClick={() => setSilAcik(true)}>
                Seçili ders için yeni plan hazırla
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      <div className="yazdirma-gizle mt-5 max-w-[760px]">
        <p id={`${kimlik}-ilerleme`} aria-live="polite">
          {ilerlemeMetni(onay, ekler)}
        </p>
        <div
          role="progressbar"
          aria-labelledby={`${kimlik}-ilerleme`}
          aria-valuemin={0}
          aria-valuemax={toplam}
          aria-valuenow={sayi}
          className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-cizgi"
        >
          <div
            className="h-full rounded-full bg-bal transition-[width] duration-200"
            style={{ width: `${(sayi / toplam) * 100}%` }}
          />
        </div>
      </div>

      {hataKutusu}

      <article className="mt-6">
        <svg
          aria-hidden="true"
          className="yazdirma-gizle block h-[13px] w-full"
          preserveAspectRatio="none"
        >
          <defs>
            <pattern id="tarak" width="26" height="13" patternUnits="userSpaceOnUse">
              <path
                d="M0 13A13 12 0 0 1 26 13Z"
                fill="var(--beyaz)"
                stroke="var(--cizgi)"
                strokeWidth="1"
              />
            </pattern>
          </defs>
          <rect width="100%" height="13" fill="url(#tarak)" />
        </svg>
        <div className="flex flex-col gap-8 rounded-b-card border border-t-0 border-cizgi bg-beyaz p-4 sm:p-6 print:border-0 print:p-0">
          <div className="grid items-start gap-4 lg:grid-cols-2">
            {blok("hedefler")}
            {blok("kavramlar")}
          </div>

          <section aria-labelledby={`${kimlik}-slaytlar`}>
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <h2 id={`${kimlik}-slaytlar`} className="text-[22px]">
                5 slayt
              </h2>
              <Button
                ref={sunumDugmesi}
                variant="outline"
                className="yazdirma-gizle"
                onClick={sunumuBaslat}
              >
                <Presentation strokeWidth={1.75} aria-hidden />
                Sunumu başlat
              </Button>
            </div>
            <div className="mt-3 grid items-start gap-4 lg:grid-cols-2">
              {(["slayt1", "slayt2", "slayt3", "slayt4", "slayt5"] as const).map(blok)}
            </div>
          </section>

          <div className="grid items-start gap-4 lg:grid-cols-2">
            {blok("sorular")}
            {blok("yanilgi")}
          </div>

          {ekler.length > 0 ? (
            <div className="grid items-start gap-4 lg:grid-cols-2">
              {ekler.map((ek, i) => {
                const baslik = ekBasligi(i, ekler.length);
                return (
                  <Blok
                    key={ek.id}
                    baslik={baslik}
                    kisaAd={baslik}
                    onayli={ek.onayli}
                    uretiliyor={false}
                    kilitli={mesgul !== null}
                    duzenleniyor={duzenlenen === `ek-${ek.id}`}
                    alanlar={ekAlanlari(ek)}
                    onDuzenle={() => setDuzenlenen(`ek-${ek.id}`)}
                    onKaydet={(degerler) => {
                      ekleriDegistir((e) => ekiDuzenle(e, ek.id, degerler));
                      setDuzenlenen(null);
                    }}
                    onVazgec={() => setDuzenlenen(null)}
                    onOnayla={() => ekleriDegistir((e) => ekOnayla(e, ek.id))}
                    onOnayiGeriAl={() => ekleriDegistir((e) => ekOnayla(e, ek.id, false))}
                    onCikar={() => ekleriDegistir((e) => ekCikar(e, ek.id))}
                  >
                    <p>
                      <span className="font-medium">Kavram yanılgısı: </span>
                      {ek.yanilgi}
                    </p>
                    <p className="mt-2">
                      <span className="font-medium">Etkinlik (5 dk): </span>
                      {ek.etkinlik}
                    </p>
                  </Blok>
                );
              })}
            </div>
          ) : null}

          <div className="grid max-w-[760px] grid-cols-[auto_minmax(0,1fr)] gap-3 border-t border-cizgi pt-4">
            <Info className="mt-1 size-5 text-ikincil" strokeWidth={1.75} aria-hidden />
            <p>
              <span className="font-medium">Kontrol notu: </span>
              {plan.kontrolNotu}
            </p>
          </div>
        </div>
      </article>

      {yeniSinyaller.length > 0 ? (
        <section
          aria-labelledby={`${kimlik}-sinyaller`}
          className="yazdirma-gizle mt-8 max-w-[760px]"
        >
          <h2 id={`${kimlik}-sinyaller`} className="text-[22px]">
            Öğrencilerden gelen sinyaller
          </h2>
          <ul className="mt-3 flex flex-col gap-3">
            {yeniSinyaller.map((s) => (
              <li key={s.id}>
                <SinyalKarti
                  yanilgi={s.yanilgi}
                  etkinlik={s.etkinlik}
                  ust={`Kaynak: ${KAYNAK_ADLARI[s.kaynak]} · ${saat(s.zaman)}`}
                >
                  <Button
                    variant="secondary"
                    onClick={() => {
                      ekleriDegistir((e) => ekEkle(e, s.id, s));
                      durumDegistir(s.id, "eklendi");
                    }}
                  >
                    Ders planına ekle
                  </Button>
                  <Button variant="outline" onClick={() => durumDegistir(s.id, "yoksayildi")}>
                    Yok say
                  </Button>
                </SinyalKarti>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[15px] text-ikincil">
            Yapay zekâ taslağıdır. Öğrencinin yazdıkları gösterilmez. Bu prototipte sinyaller
            yalnızca bu tarayıcıdaki sohbet ve değerlendirmelerden gelir.
          </p>
        </section>
      ) : null}

      {onaysiz.length > 0 ? (
        <div className="yazdirma-gizle mt-5">
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button disabled={mesgul !== null}>
                <Check strokeWidth={1.75} aria-hidden />
                Tümünü inceleyip onayla
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Kalan {onaysiz.length} bölüm onaylansın mı?</AlertDialogTitle>
                <AlertDialogDescription asChild>
                  <div className="text-left text-[16px] text-kabuk">
                    <ul className="list-disc space-y-0.5 pl-5">
                      {onaysiz.map((b) => (
                        <li key={b.id}>{b.ad}</li>
                      ))}
                    </ul>
                    <p className="mt-3">Onayladıktan sonra da her bölümü düzenleyebilirsiniz.</p>
                  </div>
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Vazgeç</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() =>
                    setKayit((k) =>
                      k ? { ...k, onay: tumunuOnayla(k.onay), ekler: tumEkleriOnayla(k.ekler) } : k,
                    )
                  }
                >
                  {onaysiz.length} bölümü onayla
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      ) : null}

      <div className="yazdirma-gizle mt-5 flex flex-wrap items-center gap-2">
        <Button variant="outline" onClick={() => void kopyala()}>
          {kopyalandi ? (
            <ClipboardCheck strokeWidth={1.75} aria-hidden />
          ) : (
            <Copy strokeWidth={1.75} aria-hidden />
          )}
          {kopyalandi ? "Kopyalandı" : "Kopyala"}
        </Button>
        <Button variant="outline" onClick={() => window.print()}>
          <Printer strokeWidth={1.75} aria-hidden />
          Yazdır
        </Button>
        <Button
          variant="outline"
          disabled={pptx === "hazirlaniyor"}
          onClick={() => void pptxHazirla()}
        >
          <Download strokeWidth={1.75} aria-hidden />
          {pptx === "hazirlaniyor" ? "PPTX hazırlanıyor…" : "PPTX indir"}
        </Button>
        <AlertDialog open={silAcik} onOpenChange={setSilAcik}>
          <AlertDialogTrigger asChild>
            <Button variant="ghost" disabled={mesgul !== null}>
              Yeni plan
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Bu plan silinsin mi?</AlertDialogTitle>
              <AlertDialogDescription>
                Yeni plan için bu plan ve onaylarınız silinir. Saklamak isterseniz önce kopyalayın.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Vazgeç</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  setKayit(null);
                  setHata(null);
                  setDuzenlenen(null);
                  window.scrollTo({ top: 0 });
                }}
              >
                Planı sil
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        <span aria-live="polite" className="sr-only">
          {kopyalandi ? "Plan panoya kopyalandı." : ""}
        </span>
      </div>
      {pptx === "hata" ? (
        <p
          role="alert"
          className="yazdirma-gizle mt-2 flex items-start gap-1.5 text-[15px] text-tugla"
        >
          <AlertCircle className="mt-1 size-4 shrink-0" strokeWidth={1.75} aria-hidden />
          <span>PPTX dosyası hazırlanamadı. Yeniden deneyin ya da planı kopyalayın.</span>
        </p>
      ) : null}
      <Sunum
        plan={plan}
        onay={onay}
        acik={sunumAcik}
        onKapat={sunumuKapat}
        onOdakDonsun={() => {
          // Back where the teacher was: same button, same scroll position.
          sunumDugmesi.current?.focus({ preventScroll: true });
          window.scrollTo({ top: sunumOncesi.current });
        }}
      />
      {sayi < toplam ? (
        <p className="yazdirma-gizle mt-2 text-[15px] text-ikincil">
          Onaylanmayan bölümler kopyada ve çıktıda “(taslak)” olarak işaretlenir.
        </p>
      ) : null}

      {!baskaDers ? (
        <ul className="yazdirma-gizle mt-6 flex flex-col gap-1">
          <li>
            <Link
              to="/sor"
              className="inline-flex min-h-11 items-center text-baglanti underline underline-offset-4 hover:text-cini-koyu"
            >
              Bu konuda öğrenci sohbetini aç
            </Link>
          </li>
          <li>
            <Link
              to="/degerlendir"
              className="inline-flex min-h-11 items-center text-baglanti underline underline-offset-4 hover:text-cini-koyu"
            >
              Bu konuda kompozisyon değerlendir
            </Link>
          </li>
        </ul>
      ) : null}
    </div>
  );
}
