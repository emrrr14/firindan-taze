import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { Eye, Pencil } from "lucide-react";
import { useRef, useState } from "react";
import type { MouseEvent, ReactNode } from "react";

import { DersFormu } from "@/components/DersFormu";
import { Kurabiye } from "@/components/Kurabiye";
import { RehberTercihi } from "@/components/RehberTercihi";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ogretmenSayfasi, useGorunum } from "@/lib/gorunum";
import { dersSatiri, serbestMi, useDers } from "@/lib/lesson-context";
import { VERI_TARIHI } from "@/lib/mufredat";
import { useRehber } from "@/lib/use-rehber";
import { cn } from "@/lib/utils";

export const ISTASYONLAR = [
  {
    yol: "/hazirla",
    ad: "Hazırla",
  },
  {
    yol: "/sor",
    ad: "Sor",
  },
  {
    yol: "/degerlendir",
    ad: "Değerlendir",
  },
] as const;

const SUTUN = "mx-auto w-full max-w-[1160px] px-4";

/** Shown in "Hakkında", so anyone can tell which build is on the published site. */
export const SURUM = "2026.12.26-10";

function tarayiciVerileriniSil() {
  for (const depo of [window.localStorage, window.sessionStorage]) {
    const anahtarlar: string[] = [];
    for (let i = 0; i < depo.length; i += 1) {
      const anahtar = depo.key(i);
      if (anahtar?.startsWith("firindan-taze:")) anahtarlar.push(anahtar);
    }
    for (const anahtar of anahtarlar) depo.removeItem(anahtar);
  }
  window.location.assign("/");
}

function Hakkinda({
  acik,
  onAcikDegis,
  onKapandi,
}: {
  acik: boolean;
  onAcikDegis: (acik: boolean) => void;
  /** Focus goes back to whatever opened it; true when it was not the button here. */
  onKapandi: () => boolean;
}) {
  return (
    <Dialog open={acik} onOpenChange={onAcikDegis}>
      <DialogTrigger className="inline-flex min-h-11 cursor-pointer items-center px-2 text-[15px] text-baglanti underline underline-offset-4 hover:text-cini-koyu">
        Hakkında
      </DialogTrigger>
      <DialogContent
        className="max-h-[92dvh] overflow-y-auto"
        onCloseAutoFocus={(e) => {
          if (onKapandi()) e.preventDefault();
        }}
      >
        <DialogHeader>
          <DialogTitle>Hakkında</DialogTitle>
          <DialogDescription>
            Bu üç araç aynı dersi paylaşır: önce hazırla, sonra öğrenciye sordur, sonra değerlendir.
            Yazdıklarınız sunucuda saklanmaz; yalnızca yanıt üretmek için yapay zekâya gönderilir.
            Öğrenci adı gibi kişisel bilgi yazmayın.
          </DialogDescription>
        </DialogHeader>
        <RehberTercihi />
        <p>
          Müfredat: sınıf, ders, tema ve öğrenme çıktıları MEB'in öğretim programları sitesinden
          (tymm.meb.gov.tr) alınmıştır; veri tarihi {VERI_TARIHI}. 2026-2027'de Türkiye Yüzyılı
          Maarif Modeli 1, 2, 3, 5, 6, 7, 9, 10 ve 11. sınıflarda uygulanıyor; 4, 8 ve 12.
          sınıflarda 2018 programının ünite adları kullanılır. Kendi yazdığınız konular MEB
          programına bağlanmaz.
        </p>
        <p>
          Bu tarayıcıda kalanlar: seçili ders, ders planlarınız (Planlarım) ve ders rehberi ayarı
          siz silene kadar; sohbet, kompozisyon taslağı ve değerlendirmesi sekme kapanana kadar.
        </p>
        <p>
          Sohbette ya da kompozisyonda görülen kavram yanılgıları öğretmene kişisiz bir not olarak
          gösterilir; öğrencinin yazdıkları gösterilmez ve bu notlar sekme kapanınca silinir. Bu
          prototipte öğrenci ve öğretmen aynı tarayıcıyı kullanır.
        </p>
        <p>
          “Öğrenci görünümünü önizle” ekranı öğrencinin göreceği hâle getirir ve öğretmen araçlarını
          gizler. Bu bir arayüz kolaylığıdır; giriş ya da güvenlik sınırı değildir.
        </p>
        <p className="text-[15px] text-ikincil">Sürüm: {SURUM}</p>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline" className="min-h-11">
              Bu tarayıcıdaki verileri sil
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Bu tarayıcıdaki veriler silinsin mi?</AlertDialogTitle>
              <AlertDialogDescription>
                Seçili ders, bütün ders planlarınız, sohbet ve kompozisyon değerlendirmesi bu
                tarayıcıdan silinir. Geri alınamaz.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Vazgeç</AlertDialogCancel>
              <AlertDialogAction onClick={tarayiciVerileriniSil}>Verileri sil</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </DialogContent>
    </Dialog>
  );
}

const CIP =
  "inline-flex min-h-11 max-w-full cursor-pointer items-center gap-2 rounded-full border border-yumusak-cizgi bg-beyaz px-4 text-[15px] font-medium text-kabuk transition-colors hover:bg-krem";

function DersCipleri({ ogrenci }: { ogrenci: boolean }) {
  const { ders, hazir, dersiAyarla, duzenleAcik, duzenleAyarla, duzenleAcan } = useDers();
  const acaniKaydet = (e: MouseEvent<HTMLButtonElement>) => {
    duzenleAcan.current = e.currentTarget;
  };

  if (!hazir) {
    // Same-size placeholders so the strip does not jump when the saved lesson is read.
    return (
      <div className="flex min-w-0 items-center gap-2" aria-hidden="true">
        <div className="h-11 w-[104px] rounded-full border border-yumusak-cizgi bg-beyaz" />
        <div className="h-11 w-[140px] rounded-full border border-yumusak-cizgi bg-beyaz" />
        <div className="hidden h-11 w-[176px] rounded-full border border-yumusak-cizgi bg-beyaz sm:block" />
      </div>
    );
  }

  if (ogrenci) {
    // The student sees which lesson is on the tray; choosing it is the teacher's job.
    return (
      <p className="flex min-h-11 min-w-0 flex-wrap items-center gap-x-2 text-[15px] font-medium text-kabuk">
        {ders ? (
          <>
            <span>{ders.sinif}. sınıf</span>
            {serbestMi(ders) ? null : <span>{ders.ders}</span>}
            <span className="max-w-[22rem] truncate" title={ders.konu}>
              {ders.konu}
            </span>
          </>
        ) : (
          <span className="font-normal text-ikincil">Öğretmenin henüz bir ders seçmedi.</span>
        )}
      </p>
    );
  }

  return (
    <Dialog open={duzenleAcik} onOpenChange={duzenleAyarla}>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        {ders ? (
          <>
            {/* One chip on a phone, so the strip stays a single line. */}
            <DialogTrigger
              className={cn(CIP, "min-w-0 md:hidden")}
              onClick={acaniKaydet}
              aria-label={`Dersi değiştir: ${dersSatiri(ders)}`}
            >
              <span className="truncate">
                {ders.sinif}. sınıf · {ders.konu}
              </span>
              <Pencil className="size-4 shrink-0 text-ikincil" strokeWidth={1.75} aria-hidden />
            </DialogTrigger>
            <DialogTrigger
              className={cn(CIP, "hidden md:inline-flex")}
              onClick={acaniKaydet}
              aria-label={`Sınıfı değiştir: ${ders.sinif}. sınıf`}
            >
              {ders.sinif}. sınıf
              <Pencil className="size-4 shrink-0 text-ikincil" strokeWidth={1.75} aria-hidden />
            </DialogTrigger>
            {serbestMi(ders) ? null : (
              <DialogTrigger
                className={cn(CIP, "hidden md:inline-flex")}
                onClick={acaniKaydet}
                aria-label={`Dersi değiştir: ${ders.ders}`}
              >
                <span className="truncate">{ders.ders}</span>
                <Pencil className="size-4 shrink-0 text-ikincil" strokeWidth={1.75} aria-hidden />
              </DialogTrigger>
            )}
            <DialogTrigger
              className={cn(CIP, "hidden md:inline-flex")}
              onClick={acaniKaydet}
              title={ders.konu}
              aria-label={`${serbestMi(ders) ? "Konuyu" : "Temayı"} değiştir: ${ders.konu}`}
            >
              <span className="max-w-[16rem] truncate">{ders.konu}</span>
              <Pencil className="size-4 shrink-0 text-ikincil" strokeWidth={1.75} aria-hidden />
            </DialogTrigger>
          </>
        ) : (
          <>
            <span className="text-[15px] text-ikincil">Tepsi boş.</span>
            <DialogTrigger className={CIP} onClick={acaniKaydet}>
              Ders seç
            </DialogTrigger>
          </>
        )}
      </div>
      <DialogContent
        className="max-h-[92dvh] overflow-y-auto"
        onCloseAutoFocus={(e) => {
          // Back to the chip (or button) that opened the dialog, not to the last chip.
          const acan = duzenleAcan.current;
          duzenleAcan.current = null;
          if (acan?.isConnected) {
            e.preventDefault();
            acan.focus();
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>{ders ? "Dersi değiştir" : "Ders seç"}</DialogTitle>
          <DialogDescription>
            Seçtiğiniz sınıf, ders ve tema üç araçta da kullanılır.
          </DialogDescription>
        </DialogHeader>
        <DersFormu
          baslangic={ders}
          dugmeMetni="Kaydet"
          onGonder={(d) => {
            dersiAyarla(d);
            duzenleAyarla(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function IstasyonBaglantilari({ mobil, ogrenci }: { mobil: boolean; ogrenci: boolean }) {
  // The student preview keeps the teacher's tools out of the navigation.
  const istasyonlar = ogrenci ? ISTASYONLAR.filter((i) => !ogretmenSayfasi(i.yol)) : ISTASYONLAR;
  return (
    <>
      {istasyonlar.map((i) => (
        <Link
          key={i.yol}
          to={i.yol}
          className={cn(
            "inline-flex min-h-11 items-center justify-center text-kabuk transition-colors hover:text-baglanti",
            mobil ? "min-h-14 flex-col gap-0.5 border-t-2 text-[15px]" : "gap-2 border-b-2 px-3",
          )}
          activeProps={{ className: "border-mercan font-medium" }}
          inactiveProps={{ className: "border-transparent" }}
        >
          {({ isActive }) => (
            <>
              <Kurabiye ince boyut={22} durum={isActive ? "pisti" : "bos"} />
              {i.ad}
            </>
          )}
        </Link>
      ))}
    </>
  );
}

/** Shown in the student preview in place of a teacher page. */
function OgretmenSayfasiNotu({ onDon }: { onDon: () => void }) {
  return (
    <div className="max-w-[640px]">
      <p className="text-[15px] text-ikincil">Öğrenci görünümü</p>
      <h1 className="text-[28px] md:text-[32px]">Bu sayfa öğretmen içindir</h1>
      <p className="mt-3">
        Ders hazırlığı ve değerlendirme araçları öğrenci görünümünde açılmaz. Öğrencinin kullandığı
        araç Sor sayfasıdır.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button asChild>
          <Link to="/sor">Sor sayfasına git</Link>
        </Button>
        <Button variant="outline" onClick={onDon}>
          Öğretmen görünümüne dön
        </Button>
      </div>
    </div>
  );
}

const TERCIH_ADI = {
  goster: "gösteriliyor",
  hareketsiz: "hareketsiz",
  gizle: "gizli",
} as const;

export function Kabuklu({ children }: { children: ReactNode }) {
  const [hakkindaAcik, setHakkindaAcik] = useState(false);
  const rehberDugmesi = useRef<HTMLButtonElement>(null);
  const altliktan = useRef(false);
  const { tercih } = useRehber();
  const { gorunum, gorunumAyarla } = useGorunum();
  const ogrenci = gorunum === "ogrenci";
  const yol = useLocation({ select: (l) => l.pathname });
  const git = useNavigate();
  const ogretmeneDon = () => gorunumAyarla("ogretmen");

  return (
    <div className="kabuk flex min-h-screen flex-col pb-14 md:pb-0 print:pb-0">
      <header className="yazdirma-gizle">
        <div className={cn(SUTUN, "flex items-center justify-between gap-x-3 py-1.5 md:py-2")}>
          <Link
            to="/"
            className="inline-flex min-h-11 items-center gap-2 whitespace-nowrap font-display text-[20px] font-semibold text-kabuk sm:text-[22px]"
          >
            <Kurabiye ince boyut={30} durum="pisti" style={{ transform: "rotate(-24deg)" }} />
            Fırından Taze
          </Link>
          <div className="flex items-center gap-x-1 md:gap-x-2">
            {ogrenci ? null : (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  gorunumAyarla("ogrenci");
                  void git({ to: "/sor" });
                }}
              >
                <Eye strokeWidth={1.75} aria-hidden />
                {/* The full label does not fit beside "Hakkında" on a narrow phone. */}
                <span className="hidden min-[400px]:inline min-[560px]:hidden" aria-hidden="true">
                  Öğrenci
                </span>
                <span className="sr-only min-[560px]:not-sr-only">Öğrenci görünümünü önizle</span>
              </Button>
            )}
            <Hakkinda
              acik={hakkindaAcik}
              onAcikDegis={setHakkindaAcik}
              onKapandi={() => {
                const alttan = altliktan.current;
                altliktan.current = false;
                if (alttan) rehberDugmesi.current?.focus();
                return alttan;
              }}
            />
          </div>
        </div>
        {ogrenci ? (
          <div className="border-t border-karamel bg-hamur">
            <p
              role="status"
              className={cn(SUTUN, "flex flex-wrap items-center gap-x-4 gap-y-1 py-2 text-kabuk")}
            >
              <span className="min-w-0">
                <span className="font-medium">Öğrenci görünümü önizlemesi.</span> Öğrencinin
                göreceği ekran budur; öğretmen araçları gizlendi.
              </span>
              <Button variant="outline" size="sm" onClick={ogretmeneDon}>
                Öğretmen görünümüne dön
              </Button>
            </p>
          </div>
        ) : null}
      </header>

      <div className="yazdirma-gizle sticky top-0 z-30 border-y border-yumusak-cizgi bg-yumusak shadow-[0_2px_6px_rgb(31_41_55/0.06)]">
        <div className={cn(SUTUN, "flex items-center justify-between gap-4 py-2")}>
          <DersCipleri ogrenci={ogrenci} />
          <nav aria-label="Araçlar" className="hidden shrink-0 items-center gap-1 md:flex">
            <IstasyonBaglantilari mobil={false} ogrenci={ogrenci} />
          </nav>
        </div>
      </div>

      <main className={cn(SUTUN, "flex-1 py-8 md:py-10")}>
        {ogrenci && ogretmenSayfasi(yol) ? <OgretmenSayfasiNotu onDon={ogretmeneDon} /> : children}
      </main>

      <footer className="yazdirma-gizle border-t border-cizgi">
        <div
          className={cn(
            SUTUN,
            "flex flex-wrap items-center justify-between gap-x-8 gap-y-2 py-6 text-[15px] text-ikincil",
          )}
        >
          <p className="max-w-[70ch]">
            Madlen Growth26 case study için hazırlanmış bir prototiptir. Madlen'in resmî ürünü
            değildir. Yapay zekâ taslak üretir; son karar öğretmendedir.
          </p>
          {/* Always here, so a hidden guide can be brought back. */}
          <button
            ref={rehberDugmesi}
            type="button"
            onClick={() => {
              altliktan.current = true;
              setHakkindaAcik(true);
            }}
            className="inline-flex min-h-11 cursor-pointer items-center text-baglanti underline underline-offset-4 hover:text-cini-koyu"
          >
            Ders rehberi: {TERCIH_ADI[tercih]}
          </button>
        </div>
      </footer>

      <nav
        aria-label="Araçlar"
        className={cn(
          "alt-gezinme yazdirma-gizle fixed inset-x-0 bottom-0 z-30 grid border-t border-cizgi bg-beyaz md:hidden",
          ogrenci ? "grid-cols-1" : "grid-cols-3",
        )}
      >
        <IstasyonBaglantilari mobil ogrenci={ogrenci} />
      </nav>
    </div>
  );
}
