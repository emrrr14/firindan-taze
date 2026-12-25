import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Ders } from "@/lib/lesson-context";

const SINIFLAR = Array.from({ length: 12 }, (_, i) => i + 1);

export const ORNEKLER: { sinif: number; konu: string }[] = [
  { sinif: 5, konu: "Kesirler" },
  { sinif: 7, konu: "Kuvvet ve enerji" },
  { sinif: 10, konu: "Tanzimat edebiyatı" },
];

export function DersFormu({
  baslangic,
  dugmeMetni,
  ornekleriGoster = false,
  onGonder,
}: {
  baslangic: Ders | null;
  dugmeMetni: string;
  ornekleriGoster?: boolean;
  onGonder: (ders: Ders) => void;
}) {
  const kimlik = useId();
  const [sinif, setSinif] = useState(baslangic ? String(baslangic.sinif) : "");
  const [konu, setKonu] = useState(baslangic?.konu ?? "");
  const [hatalar, setHatalar] = useState<{ sinif?: string; konu?: string }>({});
  const sinifRef = useRef<HTMLButtonElement>(null);
  const konuRef = useRef<HTMLInputElement>(null);

  // Fill the form once the saved lesson has been read from the browser.
  const baslangicSinif = baslangic?.sinif;
  const baslangicKonu = baslangic?.konu;
  useEffect(() => {
    if (baslangicSinif !== undefined && baslangicKonu !== undefined) {
      setSinif(String(baslangicSinif));
      setKonu(baslangicKonu);
    }
  }, [baslangicSinif, baslangicKonu]);

  function gonder(e: FormEvent) {
    e.preventDefault();
    const temizKonu = konu.trim();
    const yeni: { sinif?: string; konu?: string } = {};
    if (!sinif) yeni.sinif = "Sınıf seçin.";
    if (temizKonu.length < 2) yeni.konu = "Konu yazın (en az 2 karakter).";
    setHatalar(yeni);
    if (yeni.sinif) {
      sinifRef.current?.focus();
      return;
    }
    if (yeni.konu) {
      konuRef.current?.focus();
      return;
    }
    onGonder({
      sinif: Number(sinif),
      konu: temizKonu,
      ...(baslangic?.ders ? { ders: baslangic.ders } : {}),
    });
  }

  return (
    <form onSubmit={gonder} noValidate className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-[11rem_minmax(0,1fr)]">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${kimlik}-sinif`} className="font-semibold">
            Sınıf
          </label>
          <Select
            value={sinif}
            onValueChange={(v) => {
              setSinif(v);
              setHatalar((h) => (h.konu ? { konu: h.konu } : {}));
            }}
          >
            <SelectTrigger
              ref={sinifRef}
              id={`${kimlik}-sinif`}
              aria-invalid={hatalar.sinif ? true : undefined}
              aria-describedby={hatalar.sinif ? `${kimlik}-sinif-hata` : undefined}
            >
              <SelectValue placeholder="Sınıf seçin" />
            </SelectTrigger>
            <SelectContent>
              {SINIFLAR.map((n) => (
                <SelectItem key={n} value={String(n)}>
                  {n}. sınıf
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p id={`${kimlik}-sinif-hata`} role="alert" className="min-h-0 text-[15px] text-tugla">
            {hatalar.sinif}
          </p>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${kimlik}-konu`} className="font-semibold">
            Konu
          </label>
          <Input
            ref={konuRef}
            id={`${kimlik}-konu`}
            value={konu}
            maxLength={80}
            placeholder="Örn. Kuvvet ve enerji"
            autoComplete="off"
            aria-invalid={hatalar.konu ? true : undefined}
            aria-describedby={hatalar.konu ? `${kimlik}-konu-hata` : undefined}
            onChange={(e) => {
              setKonu(e.target.value);
              setHatalar((h) => (h.sinif ? { sinif: h.sinif } : {}));
            }}
          />
          <p id={`${kimlik}-konu-hata`} role="alert" className="min-h-0 text-[15px] text-tugla">
            {hatalar.konu}
          </p>
        </div>
      </div>
      <div>
        <Button type="submit" className="w-full sm:w-auto">
          {dugmeMetni}
        </Button>
      </div>
      {ornekleriGoster ? (
        <div className="flex flex-col gap-2 pt-2">
          <p className="text-[15px] text-karamel">Ya da bir örnekle başlayın:</p>
          <ul className="flex flex-wrap gap-2">
            {ORNEKLER.map((o) => (
              <li key={o.konu}>
                <button
                  type="button"
                  onClick={() => {
                    setSinif(String(o.sinif));
                    setKonu(o.konu);
                    setHatalar({});
                  }}
                  className="inline-flex min-h-11 cursor-pointer items-center rounded-full border border-cizgi bg-beyaz px-4 text-[15px] text-kabuk transition-colors hover:bg-tereyagi"
                >
                  {o.sinif}. sınıf, {o.konu}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </form>
  );
}
