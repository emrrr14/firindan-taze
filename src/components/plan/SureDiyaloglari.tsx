import { Link } from "@tanstack/react-router";
import { useEffect, useId, useState } from "react";

import { SureTablosu } from "@/components/plan/SureTablosu";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import type { PlanKaydi } from "@/lib/plan-kayit";
import {
  EK_SURESI,
  EN_AZ_SLAYT_SURESI,
  hedefiKorumaOnerisi,
  sureEtiketi,
  sureOzeti,
} from "@/lib/sure";

const SECENEK = "h-auto w-full justify-start py-2.5 text-left";
const ONAY_NOTU =
  "Onayladığınız slaytların onayı korunur; yalnızca süreleri değişir. Her slaytın süresini sonradan da düzenleyebilirsiniz.";

/**
 * Adding a reinforcement activity to a plan. The teacher decides what happens to the lesson's
 * length: it grows by the activity, or the slides give up those minutes, and the new
 * minutes are shown before anything changes.
 */
export function EtkinlikEkle({
  acik,
  adaylar,
  aciklama,
  onceHazirla = false,
  onEkle,
  onKapat,
}: {
  acik: boolean;
  /** Plans the activity can go into; the first one is chosen to begin with. */
  adaylar: PlanKaydi[];
  /** Why the teacher is asked to choose a plan, when that needs saying. */
  aciklama?: string | undefined;
  /** The activity's own lesson has no plan yet: preparing one first is the offered way. */
  onceHazirla?: boolean;
  /** `sureler`: new minutes for the five slides, or null to leave them as they are. */
  onEkle: (planId: string, sureler: number[] | null) => void;
  onKapat: () => void;
}) {
  const kimlik = useId();
  const ilkId = adaylar[0]?.id ?? null;
  const [planId, setPlanId] = useState<string | null>(ilkId);
  const [adim, setAdim] = useState<"secim" | "oneri">("secim");

  useEffect(() => {
    if (acik) {
      setPlanId(ilkId);
      setAdim("secim");
    }
  }, [acik, ilkId]);

  const hedef = adaylar.find((p) => p.id === planId) ?? adaylar[0];
  const ozet = hedef ? sureOzeti(hedef.plan, hedef.ekler, hedef.girdi.sure) : null;
  const oneri =
    hedef && ozet ? hedefiKorumaOnerisi(hedef.plan, ozet.ek + EK_SURESI, ozet.hedef) : null;

  return (
    <Dialog
      open={acik && hedef !== undefined}
      onOpenChange={(a) => {
        if (!a) onKapat();
      }}
    >
      <DialogContent className="max-h-[92dvh] overflow-y-auto">
        {hedef && ozet ? (
          adim === "secim" ? (
            <>
              <DialogHeader>
                <DialogTitle>Pekiştirme etkinliğini plana ekle</DialogTitle>
                <DialogDescription>
                  Etkinlik {EK_SURESI} dakika sürer ve plana taslak olarak eklenir.
                  {aciklama ? ` ${aciklama}` : ""}
                </DialogDescription>
              </DialogHeader>
              {adaylar.length > 1 ? (
                <fieldset className="flex flex-col gap-2">
                  <legend className="mb-1 font-medium">Hangi plana eklensin?</legend>
                  <RadioGroup value={hedef.id} onValueChange={setPlanId}>
                    {adaylar.map((p) => (
                      <label
                        key={p.id}
                        htmlFor={`${kimlik}-${p.id}`}
                        className="flex min-h-11 cursor-pointer items-center gap-3"
                      >
                        <RadioGroupItem id={`${kimlik}-${p.id}`} value={p.id} />
                        <span className="min-w-0 break-words">{p.ad}</span>
                      </label>
                    ))}
                  </RadioGroup>
                </fieldset>
              ) : (
                <p className="break-words">
                  <span className="font-medium">Plan: </span>
                  {hedef.ad}
                </p>
              )}
              <p>Bu planın süresi şu an {sureEtiketi(ozet)}.</p>
              <div className="flex flex-col gap-2">
                {onceHazirla ? (
                  <>
                    <Button asChild className={SECENEK}>
                      <Link to="/hazirla" onClick={onKapat}>
                        Önce bu ders için plan hazırla
                      </Link>
                    </Button>
                    <p className="text-[15px] text-ikincil">
                      Etkinlik önerisi Hazırla sayfasında bekler; plan hazırlanınca oradan
                      eklersiniz.
                    </p>
                  </>
                ) : null}
                <Button
                  variant={onceHazirla ? "outline" : "default"}
                  className={SECENEK}
                  onClick={() => onEkle(hedef.id, null)}
                >
                  Etkinliği ekle, dersi {ozet.toplam + EK_SURESI} dakikaya çıkar
                </Button>
                <Button
                  variant="outline"
                  className={SECENEK}
                  disabled={!oneri}
                  onClick={() => setAdim("oneri")}
                >
                  {ozet.hedef} dakikayı koru ve süreleri yeniden düzenle
                </Button>
                {oneri ? null : (
                  <p className="text-[15px] text-ikincil">
                    Slaytlar {EN_AZ_SLAYT_SURESI} dakikadan kısa olamayacağı için bu plan{" "}
                    {ozet.hedef} dakikaya sığdırılamıyor.
                  </p>
                )}
                <Button
                  variant="ghost"
                  className="w-full sm:w-auto sm:self-start"
                  onClick={onKapat}
                >
                  Vazgeç
                </Button>
              </div>
            </>
          ) : oneri ? (
            <>
              <DialogHeader>
                <DialogTitle>Süreler şöyle değişecek</DialogTitle>
                <DialogDescription>
                  Ders {ozet.hedef} dakikada kalır; etkinliğin {EK_SURESI} dakikası slaytlardan
                  alınır.
                </DialogDescription>
              </DialogHeader>
              <SureTablosu
                basliklar={hedef.plan.slaytlar.map((s) => s.baslik)}
                simdi={oneri.simdi}
                oneri={oneri.oneri}
                ekSuresi={ozet.ek + EK_SURESI}
              />
              <p className="text-[15px] text-ikincil">{ONAY_NOTU}</p>
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button variant="outline" onClick={() => setAdim("secim")}>
                  Geri
                </Button>
                <Button onClick={() => onEkle(hedef.id, oneri.oneri)}>
                  Süreleri uygula ve etkinliği ekle
                </Button>
              </div>
            </>
          ) : null
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

/** Bringing a plan back to its lesson length: the proposal first, then the teacher's yes. */
export function SureDuzeni({
  acik,
  kayit,
  onUygula,
  onKapat,
}: {
  acik: boolean;
  kayit: PlanKaydi;
  onUygula: (sureler: number[]) => void;
  onKapat: () => void;
}) {
  const ozet = sureOzeti(kayit.plan, kayit.ekler, kayit.girdi.sure);
  const oneri = hedefiKorumaOnerisi(kayit.plan, ozet.ek, ozet.hedef);
  return (
    <Dialog
      open={acik && oneri !== null}
      onOpenChange={(a) => {
        if (!a) onKapat();
      }}
    >
      <DialogContent className="max-h-[92dvh] overflow-y-auto">
        {oneri ? (
          <>
            <DialogHeader>
              <DialogTitle>Süreler {ozet.hedef} dakikaya göre düzenlensin mi?</DialogTitle>
              <DialogDescription>
                Slaytların süreleri, oranları korunarak ders süresine sığdırılır.
              </DialogDescription>
            </DialogHeader>
            <SureTablosu
              basliklar={kayit.plan.slaytlar.map((s) => s.baslik)}
              simdi={oneri.simdi}
              oneri={oneri.oneri}
              ekSuresi={ozet.ek}
            />
            <p className="text-[15px] text-ikincil">{ONAY_NOTU}</p>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="outline" onClick={onKapat}>
                Vazgeç
              </Button>
              <Button onClick={() => onUygula(oneri.oneri)}>Süreleri uygula</Button>
            </div>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
