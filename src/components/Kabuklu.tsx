import { Link } from "@tanstack/react-router";
import { Pencil } from "lucide-react";
import type { ReactNode } from "react";

import { DersFormu } from "@/components/DersFormu";
import { Kurabiye } from "@/components/Kurabiye";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useDers } from "@/lib/lesson-context";
import { VERI_TARIHI } from "@/lib/mufredat";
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

function Hakkinda() {
  return (
    <Dialog>
      <DialogTrigger className="inline-flex min-h-11 cursor-pointer items-center px-2 text-[15px] text-baglanti underline underline-offset-4 hover:text-cini-koyu">
        Hakkında
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Hakkında</DialogTitle>
          <DialogDescription>
            Bu üç araç aynı dersi paylaşır: önce hazırla, sonra öğrenciye sordur, sonra değerlendir.
            Yazdıklarınız saklanmaz; yalnızca yanıt üretmek için yapay zekâya gönderilir. Öğrenci
            adı gibi kişisel bilgi yazmayın.
          </DialogDescription>
        </DialogHeader>
        <p>
          Müfredat: sınıf, ders, tema ve öğrenme çıktıları MEB'in öğretim programları sitesinden
          (tymm.meb.gov.tr) alınmıştır; veri tarihi {VERI_TARIHI}. 2026-2027'de Türkiye Yüzyılı
          Maarif Modeli 1, 2, 3, 5, 6, 7, 9, 10 ve 11. sınıflarda uygulanıyor; 4, 8 ve 12.
          sınıflarda 2018 programının ünite adları kullanılır.
        </p>
      </DialogContent>
    </Dialog>
  );
}

const CIP =
  "inline-flex min-h-11 max-w-full cursor-pointer items-center gap-2 rounded-full border border-yumusak-cizgi bg-beyaz px-4 text-[15px] font-medium text-kabuk transition-colors hover:bg-krem";

function DersCipleri() {
  const { ders, hazir, dersiAyarla, duzenleAcik, duzenleAyarla } = useDers();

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

  return (
    <Dialog open={duzenleAcik} onOpenChange={duzenleAyarla}>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        {ders ? (
          <>
            <DialogTrigger className={CIP} aria-label={`Sınıfı değiştir: ${ders.sinif}. sınıf`}>
              {ders.sinif}. sınıf
              <Pencil className="size-4 shrink-0 text-ikincil" strokeWidth={1.75} aria-hidden />
            </DialogTrigger>
            <DialogTrigger className={CIP} aria-label={`Dersi değiştir: ${ders.ders}`}>
              <span className="truncate">{ders.ders}</span>
              <Pencil className="size-4 shrink-0 text-ikincil" strokeWidth={1.75} aria-hidden />
            </DialogTrigger>
            <DialogTrigger
              className={CIP}
              title={ders.konu}
              aria-label={`Temayı değiştir: ${ders.konu}`}
            >
              <span className="max-w-[16rem] truncate">{ders.konu}</span>
              <Pencil className="size-4 shrink-0 text-ikincil" strokeWidth={1.75} aria-hidden />
            </DialogTrigger>
          </>
        ) : (
          <>
            <span className="text-[15px] text-ikincil">Tepsi boş.</span>
            <DialogTrigger className={CIP}>Ders seç</DialogTrigger>
          </>
        )}
      </div>
      <DialogContent className="max-h-[92dvh] overflow-y-auto">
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

function IstasyonBaglantilari({ mobil }: { mobil: boolean }) {
  return (
    <>
      {ISTASYONLAR.map((i) => (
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

export function Kabuklu({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col pb-14 md:pb-0 print:pb-0">
      <header className="yazdirma-gizle">
        <div className={cn(SUTUN, "flex items-center justify-between gap-3 py-2")}>
          <Link
            to="/"
            className="inline-flex min-h-11 items-center gap-2 font-display text-[22px] font-semibold text-kabuk"
          >
            <Kurabiye ince boyut={30} durum="pisti" style={{ transform: "rotate(-24deg)" }} />
            Fırından Taze
          </Link>
          <Hakkinda />
        </div>
      </header>

      <div className="yazdirma-gizle sticky top-0 z-30 border-y border-yumusak-cizgi bg-yumusak shadow-[0_2px_6px_rgb(31_41_55/0.06)]">
        <div className={cn(SUTUN, "flex items-center justify-between gap-4 py-2")}>
          <DersCipleri />
          <nav aria-label="Araçlar" className="hidden shrink-0 items-center gap-1 md:flex">
            <IstasyonBaglantilari mobil={false} />
          </nav>
        </div>
      </div>

      <main className={cn(SUTUN, "flex-1 py-8 md:py-10")}>{children}</main>

      <footer className="yazdirma-gizle border-t border-cizgi">
        <p className={cn(SUTUN, "py-6 text-[15px] text-ikincil")}>
          <span className="block max-w-[70ch]">
            Madlen Growth26 case study için hazırlanmış bir prototiptir. Madlen'in resmî ürünü
            değildir. Yapay zekâ taslak üretir; son karar öğretmendedir.
          </span>
        </p>
      </footer>

      <nav
        aria-label="Araçlar"
        className="yazdirma-gizle fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-cizgi bg-beyaz md:hidden"
      >
        <IstasyonBaglantilari mobil />
      </nav>
    </div>
  );
}
