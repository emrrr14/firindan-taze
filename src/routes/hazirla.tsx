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
  Clock,
  FolderOpen,
  Info,
  Presentation,
  Printer,
  Save,
} from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { Firinda } from "@/components/Firinda";
import { Blok } from "@/components/plan/Blok";
import { BlokIcerigi } from "@/components/plan/BlokIcerigi";
import { BolumGezinme, type Bolum } from "@/components/plan/BolumGezinme";
import { bolumeGit } from "@/lib/bolume-git";
import { OrtancaOrnegi } from "@/components/plan/OrtancaOrnegi";
import { Planlarim } from "@/components/plan/Planlarim";
import { EtkinlikEkle, SureDuzeni } from "@/components/plan/SureDiyaloglari";
import { Sunum } from "@/components/plan/Sunum";
import { RehberGorseli } from "@/components/RehberGorseli";
import { RehberOnerisi } from "@/components/RehberOnerisi";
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
  SerbestKonuSema,
  dersAnahtari,
  dersSatiri,
  serbestMi,
  useDers,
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
  slaytAl,
  slaytSirasi,
  tumEkleriOnayla,
  tumunuOnayla,
  yamaUygula,
  cevapNotu,
  gorselSecenekleri,
  gorseliAyarla,
} from "@/lib/plan-blocks";
import { planDenetle, type Uyari } from "@/lib/plan-denetim";
import {
  PLAN_SINIRI,
  dersinPlanlari,
  gorunenPlan,
  planAc,
  planAdlandir,
  planDegistir,
  planEkle,
  planKopyala,
  planSil,
  planinDersi,
  yeniKimlik,
  type PlanIcerigi,
  type PlanKaydi,
} from "@/lib/plan-kayit";
import { HATA_MESAJLARI, type BlokId, type HataKodu, type PlanGirdi } from "@/lib/plan-schema";
import { hazirlaYeri, oneCikanUyari, oneriyiKapat, uyariAnahtari, uyariMetni } from "@/lib/rehber";
import { KAYNAK_ADLARI, dersinYeniSinyalleri, useSinyaller, type Sinyal } from "@/lib/sinyaller";
import {
  EN_AZ_SLAYT_SURESI,
  ekSuresi,
  hedefiKorumaOnerisi,
  sureEtiketi,
  sureOzeti,
  sureleriUygula,
} from "@/lib/sure";
import { planlariDegistir, planlariOku, usePlanlar } from "@/lib/use-planlar";
import { cevrimici } from "@/lib/use-istek";
import { rehberiDegistir, useGecikmeli, useKutlama, useRehber } from "@/lib/use-rehber";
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
const SLAYT_IDLERI = ["slayt1", "slayt2", "slayt3", "slayt4", "slayt5"] as const;

type Kayit = PlanKaydi;
type Hedef = "plan" | BlokId;

const saat = (zaman: number) =>
  new Date(zaman).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });

function HazirlaSayfasi() {
  const { ders, hazir, dersiAyarla, duzenleAyarla } = useDers();
  const { sinyaller, durumDegistir } = useSinyaller();
  const { okundu, depo, okunamayan, durum: depoDurumu, yazilamadi } = usePlanlar();
  const cagir = useServerFn(dersPlani);
  const istek = useMutation({ mutationFn: cagir });

  const [sure, setSure] = useState<"40" | "80">("40");
  const [mesgul, setMesgul] = useState<Hedef | null>(null);
  const [hata, setHata] = useState<HataKodu | null>(null);
  // A block id, or the id of an added activity.
  const [duzenlenen, setDuzenlenen] = useState<string | null>(null);
  const [kopyalandi, setKopyalandi] = useState(false);
  const [sunumAcik, setSunumAcik] = useState(false);
  const sunumDugmesi = useRef<HTMLButtonElement>(null);
  const sunumOncesi = useRef(0);
  const [pptx, setPptx] = useState<"bos" | "hazirlaniyor" | "hata">("bos");
  const mesgulRef = useRef(false);
  // The number of the running request: a cancelled request's answer is dropped.
  const istekSirasi = useRef(0);
  const sonHedef = useRef<Hedef>("plan");
  const kimlik = useId();
  const [planlarimAcik, setPlanlarimAcik] = useState(false);
  // The form for a new plan is on screen although the lesson already has a plan.
  const [yeniPlan, setYeniPlan] = useState(false);
  // A plan opened from "Planlarım" whose lesson cannot be put in the strip.
  const [acilanId, setAcilanId] = useState<string | null>(null);
  // Said once when something happened to a plan that is not the one on screen.
  const [bilgi, setBilgi] = useState<string | null>(null);
  // The signal the teacher is adding to the plan, while the dialog asks how.
  const [eklenecek, setEklenecek] = useState<Sinyal | null>(null);
  const [sureDuzeniAcik, setSureDuzeniAcik] = useState(false);

  // The guide: what it has been told to close, where it was followed to, and the open example.
  const rehber = useRehber();
  const { kutlama, kutla, birak: kutlamayiBirak } = useKutlama();
  const bekleniyor = useGecikmeli(mesgul !== null && hata !== "timeout");
  const [susturulan, setSusturulan] = useState<string | null>(null);
  const [gidilenUyari, setGidilenUyari] = useState<string | null>(null);
  const [acikOrnek, setAcikOrnek] = useState<string | null>(null);
  const [kartEkranda, setKartEkranda] = useState(false);
  const ornekKimligi = `${kimlik}-ornek`;

  // The page follows the lesson in the strip: its plan, or the form for a new one. A topic
  // that could not be used is fixed by changing the lesson, so its error goes with it.
  const seciliAnahtar = ders ? dersAnahtari(ders) : null;
  const seciliAnahtarRef = useRef(seciliAnahtar);
  seciliAnahtarRef.current = seciliAnahtar;
  useEffect(() => {
    setHata((h) => (h === "konu" ? null : h));
    setYeniPlan(false);
    setAcilanId(null);
    setDuzenlenen(null);
  }, [seciliAnahtar]);

  const kayit: Kayit | null = yeniPlan
    ? null
    : acilanId !== null
      ? (depo.planlar.find((p) => p.id === acilanId) ?? null)
      : gorunenPlan(depo, seciliAnahtar);
  const kayitRef = useRef<Kayit | null>(null);
  kayitRef.current = kayit;

  const planiDegistir = (id: string, degisim: (k: Kayit) => PlanIcerigi) =>
    planlariDegistir((d) => planDegistir(d, id, degisim, Date.now()));

  /** Opens a saved plan and puts its lesson in the strip, so the other tools follow it. */
  function planiAc(id: string) {
    const hedef = planlariOku().planlar.find((p) => p.id === id);
    if (!hedef) return;
    planlariDegistir((d) => planAc(d, id));
    setHata(null);
    setBilgi(null);
    setDuzenlenen(null);
    setYeniPlan(false);
    const planDersi = planinDersi(hedef.girdi);
    if (!planDersi) {
      setAcilanId(id);
    } else {
      setAcilanId(null);
      if (dersAnahtari(planDersi) !== seciliAnahtarRef.current) dersiAyarla(planDersi);
    }
    window.scrollTo({ top: 0 });
  }

  function yeniPlanFormu() {
    setAcilanId(null);
    setYeniPlan(true);
    setHata(null);
    setBilgi(null);
    setDuzenlenen(null);
    window.scrollTo({ top: 0 });
  }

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
      // An older plan is never dropped to make room: at the limit the teacher deletes one first.
      if (planlariOku().planlar.length >= PLAN_SINIRI) return;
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

    if (!cevrimici()) {
      // No connection: nothing is sent, and what is on the page stays as it is.
      sonHedef.current = hedef;
      setHata("network");
      return;
    }
    const no = ++istekSirasi.current;
    const guncel = () => no === istekSirasi.current;
    mesgulRef.current = true;
    sonHedef.current = hedef;
    setMesgul(hedef);
    setHata(null);
    setBilgi(null);
    setDuzenlenen(null);
    kutlamayiBirak();
    // After 45 s the wait ends for the teacher; a late answer is still shown.
    const sayac = window.setTimeout(() => {
      if (guncel()) setHata("timeout");
    }, BEKLEME_MS);
    try {
      const sonuc = await istek.mutateAsync({
        data: hedef === "plan" || !mevcut ? temel : { ...temel, sadece: hedef, plan: mevcut.plan },
      });
      // Cancelled meanwhile: the answer is dropped, nothing on the page changes.
      if (!guncel()) return;
      if (!sonuc.ok) {
        setHata(sonuc.hata);
      } else if (sonuc.tur === "plan") {
        setHata(null);
        // The answer becomes a plan of its own, for the lesson it was asked for: it never
        // lands on another lesson's plan, and no saved plan is replaced by it.
        const id = yeniKimlik();
        let eklenen: string | null = null;
        planlariDegistir((d) => {
          const yeni = planEkle(
            d,
            { plan: sonuc.plan, onay: bosOnay(), girdi, ekler: [] },
            id,
            Date.now(),
          );
          if (yeni === "dolu") return d;
          eklenen = yeni.planlar.find((p) => p.id === id)?.ad ?? "";
          return yeni;
        });
        if (eklenen === null) {
          setBilgi(
            `${PLAN_SINIRI} plan dolu olduğu için hazırlanan plan kaydedilemedi. Planlarım'dan bir planı silip yeniden deneyin.`,
          );
        } else {
          setYeniPlan(false);
          if (dersAnahtari(girdi) !== seciliAnahtarRef.current) {
            setBilgi(`Hazırlanan plan “${eklenen}” adıyla Planlarım'a kaydedildi.`);
          } else if (planDenetle(sonuc.plan, girdi.konu, !girdi.temaId).length === 0) {
            // Only a plan with nothing to look at gets the guide's nod.
            kutla(id, "yeni", "ilerleme");
          }
        }
      } else if (hedef !== "plan" && mevcut) {
        setHata(null);
        const yama = sonuc.yama;
        // Into the plan the section was asked for, whichever plan is on screen by now.
        planiDegistir(mevcut.id, (k) => ({
          ...k,
          plan: yamaUygula(k.plan, hedef, yama),
          onay: { ...k.onay, [hedef]: false },
        }));
      }
    } catch {
      if (guncel()) setHata("network");
    } finally {
      window.clearTimeout(sayac);
      if (guncel()) {
        mesgulRef.current = false;
        setMesgul(null);
      }
    }
  }

  /** "Vazgeç" while a draft is being prepared: the wait ends and the late answer is dropped. */
  function istegiIptalEt() {
    if (!mesgulRef.current) return;
    istekSirasi.current++;
    mesgulRef.current = false;
    setMesgul(null);
    setHata(null);
    setBilgi("İstek iptal edildi; plan olduğu gibi duruyor.");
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
      await pptxIndir(kayit.plan, kayit.onay, kayit.girdi, kayit.ekler);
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

  const planSayisi = depo.planlar.length;
  const planlarDolu = planSayisi >= PLAN_SINIRI;
  const planlarimDugmesi = (
    <Button variant="outline" className="yazdirma-gizle" onClick={() => setPlanlarimAcik(true)}>
      <FolderOpen strokeWidth={1.75} aria-hidden />
      Planlarım{planSayisi > 0 ? ` (${planSayisi})` : ""}
    </Button>
  );
  const ustBaslik = (
    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
      <div>
        <p className="yazdirma-gizle text-[15px] text-ikincil">Öğretmen için</p>
        <h1 className="text-[28px] md:text-[32px]">Ders hazırlığı</h1>
      </div>
      {planlarimDugmesi}
    </div>
  );
  // Storage refused the last save: the teacher is told at once, nothing is lost silently.
  const depoUyarisi = yazilamadi ? (
    <div
      role="alert"
      className="yazdirma-gizle mt-4 grid max-w-[760px] grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-card border border-tugla bg-tugla-acik p-4"
    >
      <AlertCircle className="mt-0.5 size-5 text-tugla" strokeWidth={1.75} aria-hidden />
      <p className="min-w-0">
        Son değişiklik bu tarayıcıya kaydedilemedi: depolama dolu ya da kapalı. Plan bu sekmede açık
        kalır; kaybetmemek için kopyalayın ya da PPTX olarak indirin. Yer açmak için Planlarım'dan
        eski bir planı silebilirsiniz.
      </p>
    </div>
  ) : null;
  const bilgiSatiri = bilgi ? (
    <p
      role="status"
      className="yazdirma-gizle mt-4 grid max-w-[760px] grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-card border border-yumusak-cizgi bg-yumusak p-4"
    >
      <Info className="mt-0.5 size-5 text-kabuk" strokeWidth={1.75} aria-hidden />
      <span className="min-w-0">{bilgi}</span>
    </p>
  ) : null;
  const planlarim = (
    <Planlarim
      acik={planlarimAcik}
      onAcikDegis={setPlanlarimAcik}
      depo={depo}
      gorunenId={kayit?.id ?? null}
      okunamayan={okunamayan}
      durum={depoDurumu}
      dersSecili={ders !== null}
      onAc={planiAc}
      onYeni={yeniPlanFormu}
      onKopyala={(id) => {
        const yeniId = yeniKimlik();
        planlariDegistir((d) => {
          const yeni = planKopyala(d, id, yeniId, Date.now());
          return yeni === "dolu" ? d : yeni;
        });
        planiAc(yeniId);
      }}
      onAdlandir={(id, ad) => planlariDegistir((d) => planAdlandir(d, id, ad, Date.now()))}
      onSil={(id) => {
        planlariDegistir((d) => planSil(d, id));
        if (acilanId === id) setAcilanId(null);
        setDuzenlenen(null);
      }}
    />
  );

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
    const dersinPlanSayisi = seciliAnahtar ? dersinPlanlari(depo, seciliAnahtar).length : 0;
    return (
      <div className="max-w-[760px]">
        {ustBaslik}
        {depoUyarisi}
        {bilgiSatiri}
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
            {dersinPlanSayisi > 0 ? (
              <p className="mt-2 max-w-[70ch] text-[15px] text-ikincil">
                Bu ders için kayıtlı {dersinPlanSayisi} plan var. Yeni plan onların yanına eklenir;
                hiçbiri silinmez.{" "}
                <button
                  type="button"
                  className="inline-flex min-h-11 cursor-pointer items-center text-baglanti underline underline-offset-4 hover:text-cini-koyu"
                  onClick={() => setYeniPlan(false)}
                >
                  Kayıtlı plana dön
                </button>
              </p>
            ) : planSayisi > 0 ? (
              <p className="mt-2 max-w-[70ch] text-[15px] text-ikincil">
                Bu ders için henüz plan yok. Diğer derslerin planları Planlarım'da duruyor.
              </p>
            ) : null}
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
              <div className="mt-2 grid items-center gap-x-4 gap-y-3 min-[400px]:grid-cols-[auto_minmax(0,1fr)]">
                <RehberGorseli
                  poz={bekleniyor && mesgul === "plan" ? "dusun" : "incele"}
                  className="hidden w-14 min-[400px]:block sm:w-20"
                />
                <div className="flex min-w-0 flex-wrap items-center gap-4 min-[400px]:last:col-start-auto">
                  <Button
                    type="submit"
                    disabled={mesgul !== null || planlarDolu}
                    className="w-full sm:w-auto"
                  >
                    Ders planını hazırla
                  </Button>
                  {mesgul && hata !== "timeout" ? (
                    <Firinda
                      mesaj="Ders hedefleri, slayt içerikleri ve tartışma soruları hazırlanıyor…"
                      onVazgec={() => {
                        istegiIptalEt();
                        setBilgi("İstek iptal edildi.");
                      }}
                    />
                  ) : null}
                </div>
              </div>
              {planlarDolu ? (
                <p className="mt-3 text-[15px] text-ikincil">
                  {PLAN_SINIRI} plan doldu. Yeni plan için önce Planlarım'dan bir planı silin;
                  hiçbir plan kendiliğinden silinmez.
                </p>
              ) : null}
            </form>
            {hataKutusu}
          </>
        )}
        {planlarim}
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
  const degistir = (degisim: (k: Kayit) => PlanIcerigi) => planiDegistir(kayit.id, degisim);
  const ekleriDegistir = (degisim: (e: Kayit["ekler"]) => Kayit["ekler"]) =>
    degistir((k) => ({ ...k, ekler: degisim(k.ekler) }));
  // Only a plan opened from "Planlarım" can belong to a lesson other than the one in the strip.
  const baskaDers = ders !== null && dersAnahtari(ders) !== dersAnahtari(girdi);
  // Same theme, different outcome: the notice names the outcome so the two lines differ.
  const ayniTemaBaska =
    ders !== null && !serbestMi(ders) && ders.sinif === girdi.sinif && ders.temaId === girdi.temaId;
  const ozet = (d: { sinif: number; konu: string; ciktiKodu?: string | undefined }) =>
    `${d.sinif}. sınıf, ${d.konu}${
      d.ciktiKodu ? ` (${d.ciktiKodu})` : ayniTemaBaska ? " (temanın geneli)" : ""
    }`;
  // One place for the lesson's length: the header, the notice and the dialogs read it here.
  const sureDurumu = sureOzeti(plan, ekler, girdi.sure);
  const sureOnerisi = hedefiKorumaOnerisi(plan, sureDurumu.ek, girdi.sure);

  // Runs on the plan as it is now: a corrected section stops warning by itself.
  const uyarilar = planDenetle(plan, girdi.konu, serbestPlan);
  const uyariKodu = (u: Uyari) => uyariAnahtari(kayit.id, u);
  // The guide points at one note; closing it is enough for this visit to the plan.
  const uyari =
    susturulan === kayit.id ? null : oneCikanUyari(uyarilar, onay, kayit.id, rehber.kapatilan);
  const uretilen = bekleniyor && mesgul !== null && mesgul !== "plan" ? mesgul : null;
  const rehberde = hazirlaYeri({
    uretilen,
    uyari,
    gidildi: uyari !== null && gidilenUyari === uyariKodu(uyari),
    // "Every section is approved" holds only while it is true.
    kutlama:
      kutlama?.planId === kayit.id && (kutlama.yer === "ilerleme" || sayi === toplam)
        ? kutlama
        : null,
  });

  /** "Şimdi değil": this note of this plan, nothing else; the note itself stays. */
  function oneriyiErtele(u: Uyari) {
    rehberiDegistir((k) => oneriyiKapat(k, uyariKodu(u)));
    setSusturulan(kayitRef.current?.id ?? null);
    setAcikOrnek(null);
    // The button is gone: focus goes to the section the note is in.
    document.getElementById(`bolum-${u.blok}`)?.focus({ preventScroll: true });
  }

  const bolumuIncele = (u: Uyari) => {
    // The card above the plan leaves first: scrolling before that would stop below the heading.
    flushSync(() => setGidilenUyari(uyariKodu(u)));
    bolumeGit(`bolum-${u.blok}`);
    document.getElementById(`bolum-${u.blok}`)?.focus({ preventScroll: true });
  };

  const ornekDugmesi = (u: Uyari, ana: boolean) => {
    const acik = acikOrnek === uyariKodu(u);
    return (
      <Button
        variant={ana ? "default" : "link"}
        className={ana ? undefined : "px-0"}
        aria-expanded={acik}
        aria-controls={acik ? ornekKimligi : undefined}
        onClick={() => setAcikOrnek(acik ? null : uyariKodu(u))}
        onKeyDown={(e) => {
          if (e.key === "Escape" && acik) setAcikOrnek(null);
        }}
      >
        {acik ? "Örneği kapat" : "Örneği göster"}
      </Button>
    );
  };
  const ornekPaneli = (u: Uyari) =>
    acikOrnek === uyariKodu(u) ? (
      <OrtancaOrnegi id={ornekKimligi} {...(u.veri ? { alistirma: u.veri } : {})} />
    ) : null;

  /** The method stays one click away in the note itself: guide closed, hidden or elsewhere. */
  const uyariEki = (u: Uyari) =>
    u.kod !== "cift-veri" ||
    (rehber.gorunur && rehberde.icerik === "ornek" && rehberde.yer === u.blok) ? null : (
      <div>
        {ornekDugmesi(u, false)}
        {ornekPaneli(u)}
      </div>
    );

  const simdiDegil = (u: Uyari) => (
    <Button variant="ghost" onClick={() => oneriyiErtele(u)}>
      Şimdi değil
    </Button>
  );

  /** The guide's card, in the one place it belongs now. */
  const rehberKarti = (yer: string) => {
    if (!rehber.gorunur || !uyari || rehberde.yer !== yer) return null;
    const { baslik, metin } = uyariMetni(uyari);
    if (rehberde.icerik === "ornek") {
      return (
        <RehberOnerisi
          poz={rehberde.poz}
          baslik={baslik}
          metin={metin}
          onEkranda={setKartEkranda}
          eylemler={
            <>
              {ornekDugmesi(uyari, true)}
              {simdiDegil(uyari)}
            </>
          }
        >
          {ornekPaneli(uyari)}
        </RehberOnerisi>
      );
    }
    if (rehberde.icerik === "yonlendir") {
      return (
        <RehberOnerisi
          poz={rehberde.poz}
          baslik={baslik}
          metin={metin}
          eylemler={
            <>
              <Button onClick={() => bolumuIncele(uyari)}>Bölümü incele</Button>
              {simdiDegil(uyari)}
            </>
          }
        />
      );
    }
    return rehberde.icerik === "inceleme" ? (
      <RehberOnerisi
        poz={rehberde.poz}
        baslik="Karar sizin"
        metin="“Düzenle” ile siz değiştirebilir, uygun bulursanız bölümü olduğu gibi onaylayabilirsiniz."
        eylemler={simdiDegil(uyari)}
      />
    ) : null;
  };

  // The last approval, wherever it was given, is said once and calmly beside it.
  const sonOnay = (yeniSayi: number, yer: string) => {
    if (yeniSayi === toplam) kutla(kayit.id, "onay", yer);
  };
  const tamamlandiNotu = (yer: string) =>
    rehber.gorunur && rehberde.icerik === "kutlama" && rehberde.yer === yer ? (
      <div className="yazdirma-gizle mt-3 flex items-center gap-3">
        <RehberGorseli poz={rehberde.poz} className="w-14" />
        <p>Son bölümü de onayladınız. Plan artık sizin onayınızı taşıyor.</p>
      </div>
    ) : null;

  const notluBolumler = [...new Set(uyarilar.filter((u) => !onay[u.blok]).map((u) => u.blok))];
  const cizimEylemleri = (id: BlokId) => {
    const slayt = slaytAl(plan, id);
    const sira = slaytSirasi(id);
    if (!slayt || sira === null) return {};
    const ayarla = (tercih: "kapali" | "otomatik") => () =>
      degistir((k) => ({ ...k, ...gorseliAyarla(k.plan, k.onay, id, tercih) }));
    const { kaldirilabilir, otomatigeDonebilir } = gorselSecenekleri(slayt, sira, plan.slaytlar);
    return {
      ...(kaldirilabilir ? { onCizimKaldir: ayarla("kapali") } : {}),
      ...(otomatigeDonebilir ? { onOtomatikGorsel: ayarla("otomatik") } : {}),
    };
  };

  const bolumler: Bolum[] = [
    ...(yeniSinyaller.length > 0
      ? [{ id: "bolum-sinyaller", ad: `Öğrenci sinyalleri (${yeniSinyaller.length})` }]
      : []),
    { id: "bolum-hedefler", ad: "Hedefler", onayli: onay.hedefler },
    { id: "bolum-kavramlar", ad: "Anahtar kavramlar", onayli: onay.kavramlar },
    { id: "bolum-slaytlar", ad: "Slaytlar" },
    ...SLAYT_IDLERI.map((id) => ({
      id: `bolum-${id}`,
      ad: blokKisaAdi(id),
      onayli: onay[id],
      alt: true,
    })),
    { id: "bolum-sorular", ad: "Tartışma soruları", onayli: onay.sorular },
    { id: "bolum-yanilgi", ad: "Sık yapılan yanlış", onayli: onay.yanilgi },
    ...ekler.map((e, i) => ({
      id: `bolum-ek-${e.id}`,
      ad: ekBasligi(i, ekler.length),
      onayli: e.onayli,
    })),
  ];

  const blok = (id: BlokId) => (
    <Blok
      key={id}
      domId={`bolum-${id}`}
      baslik={blokBasligi(plan, id)}
      // The slide shows its own title.
      {...(slaytSirasi(id) !== null ? { gorunenBaslik: blokKisaAdi(id) } : {})}
      uyarilar={uyarilar.filter((u) => u.blok === id)}
      uyariEki={uyariEki}
      rehber={rehberKarti(id)}
      uretimRehberi={
        rehberde.yer === id && rehberde.icerik === "uretim" ? (
          <RehberGorseli poz={rehberde.poz} className="w-14 sm:w-20" />
        ) : null
      }
      altNot={tamamlandiNotu(id)}
      {...cizimEylemleri(id)}
      kisaAd={blokKisaAdi(id)}
      onayli={onay[id]}
      uretiliyor={mesgul === id && hata !== "timeout"}
      onUretimiBirak={istegiIptalEt}
      kilitli={mesgul !== null}
      duzenleniyor={duzenlenen === id}
      alanlar={blokAlanlari(plan, id)}
      // Opening the editor keeps the approval; only a real change sends the block back to draft.
      onDuzenle={() => setDuzenlenen(id)}
      onKaydet={(degerler) => {
        degistir((k) => ({ ...k, ...duzenlemeyiKaydet(k.plan, k.onay, id, degerler) }));
        setDuzenlenen(null);
      }}
      onVazgec={() => setDuzenlenen(null)}
      onOnayla={() => {
        degistir((k) => ({ ...k, onay: { ...k.onay, [id]: true } }));
        sonOnay(sayi + 1, id);
      }}
      onOnayiGeriAl={() => degistir((k) => ({ ...k, onay: { ...k.onay, [id]: false } }))}
      onYeniden={() => void iste(id)}
    >
      <BlokIcerigi plan={plan} id={id} />
    </Blok>
  );

  return (
    <div>
      <header className="overflow-hidden rounded-card border border-cizgi bg-beyaz print:border-0">
        <div className="tarak yazdirma-gizle" aria-hidden="true" />
        <div className="p-4 sm:p-6 print:p-0">
          <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
            <div className="min-w-0 flex-1 basis-[22rem]">
              <p className="text-[15px] text-ikincil">
                Ders hazırlığı · {girdi.sinif}. sınıf{girdi.ders ? ` ${girdi.ders}` : ""}
              </p>
              <h1 className="break-words text-[clamp(26px,3vw,36px)]">{girdi.konu}</h1>
              {kayit.ad !== dersSatiri(girdi) ? (
                <p className="mt-1 break-words text-[15px] text-ikincil">Plan: {kayit.ad}</p>
              ) : null}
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
            </div>
            <div className="yazdirma-gizle flex flex-wrap gap-2">
              {planlarimDugmesi}
              <Button variant="ghost" disabled={mesgul !== null} onClick={yeniPlanFormu}>
                Yeni plan oluştur
              </Button>
            </div>
          </div>

          <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2 text-[16px]">
            <div className="flex items-center gap-2">
              <dt>
                <Clock className="size-5 text-ikincil" strokeWidth={1.75} aria-hidden />
                <span className="sr-only">Süre</span>
              </dt>
              <dd className="font-medium">{sureEtiketi(sureDurumu)}</dd>
            </div>
            <div className="yazdirma-gizle flex items-center gap-2">
              <dt>
                <Save className="size-5 text-ikincil" strokeWidth={1.75} aria-hidden />
                <span className="sr-only">Kayıt</span>
              </dt>
              <dd>
                {yazilamadi || depoDurumu === "kapali"
                  ? "Kaydedilemedi, yalnızca bu sekmede"
                  : `Bu tarayıcıda kayıtlı · ${saat(kayit.degisim)}`}
              </dd>
            </div>
          </dl>

          <div className="yazdirma-gizle mt-4 grid items-center gap-x-6 gap-y-3 min-[720px]:grid-cols-[minmax(0,1fr)_auto]">
            <div className="flex min-w-0 items-center gap-3 sm:gap-4">
              {rehberde.yer === "ilerleme" || (rehberde.icerik === "ornek" && !kartEkranda) ? (
                <RehberGorseli
                  poz={rehberde.yer === "ilerleme" ? rehberde.poz : "incele"}
                  className="w-14 sm:w-[72px]"
                />
              ) : rehber.gorunur && rehberde.icerik === "ornek" ? (
                // The guide is down at the note now; its place here stays the same size.
                <span aria-hidden="true" className="w-14 shrink-0 sm:w-[72px]" />
              ) : null}
              <div className="min-w-0 flex-1">
                <p id={`${kimlik}-ilerleme`} aria-live="polite">
                  {ilerlemeMetni(onay, ekler)}
                  {sayi < toplam ? (
                    <span className="text-[15px] text-ikincil">
                      {" "}
                      · Onaylanmayanlar çıktıda “(taslak)” olarak işaretlenir.
                    </span>
                  ) : null}
                </p>
                <div
                  role="progressbar"
                  aria-labelledby={`${kimlik}-ilerleme`}
                  aria-valuemin={0}
                  aria-valuemax={toplam}
                  aria-valuenow={sayi}
                  className="mt-1.5 h-2 overflow-hidden rounded-full bg-cizgi"
                >
                  <div
                    className="h-full rounded-full bg-bal transition-[width] duration-300"
                    style={{ width: `${(sayi / toplam) * 100}%` }}
                  />
                </div>
                {notluBolumler.length > 0 ? (
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 text-[15px]">
                    <span className="text-ikincil">Kontrol notu olan bölümler:</span>
                    {notluBolumler.map((id) => (
                      <button
                        key={id}
                        type="button"
                        aria-label={`${blokKisaAdi(id)}: kontrol notuna git`}
                        onClick={() => {
                          bolumeGit(`bolum-${id}`);
                          document.getElementById(`bolum-${id}`)?.focus({ preventScroll: true });
                        }}
                        className="inline-flex min-h-11 cursor-pointer items-center text-baglanti underline underline-offset-4 hover:text-cini-koyu"
                      >
                        {blokKisaAdi(id)}
                      </button>
                    ))}
                  </p>
                ) : null}
              </div>
            </div>
            {onaysiz.length > 0 ? (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="secondary" disabled={mesgul !== null}>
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
                        <p className="mt-3">
                          Onayladıktan sonra da her bölümü düzenleyebilirsiniz.
                        </p>
                      </div>
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Vazgeç</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => {
                        degistir((k) => ({
                          ...k,
                          onay: tumunuOnayla(k.onay),
                          ekler: tumEkleriOnayla(k.ekler),
                        }));
                        sonOnay(toplam, "ilerleme");
                      }}
                    >
                      {onaysiz.length} bölümü onayla
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            ) : null}
          </div>

          <div className="yazdirma-gizle mt-4 flex flex-wrap items-center gap-2 border-t border-cizgi pt-4">
            <Button ref={sunumDugmesi} onClick={sunumuBaslat}>
              <Presentation strokeWidth={1.75} aria-hidden />
              Sunumu başlat
            </Button>
            <Button
              variant="outline"
              disabled={pptx === "hazirlaniyor"}
              onClick={() => void pptxHazirla()}
            >
              <Download strokeWidth={1.75} aria-hidden />
              {pptx === "hazirlaniyor" ? "PPTX hazırlanıyor…" : "PPTX indir"}
            </Button>
            <Button variant="ghost" onClick={() => window.print()}>
              <Printer strokeWidth={1.75} aria-hidden />
              Yazdır
            </Button>
            <Button variant="ghost" onClick={() => void kopyala()}>
              {kopyalandi ? (
                <ClipboardCheck strokeWidth={1.75} aria-hidden />
              ) : (
                <Copy strokeWidth={1.75} aria-hidden />
              )}
              {kopyalandi ? "Kopyalandı" : "Kopyala"}
            </Button>
            <span aria-live="polite" className="sr-only">
              {kopyalandi ? "Plan panoya kopyalandı." : ""}
            </span>
          </div>
          {plan.slaytlar.some((s, i) => cevapNotu(s, i, plan.slaytlar) !== null) ? (
            <p className="yazdirma-gizle mt-2 text-[15px] text-ikincil">
              PPTX slaytlarında cevaplar görünmez, ama konuşmacı notlarında yazar. Dosyayı
              öğrencilerle paylaşacaksanız önce notları silin.
            </p>
          ) : null}
          {pptx === "hata" ? (
            <p
              role="alert"
              className="yazdirma-gizle mt-2 flex items-start gap-1.5 text-[15px] text-tugla"
            >
              <AlertCircle className="mt-1 size-4 shrink-0" strokeWidth={1.75} aria-hidden />
              <span>PPTX dosyası hazırlanamadı. Yeniden deneyin ya da planı kopyalayın.</span>
            </p>
          ) : null}
        </div>
      </header>

      {depoUyarisi}
      {bilgiSatiri}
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
              <Button
                variant="outline"
                disabled={mesgul !== null}
                onClick={() => setAcilanId(null)}
              >
                Seçili dersin planına dön
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {sureDurumu.toplam !== girdi.sure ? (
        <div
          role="status"
          className="yazdirma-gizle mt-4 grid max-w-[760px] grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-card border border-yumusak-cizgi bg-yumusak p-4"
        >
          <Clock className="mt-0.5 size-5 text-kabuk" strokeWidth={1.75} aria-hidden />
          <div className="min-w-0">
            <p>
              {sureDurumu.ek > 0 && sureDurumu.dersHedefte
                ? `Pekiştirme etkinliğiyle plan ${sureDurumu.toplam} dakika sürüyor; ders süresi ${girdi.sure} dakika.`
                : `Plandaki süreler ${sureDurumu.toplam} dakika ediyor; ders süresi ${girdi.sure} dakika.`}
            </p>
            {sureOnerisi ? (
              <Button
                variant="outline"
                className="mt-3"
                disabled={mesgul !== null}
                onClick={() => setSureDuzeniAcik(true)}
              >
                Süreleri {girdi.sure} dakikaya sığdır
              </Button>
            ) : (
              <p className="mt-1 text-[15px] text-ikincil">
                Slaytlar {EN_AZ_SLAYT_SURESI} dakikadan kısa olamadığı için süreler kendiliğinden
                düzenlenemiyor. Slaytların ya da etkinliğin süresini “Düzenle” ile
                değiştirebilirsiniz.
              </p>
            )}
          </div>
        </div>
      ) : null}
      {hataKutusu}
      {rehberde.yer === "ust" ? (
        <div className="mt-4 max-w-[760px]">{rehberKarti("ust")}</div>
      ) : null}

      <div className="mt-6 grid gap-x-8 gap-y-6 min-[1040px]:grid-cols-[190px_minmax(0,1fr)]">
        <BolumGezinme bolumler={bolumler} />
        <article className="flex min-w-0 flex-col gap-5">
          {yeniSinyaller.length > 0 ? (
            <section
              id="bolum-sinyaller"
              aria-labelledby={`${kimlik}-sinyaller`}
              className="yazdirma-gizle scroll-mt-24"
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
                      <Button variant="secondary" onClick={() => setEklenecek(s)}>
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

          {blok("hedefler")}
          {blok("kavramlar")}

          <section
            id="bolum-slaytlar"
            aria-labelledby={`${kimlik}-slaytlar`}
            className="mt-3 scroll-mt-24"
          >
            <h2 id={`${kimlik}-slaytlar`} className="text-[26px]">
              5 slayt
            </h2>
            <p className="yazdirma-gizle text-[15px] text-ikincil">
              Soldaki sınıfa yansıyan yüz; yanındaki notlar yalnızca sizde.
            </p>
            <div className="mt-3 flex flex-col gap-5">{SLAYT_IDLERI.map(blok)}</div>
          </section>

          {blok("sorular")}
          {blok("yanilgi")}

          {ekler.map((ek, i) => {
            const baslik = ekBasligi(i, ekler.length);
            return (
              <Blok
                key={ek.id}
                domId={`bolum-ek-${ek.id}`}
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
                altNot={tamamlandiNotu(`ek-${ek.id}`)}
                onOnayla={() => {
                  ekleriDegistir((e) => ekOnayla(e, ek.id));
                  sonOnay(sayi + 1, `ek-${ek.id}`);
                }}
                onOnayiGeriAl={() => ekleriDegistir((e) => ekOnayla(e, ek.id, false))}
                onCikar={() => ekleriDegistir((e) => ekCikar(e, ek.id))}
              >
                <p>
                  <span className="font-medium">Kavram yanılgısı: </span>
                  {ek.yanilgi}
                </p>
                <p className="mt-2">
                  <span className="font-medium">Etkinlik ({ekSuresi(ek)} dk): </span>
                  {ek.etkinlik}
                </p>
              </Blok>
            );
          })}

          <div className="grid max-w-[760px] grid-cols-[auto_minmax(0,1fr)] gap-3 pt-1">
            <Info className="mt-1 size-5 text-ikincil" strokeWidth={1.75} aria-hidden />
            <p>
              <span className="font-medium">Kontrol notu: </span>
              {plan.kontrolNotu}
            </p>
          </div>
          <p className="yazdirma-gizle max-w-[75ch] text-[15px] text-ikincil">
            “Kontrol edin” notları işlemleri, sayıları ve sık görülen anlatım sorunlarını kurallarla
            arar; bilgi doğruluğunu garanti etmez.
          </p>
        </article>
      </div>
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

      {!baskaDers ? (
        <ul className="yazdirma-gizle mt-8 flex flex-wrap gap-x-8 gap-y-1 border-t border-cizgi pt-4">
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
      <EtkinlikEkle
        acik={eklenecek !== null}
        adaylar={[kayit]}
        onKapat={() => setEklenecek(null)}
        onEkle={(planId, sureler) => {
          const sinyal = eklenecek;
          if (!sinyal) return;
          planiDegistir(planId, (k) => ({
            ...k,
            plan: sureler ? sureleriUygula(k.plan, sureler) : k.plan,
            ekler: ekEkle(k.ekler, sinyal.id, sinyal),
          }));
          durumDegistir(sinyal.id, "eklendi");
          setEklenecek(null);
        }}
      />
      <SureDuzeni
        acik={sureDuzeniAcik}
        kayit={kayit}
        onKapat={() => setSureDuzeniAcik(false)}
        onUygula={(sureler) => {
          degistir((k) => ({ ...k, plan: sureleriUygula(k.plan, sureler) }));
          setSureDuzeniAcik(false);
        }}
      />
      {planlarim}
    </div>
  );
}
