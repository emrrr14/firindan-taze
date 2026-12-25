import { ChevronDown, Pencil, RotateCcw } from "lucide-react";
import { useId, useState } from "react";

import { AlanHatasi } from "@/components/AlanHatasi";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  OLCUT_ACIKLAMA_SINIRI,
  OLCUT_AD_SINIRI,
  OLCUT_SETLERI,
  OLCUT_TURLERI,
  olcutHatalari,
  type Olcut,
  type OlcutTuru,
} from "@/lib/olcutler";

/**
 * The four criteria the answer will be scored on, shown before the evaluation. Closed by
 * default: most teachers only check them; changing the set or rewriting a criterion is there
 * for those who want it.
 */
export function OlcutSecimi({
  tur,
  olcutler,
  ozel,
  onerilen = false,
  varsayilanda,
  onTur,
  onOlcutler,
  onSifirla,
}: {
  tur: OlcutTuru;
  olcutler: Olcut[];
  /** The teacher rewrote the criteria. */
  ozel: boolean;
  /** The set was read from the words of a typed topic, not from a course. */
  onerilen?: boolean;
  /** The lesson's own set is in use, untouched: nothing to reset. */
  varsayilanda: boolean;
  onTur: (tur: OlcutTuru) => void;
  onOlcutler: (olcutler: Olcut[]) => void;
  onSifirla: () => void;
}) {
  const kimlik = useId();
  const [duzenleniyor, setDuzenleniyor] = useState(false);
  const [taslak, setTaslak] = useState<Olcut[]>(olcutler);
  const [gosterHata, setGosterHata] = useState(false);
  const hatalar = olcutHatalari(taslak);

  function kaydet() {
    if (hatalar.length > 0) {
      setGosterHata(true);
      return;
    }
    onOlcutler(taslak.map((o) => ({ ad: o.ad.trim(), aciklama: o.aciklama.trim() })));
    setDuzenleniyor(false);
  }

  return (
    <Collapsible className="rounded-control border border-cizgi">
      <CollapsibleTrigger className="group flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 px-3 py-2 text-left">
        <span className="min-w-0">
          <span className="font-medium">Ölçütler: </span>
          {OLCUT_SETLERI[tur].ad}
          {ozel ? " (düzenlendi)" : onerilen ? " (konunuza göre önerildi)" : ""}
          <span className="block text-[15px] text-ikincil">
            {olcutler.map((o) => o.ad).join(", ")}
          </span>
        </span>
        <ChevronDown
          className="size-5 shrink-0 text-ikincil transition-transform group-data-[state=open]:rotate-180"
          strokeWidth={1.75}
          aria-hidden
        />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="flex flex-col gap-4 border-t border-cizgi px-3 py-3">
          <div className="flex flex-col gap-1.5 sm:max-w-[16rem]">
            <label htmlFor={`${kimlik}-tur`} className="text-[15px] font-medium">
              Ölçüt türü
            </label>
            <Select
              value={tur}
              onValueChange={(v) => {
                const secilen = OLCUT_TURLERI.find((t) => t === v);
                if (!secilen || secilen === tur) return;
                setDuzenleniyor(false);
                onTur(secilen);
              }}
            >
              <SelectTrigger id={`${kimlik}-tur`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {OLCUT_TURLERI.map((t) => (
                  <SelectItem key={t} value={t}>
                    {OLCUT_SETLERI[t].ad}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {duzenleniyor ? (
            <div className="flex flex-col gap-3">
              {taslak.map((o, i) => {
                const hata = gosterHata ? hatalar.find((h) => h.sira === i) : undefined;
                return (
                  <fieldset key={i} className="flex flex-col gap-1.5">
                    <legend className="text-[15px] font-medium">{i + 1}. ölçüt</legend>
                    <label htmlFor={`${kimlik}-ad-${i}`} className="sr-only">
                      {i + 1}. ölçütün adı
                    </label>
                    <Input
                      id={`${kimlik}-ad-${i}`}
                      value={o.ad}
                      maxLength={OLCUT_AD_SINIRI}
                      autoComplete="off"
                      aria-invalid={hata ? true : undefined}
                      aria-describedby={`${kimlik}-hata-${i}`}
                      onChange={(e) => {
                        const v = e.target.value;
                        setTaslak((t) => t.map((x, k) => (k === i ? { ...x, ad: v } : x)));
                      }}
                    />
                    <label htmlFor={`${kimlik}-aciklama-${i}`} className="sr-only">
                      {i + 1}. ölçüt neyi ölçer
                    </label>
                    <Input
                      id={`${kimlik}-aciklama-${i}`}
                      value={o.aciklama}
                      maxLength={OLCUT_ACIKLAMA_SINIRI}
                      autoComplete="off"
                      placeholder="Bu ölçüt neyi ölçer?"
                      onChange={(e) => {
                        const v = e.target.value;
                        setTaslak((t) => t.map((x, k) => (k === i ? { ...x, aciklama: v } : x)));
                      }}
                    />
                    <AlanHatasi id={`${kimlik}-hata-${i}`}>{hata ? hata.mesaj : null}</AlanHatasi>
                  </fieldset>
                );
              })}
              <div className="flex flex-wrap gap-2">
                <Button type="button" onClick={kaydet}>
                  Ölçütleri kaydet
                </Button>
                <Button type="button" variant="outline" onClick={() => setDuzenleniyor(false)}>
                  Vazgeç
                </Button>
              </div>
            </div>
          ) : (
            <>
              <dl className="flex flex-col gap-2">
                {olcutler.map((o) => (
                  <div key={o.ad}>
                    <dt className="font-medium">{o.ad}</dt>
                    {o.aciklama ? <dd className="text-[15px] text-ikincil">{o.aciklama}</dd> : null}
                  </div>
                ))}
              </dl>
              <p className="text-[15px] text-ikincil">
                Her ölçüt 1 ile 5 arasında puanlanır. Toplam not verilmez; notu siz verirsiniz.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setTaslak(olcutler.map((o) => ({ ...o })));
                    setGosterHata(false);
                    setDuzenleniyor(true);
                  }}
                >
                  <Pencil strokeWidth={1.75} aria-hidden />
                  Ölçütleri düzenle
                </Button>
                {varsayilanda ? null : (
                  <Button type="button" variant="ghost" onClick={onSifirla}>
                    <RotateCcw strokeWidth={1.75} aria-hidden />
                    Varsayılana dön
                  </Button>
                )}
              </div>
            </>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
