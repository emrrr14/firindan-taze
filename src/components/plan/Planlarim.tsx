import { Copy, FolderOpen, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useId, useState } from "react";
import type { FormEvent } from "react";

import { AlanHatasi } from "@/components/AlanHatasi";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { dersSatiri } from "@/lib/ders";
import { bolumSayisi, ilerlemeMetni, onayliSayisi } from "@/lib/plan-blocks";
import {
  AD_SINIRI,
  PLAN_SINIRI,
  sonPlanlar,
  type DepoDurumu,
  type PlanDeposu,
  type PlanKaydi,
} from "@/lib/plan-kayit";
import { sureEtiketi, sureOzeti } from "@/lib/sure";

const tarih = (zaman: number) =>
  new Date(zaman).toLocaleString("tr-TR", {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });

/**
 * "Planlarım": every plan saved in this browser. Opening one puts its lesson back in the
 * strip; nothing is deleted unless the teacher asks for that plan to be deleted.
 */
export function Planlarim({
  acik,
  onAcikDegis,
  depo,
  gorunenId,
  okunamayan,
  durum,
  dersSecili,
  onAc,
  onYeni,
  onKopyala,
  onAdlandir,
  onSil,
}: {
  acik: boolean;
  onAcikDegis: (acik: boolean) => void;
  depo: PlanDeposu;
  /** The plan on the page behind the dialog. */
  gorunenId: string | null;
  okunamayan: number;
  durum: DepoDurumu;
  /** A lesson is in the strip, so a new plan can be made for it. */
  dersSecili: boolean;
  onAc: (id: string) => void;
  onYeni: () => void;
  onKopyala: (id: string) => void;
  onAdlandir: (id: string, ad: string) => void;
  onSil: (id: string) => void;
}) {
  const kimlik = useId();
  const [adlandirilan, setAdlandirilan] = useState<string | null>(null);
  const [yeniAd, setYeniAd] = useState("");
  const [adHatasi, setAdHatasi] = useState(false);
  const [silinecek, setSilinecek] = useState<PlanKaydi | null>(null);

  useEffect(() => {
    if (!acik) {
      setAdlandirilan(null);
      setAdHatasi(false);
    }
  }, [acik]);

  const planlar = sonPlanlar(depo);
  const dolu = depo.planlar.length >= PLAN_SINIRI;

  function adiKaydet(e: FormEvent, id: string) {
    e.preventDefault();
    if (yeniAd.trim().length === 0) {
      setAdHatasi(true);
      return;
    }
    onAdlandir(id, yeniAd);
    setAdlandirilan(null);
  }

  return (
    <>
      <Dialog open={acik} onOpenChange={onAcikDegis}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-[720px]">
          <DialogHeader>
            <DialogTitle>Planlarım</DialogTitle>
            <DialogDescription>
              Planlar yalnızca bu tarayıcıda saklanır; öğrenci yazısı içermez. En çok {PLAN_SINIRI}{" "}
              plan tutulur.
            </DialogDescription>
          </DialogHeader>

          {durum === "bozuk" ? (
            <p role="status" className="text-[15px]">
              Daha önce kaydedilen plan listesi okunamadı. Bir kopyası bu tarayıcıda saklandı; yeni
              planlarınız ayrıca kaydedilir.
            </p>
          ) : null}
          {durum === "kapali" ? (
            <p role="status" className="text-[15px]">
              Tarayıcı depolamaya izin vermiyor: planlar yalnızca bu sekme açıkken kalır.
            </p>
          ) : null}
          {okunamayan > 0 ? (
            <p role="status" className="text-[15px]">
              Kayıtlı planlardan {okunamayan} tanesi okunamadı ve listede gösterilmiyor.
            </p>
          ) : null}

          <div>
            <Button
              variant="secondary"
              disabled={!dersSecili || dolu}
              onClick={() => {
                onYeni();
                onAcikDegis(false);
              }}
            >
              <Plus strokeWidth={1.75} aria-hidden />
              Yeni plan oluştur
            </Button>
            {dolu ? (
              <p className="mt-2 text-[15px] text-ikincil">
                {PLAN_SINIRI} plan doldu. Yeni plan ya da kopya için önce bir planı silin.
              </p>
            ) : !dersSecili ? (
              <p className="mt-2 text-[15px] text-ikincil">Yeni plan için önce bir ders seçin.</p>
            ) : null}
          </div>

          {planlar.length === 0 ? (
            <p>Henüz kayıtlı plan yok. Ders seçip ilk planınızı hazırlayın.</p>
          ) : (
            <section aria-labelledby={`${kimlik}-liste`}>
              <h3 id={`${kimlik}-liste`} className="text-[18px]">
                Son kullanılan planlar
              </h3>
              <ul className="mt-2 flex flex-col">
                {planlar.map((p) => {
                  const acikPlan = p.id === gorunenId;
                  const satir = dersSatiri(p.girdi);
                  return (
                    <li key={p.id} className="border-t border-cizgi py-3 first:border-t-0">
                      {adlandirilan === p.id ? (
                        <form
                          onSubmit={(e) => adiKaydet(e, p.id)}
                          noValidate
                          className="flex flex-col gap-2"
                        >
                          <label htmlFor={`${kimlik}-ad`} className="text-[15px] font-medium">
                            Planın adı
                          </label>
                          <Input
                            id={`${kimlik}-ad`}
                            autoFocus
                            value={yeniAd}
                            maxLength={AD_SINIRI}
                            autoComplete="off"
                            aria-invalid={adHatasi ? true : undefined}
                            aria-describedby={`${kimlik}-ad-hata`}
                            onChange={(e) => {
                              setYeniAd(e.target.value);
                              setAdHatasi(false);
                            }}
                          />
                          <AlanHatasi id={`${kimlik}-ad-hata`}>
                            {adHatasi ? "Plana bir ad yazın." : null}
                          </AlanHatasi>
                          <div className="flex flex-wrap gap-2">
                            <Button type="submit">Kaydet</Button>
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() => setAdlandirilan(null)}
                            >
                              Vazgeç
                            </Button>
                          </div>
                        </form>
                      ) : (
                        <div className="grid items-start gap-x-3 gap-y-2 sm:grid-cols-[minmax(0,1fr)_auto]">
                          <div className="min-w-0">
                            <p className="break-words font-medium">
                              {p.ad === satir ? p.girdi.konu : p.ad}
                              {acikPlan ? (
                                <span className="ml-2 inline-flex rounded-full border border-bal bg-beyaz px-2 py-0.5 align-middle text-[14px] font-medium">
                                  Açık
                                </span>
                              ) : null}
                            </p>
                            <p className="mt-0.5 break-words text-[15px]">
                              {p.girdi.sinif}. sınıf{p.girdi.ders ? ` ${p.girdi.ders}` : ""} ·{" "}
                              {sureEtiketi(sureOzeti(p.plan, p.ekler, p.girdi.sure))}
                            </p>
                            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[15px] text-ikincil">
                              <span
                                aria-hidden="true"
                                className="h-1.5 w-24 overflow-hidden rounded-full bg-cizgi"
                              >
                                <span
                                  className="block h-full rounded-full bg-bal"
                                  style={{
                                    width: `${(onayliSayisi(p.onay, p.ekler) / bolumSayisi(p.ekler)) * 100}%`,
                                  }}
                                />
                              </span>
                              <span>{ilerlemeMetni(p.onay, p.ekler)}</span>
                              <span>Son değişiklik: {tarih(p.degisim)}</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            <Button
                              variant="outline"
                              disabled={acikPlan}
                              aria-label={`Planı aç: ${p.ad}`}
                              onClick={() => {
                                onAc(p.id);
                                onAcikDegis(false);
                              }}
                            >
                              <FolderOpen strokeWidth={1.75} aria-hidden />
                              Planı aç
                            </Button>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`Diğer işlemler: ${p.ad}`}
                                >
                                  <MoreHorizontal strokeWidth={1.75} aria-hidden />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem
                                  onSelect={() => {
                                    setYeniAd(p.ad);
                                    setAdHatasi(false);
                                    setAdlandirilan(p.id);
                                  }}
                                >
                                  <Pencil strokeWidth={1.75} aria-hidden />
                                  Yeniden adlandır
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  disabled={dolu}
                                  onSelect={() => {
                                    onKopyala(p.id);
                                    onAcikDegis(false);
                                  }}
                                >
                                  <Copy strokeWidth={1.75} aria-hidden />
                                  Kopyasını oluştur
                                </DropdownMenuItem>
                                <DropdownMenuItem onSelect={() => setSilinecek(p)}>
                                  <Trash2 strokeWidth={1.75} aria-hidden />
                                  Planı sil
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={silinecek !== null}
        onOpenChange={(a) => {
          if (!a) setSilinecek(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Bu plan silinsin mi?</AlertDialogTitle>
            <AlertDialogDescription>
              “{silinecek?.ad}” ve onayları bu tarayıcıdan silinir. Diğer planlarınız kalır. Geri
              alınamaz; saklamak isterseniz önce kopyalayın ya da PPTX olarak indirin.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Vazgeç</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (silinecek) onSil(silinecek.id);
                setSilinecek(null);
              }}
            >
              Planı sil
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
