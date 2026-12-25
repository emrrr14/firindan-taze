import { AlertCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { HATA_MESAJLARI, type HataKodu } from "@/lib/hatalar";

export function HataKutusu({
  hata,
  mesgul,
  onYeniden,
}: {
  hata: HataKodu | null;
  mesgul: boolean;
  onYeniden: () => void;
}) {
  if (!hata) return null;
  return (
    <div
      role="alert"
      className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-card border border-tugla bg-tugla-acik p-4"
    >
      <AlertCircle className="mt-0.5 size-5 text-tugla" strokeWidth={1.75} aria-hidden />
      <div className="min-w-0">
        <p className="text-tugla">{HATA_MESAJLARI[hata]}</p>
        {mesgul ? (
          <p className="mt-1 text-[15px]">
            Önceki istek hâlâ sürüyor; yanıt gelirse burada görünür.
          </p>
        ) : null}
        <Button variant="outline" className="mt-3" disabled={mesgul} onClick={onYeniden}>
          Yeniden dene
        </Button>
      </div>
    </div>
  );
}
