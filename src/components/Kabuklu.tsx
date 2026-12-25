import { Link } from "@tanstack/react-router";
import { Pencil } from "lucide-react";
import { useState } from "react";
import type { ReactNode } from "react";

import { DersFormu } from "@/components/DersFormu";
import { Kabuk } from "@/components/Kabuk";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useDers } from "@/lib/lesson-context";
import { cn } from "@/lib/utils";

export const ISTASYONLAR = [
  {
    yol: "/hazirla",
    ad: "Hazırla",
    cumle: "Konu ve sınıftan, derse hazır bir plan.",
    kimIcin: "Öğretmen için",
  },
  {
    yol: "/sor",
    ad: "Sor",
    cumle: "Öğrenci sorar; cevap yerine ipucu alır.",
    kimIcin: "Öğrenci için",
  },
  {
    yol: "/degerlendir",
    ad: "Değerlendir",
    cumle: "Kompozisyonu yapıştır, yapılandırılmış geri bildirim al.",
    kimIcin: "Öğretmen için",
  },
] as const;

const SUTUN = "mx-auto w-full max-w-[1080px] px-4";

function Hakkinda() {
  return (
    <Dialog>
      <DialogTrigger className="inline-flex min-h-11 cursor-pointer items-center px-2 text-[15px] text-cini underline underline-offset-4 hover:text-cini-koyu">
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
      </DialogContent>
    </Dialog>
  );
}

const CIP =
  "inline-flex min-h-11 max-w-full cursor-pointer items-center gap-2 rounded-full border border-cizgi bg-tereyagi px-4 text-[15px] font-semibold text-kabuk transition-colors hover:bg-hamur";

function DersCipleri() {
  const { ders, hazir, dersiAyarla } = useDers();
  const [acik, setAcik] = useState(false);

  if (!hazir) {
    // Same-size placeholders so the strip does not jump when the saved lesson is read.
    return (
      <div className="flex min-w-0 items-center gap-2" aria-hidden="true">
        <div className="h-11 w-[104px] rounded-full border border-cizgi bg-tereyagi" />
        <div className="h-11 w-[176px] rounded-full border border-cizgi bg-tereyagi" />
      </div>
    );
  }

  return (
    <Dialog open={acik} onOpenChange={setAcik}>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        {ders ? (
          <>
            <DialogTrigger className={CIP} aria-label={`Sınıfı değiştir: ${ders.sinif}. sınıf`}>
              {ders.sinif}. sınıf
              <Pencil className="size-4 shrink-0 text-karamel" strokeWidth={1.75} aria-hidden />
            </DialogTrigger>
            <DialogTrigger className={CIP} aria-label={`Konuyu değiştir: ${ders.konu}`}>
              <span className="truncate">{ders.konu}</span>
              <Pencil className="size-4 shrink-0 text-karamel" strokeWidth={1.75} aria-hidden />
            </DialogTrigger>
          </>
        ) : (
          <>
            <span className="text-[15px] text-karamel">Tepsi boş.</span>
            <DialogTrigger className={CIP}>Ders seç</DialogTrigger>
          </>
        )}
      </div>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{ders ? "Dersi değiştir" : "Ders seç"}</DialogTitle>
          <DialogDescription>Seçtiğiniz sınıf ve konu üç araçta da kullanılır.</DialogDescription>
        </DialogHeader>
        <DersFormu
          baslangic={ders}
          dugmeMetni="Kaydet"
          onGonder={(d) => {
            dersiAyarla(d);
            setAcik(false);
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
            "inline-flex min-h-11 items-center justify-center text-kabuk transition-colors hover:text-cini",
            mobil ? "min-h-14 flex-col gap-0.5 text-[15px]" : "gap-2 rounded-control px-3",
          )}
          activeProps={{ className: "font-semibold text-cini" }}
        >
          {({ isActive }) => (
            <>
              <Kabuk dolu={isActive} className={isActive ? "text-cini" : "text-karamel"} />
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
            <Kabuk dolu className="size-7 text-cini" />
            Fırından Taze
          </Link>
          <Hakkinda />
        </div>
      </header>

      <div className="yazdirma-gizle sticky top-0 z-30 border-y border-cizgi bg-krem shadow-[0_2px_6px_rgb(59_36_18/0.06)]">
        <div className={cn(SUTUN, "flex items-center justify-between gap-4 py-2")}>
          <DersCipleri />
          <nav aria-label="Araçlar" className="hidden shrink-0 items-center gap-1 md:flex">
            <IstasyonBaglantilari mobil={false} />
          </nav>
        </div>
      </div>

      <main className={cn(SUTUN, "flex-1 py-8 md:py-10")}>{children}</main>

      <footer className="yazdirma-gizle border-t border-cizgi">
        <p className={cn(SUTUN, "py-6 text-[15px] text-karamel")}>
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
