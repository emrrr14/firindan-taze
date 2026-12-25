import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent } from "react";

import { AlanHatasi } from "@/components/AlanHatasi";
import { Firinda } from "@/components/Firinda";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { KONU_EN_COK, KONU_MESAJLARI, konuDurumu } from "@/lib/ders";
import { kisiselVeriVar } from "@/lib/kisisel-veri";
import { SerbestKonuSema, serbestMi, type Ders } from "@/lib/lesson-context";
import {
  PROGRAM_ADLARI,
  dersler,
  detayYukle,
  temaBul,
  temaEtiketi,
  type TemaDetayi,
} from "@/lib/mufredat";

const SINIFLAR = Array.from({ length: 12 }, (_, i) => i + 1);
const GENEL = "genel";
// Long option lists open no wider than the screen, and their text wraps.
const GENIS_LISTE = "max-w-[min(44rem,calc(100vw-1.5rem))]";
const UZUN_DEGER = "whitespace-normal text-left";

// Real picks from the programme.
export const ORNEKLER = [
  { sinif: 5, temaId: "t447" },
  { sinif: 7, temaId: "t429" },
  { sinif: 10, temaId: "t242" },
].flatMap((o) => {
  const b = temaBul(o.sinif, o.temaId);
  return b
    ? [{ sinif: o.sinif, dersKodu: b.liste.dersKodu, ders: b.liste.ders, tema: b.tema }]
    : [];
});

function kisalt(metin: string, sinir: number): string {
  if (metin.length <= sinir) return metin;
  const kesik = metin.slice(0, sinir);
  const bosluk = kesik.lastIndexOf(" ");
  return `${kesik.slice(0, bosluk > sinir * 0.6 ? bosluk : sinir).trimEnd()}…`;
}

type Hatalar = { sinif?: string; ders?: string; tema?: string; konu?: string };

const BAGLANTI_DUGMESI =
  "inline-flex min-h-11 cursor-pointer items-center text-left text-baglanti underline underline-offset-4 hover:text-cini-koyu";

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
  const mebBaslangic = baslangic && !serbestMi(baslangic) ? baslangic : null;
  const serbestBaslangic = baslangic && serbestMi(baslangic) ? baslangic : null;
  const [sinif, setSinif] = useState(baslangic ? String(baslangic.sinif) : "");
  const [dersKodu, setDersKodu] = useState(mebBaslangic?.dersKodu ?? "");
  const [temaId, setTemaId] = useState(mebBaslangic?.temaId ?? "");
  const [ciktiKodu, setCiktiKodu] = useState(mebBaslangic?.ciktiKodu ?? GENEL);
  // The teacher's own topic instead of a pick from the programme.
  const [serbest, setSerbest] = useState(serbestBaslangic !== null);
  const [konu, setKonu] = useState(serbestBaslangic?.konu ?? "");
  const konuRef = useRef<HTMLInputElement>(null);
  const [hatalar, setHatalar] = useState<Hatalar>({});
  const [detay, setDetay] = useState<{ anahtar: string; veri: Record<string, TemaDetayi> } | null>(
    null,
  );
  const [yuklenemedi, setYuklenemedi] = useState<string | null>(null);
  const [icerikAcik, setIcerikAcik] = useState(false);
  const sinifRef = useRef<HTMLButtonElement>(null);
  const dersRef = useRef<HTMLButtonElement>(null);
  const temaRef = useRef<HTMLButtonElement>(null);

  // Fill the form once the saved lesson has been read from the browser.
  const bSinif = baslangic?.sinif;
  const bDers = mebBaslangic?.dersKodu;
  const bTema = mebBaslangic?.temaId;
  const bCikti = mebBaslangic?.ciktiKodu;
  const bKonu = serbestBaslangic?.konu;
  useEffect(() => {
    if (bSinif !== undefined && bKonu !== undefined) {
      setSinif(String(bSinif));
      setKonu(bKonu);
      setSerbest(true);
    } else if (bSinif !== undefined && bDers !== undefined && bTema !== undefined) {
      setSinif(String(bSinif));
      setDersKodu(bDers);
      setTemaId(bTema);
      setCiktiKodu(bCikti ?? GENEL);
      setSerbest(false);
    }
  }, [bSinif, bDers, bTema, bCikti, bKonu]);

  const dersListesi = sinif ? dersler(Number(sinif)) : [];
  const liste = dersListesi.find((d) => d.dersKodu === dersKodu) ?? null;
  const tema = liste?.temalar.find((t) => t.id === temaId) ?? null;

  // Outcomes and the content framework live in a per-course file, loaded when a course is set.
  const anahtar = liste && liste.program === "maarif" ? `${sinif}-${liste.dersKodu}` : null;
  useEffect(() => {
    if (!anahtar) return;
    const [s, ...kod] = anahtar.split("-");
    let iptal = false;
    detayYukle(Number(s), kod.join("-"))
      .then((veri) => {
        if (iptal) return;
        if (veri) setDetay({ anahtar, veri });
        else setYuklenemedi(anahtar);
      })
      .catch(() => {
        if (!iptal) setYuklenemedi(anahtar);
      });
    return () => {
      iptal = true;
    };
  }, [anahtar]);

  const temaDetayi =
    tema && detay && detay.anahtar === anahtar ? (detay.veri[tema.id] ?? null) : null;
  const ciktiVar = tema !== null && (tema.n ?? 0) > 0 && yuklenemedi !== anahtar;
  const yukleniyor = ciktiVar && !temaDetayi;
  const seciliCikti = temaDetayi?.cikti.find((c) => c.kod === ciktiKodu) ?? null;
  const icerik = temaDetayi?.icerik ?? "";

  function sinifSec(v: string) {
    if (!v) return;
    setSinif(v);
    setDersKodu("");
    setTemaId("");
    setCiktiKodu(GENEL);
    setIcerikAcik(false);
    setHatalar({});
  }
  function dersSec(v: string) {
    if (!v) return;
    setDersKodu(v);
    setTemaId("");
    setCiktiKodu(GENEL);
    setIcerikAcik(false);
    setHatalar({});
  }
  function temaSec(v: string) {
    if (!v) return;
    setTemaId(v);
    setCiktiKodu(GENEL);
    setIcerikAcik(false);
    setHatalar({});
  }

  // Switching between the programme and a typed topic keeps the grade and clears the errors.
  function modDegistir(yeniMod: boolean) {
    setSerbest(yeniMod);
    setHatalar({});
  }

  const konuUzunlugu = konuDurumu(konu).uzunluk;
  const konuFazla = konuDurumu(konu).hata === "uzun";

  function serbestGonder() {
    const yeni: Hatalar = {};
    const temiz = SerbestKonuSema.safeParse(konu);
    const durum = konuDurumu(konu);
    if (!sinif) yeni.sinif = "Sınıf seçin.";
    // Empty, too short and too long are different problems: each gets its own message.
    if (durum.hata) yeni.konu = KONU_MESAJLARI[durum.hata];
    else if (!temiz.success) yeni.konu = "Lütfen geçerli bir konu yazın.";
    else if (kisiselVeriVar(temiz.data)) {
      yeni.konu = "Konuda telefon, e-posta ya da kimlik numarası olmamalı.";
    }
    setHatalar(yeni);
    if (yeni.sinif) return void sinifRef.current?.focus();
    if (yeni.konu || !temiz.success) return void konuRef.current?.focus();
    onGonder({ sinif: Number(sinif), serbest: true, konu: temiz.data });
  }

  function gonder(e: FormEvent) {
    e.preventDefault();
    if (serbest) return serbestGonder();
    const yeni: Hatalar = {};
    if (!sinif) yeni.sinif = "Sınıf seçin.";
    else if (!liste) yeni.ders = "Ders seçin.";
    else if (!tema) yeni.tema = "Ünite ya da tema seçin.";
    setHatalar(yeni);
    if (yeni.sinif) return void sinifRef.current?.focus();
    if (yeni.ders) return void dersRef.current?.focus();
    if (yeni.tema) return void temaRef.current?.focus();
    if (!liste || !tema) return;
    onGonder({
      sinif: Number(sinif),
      dersKodu: liste.dersKodu,
      ders: liste.ders,
      temaId: tema.id,
      konu: tema.ad,
      ...(ciktiVar && ciktiKodu !== GENEL ? { ciktiKodu } : {}),
    });
  }

  return (
    <form onSubmit={gonder} noValidate className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-[9.5rem_minmax(0,1fr)]">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${kimlik}-sinif`} className="font-medium">
            Sınıf
          </label>
          <Select value={sinif} onValueChange={sinifSec}>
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
          <AlanHatasi id={`${kimlik}-sinif-hata`}>{hatalar.sinif}</AlanHatasi>
        </div>
        {serbest ? (
          <div className="flex min-w-0 flex-col gap-1.5">
            <label htmlFor={`${kimlik}-konu`} className="font-medium">
              Konu
            </label>
            <Input
              ref={konuRef}
              id={`${kimlik}-konu`}
              value={konu}
              // No hard stop at 80: a longer paste stays whole, and the counter and the
              // message say why it cannot be saved. Nothing is cut silently.
              maxLength={400}
              autoComplete="off"
              placeholder="Örnek: Mevsimler nasıl oluşur?"
              aria-invalid={hatalar.konu || konuFazla ? true : undefined}
              aria-describedby={`${kimlik}-konu-sayac ${kimlik}-konu-not ${kimlik}-konu-hata`}
              onChange={(e) => {
                setKonu(e.target.value);
                setHatalar({});
              }}
            />
            <div className="flex items-start justify-between gap-3">
              <AlanHatasi id={`${kimlik}-konu-hata`}>
                {hatalar.konu ?? (konuFazla ? KONU_MESAJLARI.uzun : null)}
              </AlanHatasi>
              <p
                id={`${kimlik}-konu-sayac`}
                className={
                  konuFazla
                    ? "shrink-0 text-[15px] font-medium tabular-nums text-tugla"
                    : "shrink-0 text-[15px] tabular-nums text-ikincil"
                }
              >
                <span className="sr-only">Karakter sayısı: </span>
                {konuUzunlugu} / {KONU_EN_COK}
              </p>
            </div>
          </div>
        ) : (
          <div className="flex min-w-0 flex-col gap-1.5">
            <label htmlFor={`${kimlik}-ders`} className="font-medium">
              Ders
            </label>
            <Select value={dersKodu} onValueChange={dersSec} disabled={!sinif}>
              <SelectTrigger
                ref={dersRef}
                id={`${kimlik}-ders`}
                className={UZUN_DEGER}
                aria-invalid={hatalar.ders ? true : undefined}
                aria-describedby={hatalar.ders ? `${kimlik}-ders-hata` : undefined}
              >
                <SelectValue placeholder="Ders seçin" />
              </SelectTrigger>
              <SelectContent>
                {dersListesi.map((d) => (
                  <SelectItem key={d.dersKodu} value={d.dersKodu}>
                    {d.ders}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <AlanHatasi id={`${kimlik}-ders-hata`}>{hatalar.ders}</AlanHatasi>
          </div>
        )}
      </div>

      {serbest ? (
        <div className="flex flex-col gap-1 text-[15px] text-ikincil">
          <p id={`${kimlik}-konu-not`}>
            Kendi yazdığınız konu MEB programına bağlanmaz; taslaklar yalnızca sınıf düzeyine göre
            hazırlanır.
          </p>
          <div>
            <button type="button" className={BAGLANTI_DUGMESI} onClick={() => modDegistir(false)}>
              MEB programından seç
            </button>
          </div>
        </div>
      ) : (
        <div className="flex min-w-0 flex-col gap-1.5">
          <label htmlFor={`${kimlik}-tema`} className="font-medium">
            Ünite / tema
          </label>
          <Select value={temaId} onValueChange={temaSec} disabled={!liste}>
            <SelectTrigger
              ref={temaRef}
              id={`${kimlik}-tema`}
              className={UZUN_DEGER}
              aria-invalid={hatalar.tema ? true : undefined}
              aria-describedby={hatalar.tema ? `${kimlik}-tema-hata` : undefined}
            >
              <SelectValue placeholder="Ünite ya da tema seçin" />
            </SelectTrigger>
            <SelectContent className={GENIS_LISTE}>
              {(liste?.temalar ?? []).map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {temaEtiketi(t)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <AlanHatasi id={`${kimlik}-tema-hata`}>{hatalar.tema}</AlanHatasi>
        </div>
      )}

      {!serbest && ciktiVar ? (
        <div className="flex min-w-0 flex-col gap-1.5">
          <label htmlFor={`${kimlik}-cikti`} className="font-medium">
            Öğrenme çıktısı (isteğe bağlı)
          </label>
          <Select
            value={ciktiKodu}
            onValueChange={(v) => {
              if (v) setCiktiKodu(v);
            }}
            disabled={yukleniyor}
          >
            <SelectTrigger
              id={`${kimlik}-cikti`}
              className={UZUN_DEGER}
              aria-describedby={seciliCikti ? `${kimlik}-cikti-tam` : undefined}
            >
              <SelectValue placeholder="Temanın geneli" />
            </SelectTrigger>
            <SelectContent className={GENIS_LISTE}>
              <SelectItem value={GENEL}>Temanın geneli</SelectItem>
              {(temaDetayi?.cikti ?? []).map((c) => (
                <SelectItem key={c.kod} value={c.kod}>
                  {c.kod} · {kisalt(c.metin, 110)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {yukleniyor ? (
            <Firinda mesaj="Öğrenme çıktıları yükleniyor…" className="text-[15px]" />
          ) : null}
          {seciliCikti ? (
            <p id={`${kimlik}-cikti-tam`} className="text-[15px] text-ikincil">
              {seciliCikti.kod} {seciliCikti.metin}
            </p>
          ) : null}
        </div>
      ) : null}

      {!serbest && liste && liste.program === "maarif" && tema ? (
        <div className="flex flex-col gap-1 text-[15px] text-ikincil">
          <p>
            MEB programı: {PROGRAM_ADLARI.maarif} · {tema.saat} ders saati
          </p>
          {icerik ? (
            <>
              <p className={icerikAcik ? undefined : "line-clamp-3"}>İçerik: {icerik}</p>
              {icerik.length > 150 ? (
                <div>
                  <button
                    type="button"
                    aria-expanded={icerikAcik}
                    onClick={() => setIcerikAcik((a) => !a)}
                    className="inline-flex min-h-11 cursor-pointer items-center text-baglanti underline underline-offset-4 hover:text-cini-koyu"
                  >
                    {icerikAcik ? "Daha az göster" : "Tümünü göster"}
                  </button>
                </div>
              ) : null}
            </>
          ) : null}
        </div>
      ) : null}
      {!serbest && liste && liste.program === "2018" ? (
        <div className="flex flex-col gap-1 text-[15px] text-ikincil">
          <p>MEB programı: 2018 öğretim programı. Bu sınıfta öğrenme çıktısı listesi yok.</p>
          {liste.dersKodu === "turkce" && (sinif === "4" || sinif === "8") ? (
            <p>Bu sınıfta temalar ders kitabına göre değişir; ilk üç tema zorunludur.</p>
          ) : null}
        </div>
      ) : null}

      {/* Under the programme's own rows, so the chain of selects stays unbroken. */}
      {serbest ? null : (
        <div>
          <button type="button" className={BAGLANTI_DUGMESI} onClick={() => modDegistir(true)}>
            Kendi konumu girmek istiyorum
          </button>
        </div>
      )}

      <div>
        {/* A topic over the limit cannot be saved; the reason is already under the field. */}
        <Button type="submit" className="w-full sm:w-auto" disabled={serbest && konuFazla}>
          {dugmeMetni}
        </Button>
      </div>
      {ornekleriGoster ? (
        <div className="flex flex-col gap-2 pt-2">
          <p className="text-[15px] text-ikincil">Ya da bir örnekle başlayın:</p>
          <ul className="flex flex-wrap gap-2">
            {ORNEKLER.map((o) => (
              <li key={o.tema.id}>
                <button
                  type="button"
                  onClick={() => {
                    setSerbest(false);
                    setSinif(String(o.sinif));
                    setDersKodu(o.dersKodu);
                    setTemaId(o.tema.id);
                    setCiktiKodu(GENEL);
                    setIcerikAcik(false);
                    setHatalar({});
                  }}
                  className="inline-flex min-h-11 cursor-pointer items-center rounded-full border border-yumusak-cizgi bg-yumusak px-4 py-1.5 text-left text-[15px] text-kabuk transition-colors hover:bg-beyaz"
                >
                  {o.sinif}. sınıf {o.ders}: {o.tema.ad}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </form>
  );
}
