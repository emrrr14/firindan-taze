import { Eye, EyeOff, Lightbulb, RotateCcw, Timer, Undo2, X } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import type { SunumAdimi } from "@/lib/sunum-adimlari";

const DUGME = "min-h-11 whitespace-nowrap px-3.5";
const ACIK = "border-karamel bg-hamur";

/** A quiet countdown the teacher starts: no sound, no colour alarm, nothing happens at zero. */
function Sayac() {
  const [bitis, setBitis] = useState<number | null>(null);
  const [kalan, setKalan] = useState(0);
  useEffect(() => {
    if (bitis === null) return;
    const say = () => setKalan(Math.max(0, Math.ceil((bitis - Date.now()) / 1000)));
    say();
    const sayac = window.setInterval(say, 250);
    return () => window.clearInterval(sayac);
  }, [bitis]);
  const baslat = (saniye: number) => {
    setKalan(saniye);
    setBitis(Date.now() + saniye * 1000);
  };
  if (bitis === null) {
    return (
      <>
        {[30, 60].map((sn) => (
          <Button
            key={sn}
            variant="ghost"
            className={DUGME}
            aria-label={`${sn} saniyelik sayacı başlat`}
            onClick={() => baslat(sn)}
          >
            <Timer strokeWidth={1.75} aria-hidden />
            {sn} sn
          </Button>
        ))}
      </>
    );
  }
  return (
    <span className="inline-flex items-center gap-1">
      <span
        role="timer"
        className="min-w-[5.5rem] text-center text-[19px] font-medium tabular-nums"
      >
        {kalan > 0
          ? `${Math.floor(kalan / 60)}:${String(kalan % 60).padStart(2, "0")}`
          : "Süre doldu"}
      </span>
      <Button
        variant="ghost"
        size="icon"
        className="size-11"
        aria-label="Sayacı kapat"
        onClick={() => setBitis(null)}
      >
        <X strokeWidth={1.75} aria-hidden />
      </Button>
    </span>
  );
}

/** The steps of a worked example, with a way back. */
export function AdimAraclari({
  adimlar,
  gecmisVar,
  onAdim,
  onGeriAl,
  onSifirla,
}: {
  adimlar: SunumAdimi[];
  gecmisVar: boolean;
  onAdim: (a: SunumAdimi) => void;
  onGeriAl: () => void;
  onSifirla: () => void;
}) {
  return (
    <>
      {adimlar.map((a) => (
        <Button
          key={a.id}
          variant="outline"
          className={`${DUGME} ${a.acik ? ACIK : ""}`}
          {...(a.id === "adim" ? {} : { "aria-pressed": a.acik })}
          onClick={() => onAdim(a)}
        >
          {a.ad}
        </Button>
      ))}
      {/* They stay in reach of the keyboard: a button that vanished would lose the focus. */}
      <Button
        variant="ghost"
        className={`${DUGME} aria-disabled:opacity-50`}
        aria-disabled={!gecmisVar}
        onClick={onGeriAl}
      >
        <Undo2 strokeWidth={1.75} aria-hidden />
        Geri al
      </Button>
      <Button
        variant="ghost"
        className={`${DUGME} aria-disabled:opacity-50`}
        aria-disabled={!gecmisVar}
        onClick={onSifirla}
      >
        <RotateCcw strokeWidth={1.75} aria-hidden />
        Sıfırla
      </Button>
    </>
  );
}

/** A practice slide: the hint, the answer and the time belong to the teacher. */
export function UygulamaAraclari({
  ipucuVar,
  cevapVar,
  ipucuAcik,
  cevapAcik,
  onIpucu,
  onCevap,
}: {
  ipucuVar: boolean;
  cevapVar: boolean;
  ipucuAcik: boolean;
  cevapAcik: boolean;
  onIpucu: () => void;
  onCevap: () => void;
}) {
  return (
    <>
      {ipucuVar ? (
        <Button
          variant="outline"
          className={`${DUGME} ${ipucuAcik ? ACIK : ""}`}
          aria-pressed={ipucuAcik}
          onClick={onIpucu}
        >
          <Lightbulb strokeWidth={1.75} aria-hidden />
          İpucu göster
        </Button>
      ) : null}
      {cevapVar ? (
        <Button variant="outline" className={`${DUGME} ${cevapAcik ? ACIK : ""}`} onClick={onCevap}>
          {cevapAcik ? (
            <EyeOff strokeWidth={1.75} aria-hidden />
          ) : (
            <Eye strokeWidth={1.75} aria-hidden />
          )}
          {cevapAcik ? "Tekrar gizle" : "Cevabı göster"}
        </Button>
      ) : null}
      <Sayac />
    </>
  );
}
