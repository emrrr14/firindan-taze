import type { Kesir } from "./sayi";
import {
  istatistik,
  karsilastirilir,
  kesirIsareti,
  kesirKarsilastir,
  ortalamaAdimi,
  ortancaAdimi,
  sayiYaz,
  sutunFarki,
  ucDegerCumlesi,
} from "./cizim-hesap";
import { COZULMUS, SORULAN, type CizimDurumu } from "./cizim-durum";
import { cerceve, kesirYazisi, simgeSec } from "./cizim-ortak";
import type { Cizim } from "./cizim-schema";
import { metinEni, sigdir } from "./metin-olcu";
import { hucreCiz, sahneCiz, sahneMi, sahneTanimi } from "./sahne-turleri";
import { suAsamalari, suSahnesi } from "./su-dongusu";
import { esitle, RENK, simgeCiz, yay, yazi, type Cizimler, type Sekil } from "./sekiller";

export { RENK, type Cizimler, type Sekil } from "./sekiller";

// Lays a drawing out as a flat list of simple shapes. The page turns the list into SVG
// (`CizimSvg`) and the PowerPoint export into native shapes (`pptx.ts`), so both show the same.

/** A round step for an axis: 1, 2 or 5 times a power of ten. */
function adimSec(aralik: number, hedef: number): number {
  const ham = aralik / hedef;
  const kuvvet = 10 ** Math.floor(Math.log10(ham));
  const oran = ham / kuvvet;
  return (oran <= 1 ? 1 : oran <= 2 ? 2 : oran <= 5 ? 5 : 10) * kuvvet;
}

/** Round ends and ticks around the values; zero is included when it is near. */
export function eksen(
  degerler: number[],
  hedef = 5,
): { bas: number; son: number; isaretler: number[] } {
  let enAz = Math.min(...degerler);
  let enCok = Math.max(...degerler);
  if (enAz === enCok) {
    enAz -= 1;
    enCok += 1;
  }
  if (enAz > 0 && enAz < (enCok - enAz) * 0.6) enAz = 0;
  const adim = adimSec(enCok - enAz, hedef);
  const bas = Math.floor(enAz / adim + 1e-9) * adim;
  const son = Math.ceil(enCok / adim - 1e-9) * adim;
  const adet = Math.round((son - bas) / adim);
  return {
    bas,
    son,
    isaretler: Array.from({ length: adet + 1 }, (_, i) => Number((bas + i * adim).toPrecision(12))),
  };
}

// ---- One function per drawing ----

type Panel = { ad: string; acik: boolean; deger: string; islem: string; renk: string };

/** A result: its name and value on one line, how it was found under it. Closed: "Ortanca = ?". */
function sonucPaneli(p: Panel, x: number, y: number, w: number, h: number, tek: boolean): Sekil[] {
  const ic = w - 28;
  if (!p.acik) {
    return [
      { t: "kutu", x, y, w, h, r: 14, cizgi: RENK.ikincil, kalinlik: 1.5, kesik: true },
      yazi(`${p.ad} = ?`, x + 14, y, ic, h, {
        buyuk: 30,
        kucuk: 14,
        kalin: true,
        renk: RENK.ikincil,
      }),
    ];
  }
  if (tek) {
    return [
      { t: "kutu", x, y, w, h, r: 14, dolgu: p.renk },
      yazi(p.islem ? `${p.ad}: ${p.islem}` : `${p.ad} ${p.deger}`, x + 14, y, ic, h, {
        buyuk: 28,
        kucuk: 12,
        kalin: true,
        grup: "serit",
      }),
    ];
  }
  const ust = h * (p.islem ? 0.5 : 1);
  return [
    { t: "kutu", x, y, w, h, r: 14, dolgu: p.renk },
    yazi(`${p.ad} ${p.deger}`, x + 14, y + 4, ic, ust - 4, {
      buyuk: 32,
      kucuk: 13,
      kalin: true,
      grup: "sonuc",
      dikey: p.islem ? "alt" : "orta",
    }),
    ...(p.islem
      ? [
          yazi(p.islem, x + 14, y + ust + 1, ic, h - ust - 6, {
            buyuk: 25,
            kucuk: 11,
            dikey: "ust",
          }),
        ]
      : []),
  ];
}

function sayiDagilimi(
  c: Extract<Cizim, { tur: "sayi_dagilimi" }>,
  en: number,
  boy: number,
  d: CizimDurumu,
): Sekil[] {
  const s = istatistik(c.degerler);
  const birimli = (n: number) => `${sayiYaz(n)}${c.birim ? ` ${c.birim}` : ""}`;
  const n = c.degerler.length;
  // Finding the middle needs the order, so opening the median opens it too.
  const sirali = d.sirali || (d.ortanca && c.ortanca);
  const sira = c.degerler.map((_, i) => i);
  if (sirali) sira.sort((a, b) => (c.degerler[a] ?? 0) - (c.degerler[b] ?? 0) || a - b);
  const ortancaAcik = d.ortanca && c.ortanca;
  const ortalamaAcik = d.ortalama && c.ortalama;
  const hepsiAcik = sirali && (ortancaAcik || !c.ortanca) && (ortalamaAcik || !c.ortalama);
  const serit = en >= 600 && boy < 176;
  const uclu = !serit && hepsiAcik && c.ortalama && c.ortanca ? ucDegerCumlesi(s) : null;

  const paneller: Panel[] = [
    ...(c.ortanca
      ? [
          {
            ad: "Ortanca",
            acik: ortancaAcik,
            deger: birimli(s.ortanca),
            islem: ortancaAdimi(s, c.birim),
            renk: RENK.hamur,
          },
        ]
      : []),
    ...(c.ortalama
      ? [
          {
            ad: "Ortalama",
            acik: ortalamaAcik,
            deger: birimli(s.ortalama),
            islem: ortalamaAdimi(s, c.birim),
            renk: RENK.yumusak,
          },
        ]
      : []),
  ];

  const sekiller: Sekil[] = [];
  const kartlar = (x0: number, y0: number, w: number, h: number, sutun: number, ara: number) =>
    sira.forEach((k, i) => {
      const satirda = Math.floor(i / sutun);
      const x = x0 + (i % sutun) * (w + ara);
      const y = y0 + satirda * (h + ara);
      const orta = ortancaAcik && s.ortadakiler.includes(i);
      const uc = uclu !== null && s.ucDegerler.includes(i);
      sekiller.push(
        {
          t: "kutu",
          kart: k,
          x,
          y,
          w,
          h,
          r: Math.min(14, h * 0.18),
          dolgu: orta ? RENK.bal : RENK.beyaz,
          cizgi: orta ? RENK.kabuk : uc ? RENK.tugla : RENK.cizgi,
          kalinlik: orta || uc ? 3 : 2,
          ...(uc ? { kesik: true } : {}),
        },
        {
          ...yazi(sayiYaz(c.degerler[k] ?? 0), x + 3, y, w - 6, h, {
            buyuk: Math.min(48, h * 0.58),
            kucuk: 9,
            kalin: true,
            grup: "kart",
          }),
          kart: k,
        },
      );
    });

  // A strip: the cards on the left, the results on the right (two sets on one slide).
  if (serit) {
    const pw = paneller.length > 0 ? 356 : 0;
    const alan = en - pw - (pw ? 24 : 0);
    const ara = 10;
    const w = Math.min(96, (alan - ara * (n - 1)) / n);
    const h = Math.min(boy - 4, Math.max(46, w * 0.9));
    kartlar(0, (boy - h) / 2, w, h, n, ara);
    const pa = 8;
    const ph = Math.min(58, (boy - pa * (paneller.length - 1)) / Math.max(1, paneller.length));
    const toplam = paneller.length * ph + (paneller.length - 1) * pa;
    paneller.forEach((p, i) =>
      sekiller.push(...sonucPaneli(p, en - pw, (boy - toplam) / 2 + i * (ph + pa), pw, ph, true)),
    );
    return sekiller;
  }

  const { ust, alt, sekiller: cerceveSekilleri } = cerceve(c, en, boy, uclu);
  const dar = en < 450;
  const sutun = dar ? Math.min(n, n > 8 ? 6 : n === 7 || n === 8 ? 4 : n === 6 ? 3 : 5) : n;
  const satir = Math.ceil(n / sutun);
  const ara = dar ? 8 : 12;
  const H = alt - ust;
  const etiketH = 30;
  const ortaH = c.ortanca ? 28 : 0;
  const cizgiH = uclu && !dar && H >= 330 ? 104 : 0;
  const yan = !dar && paneller.length > 1;
  const panelSatiri = paneller.length === 0 ? 0 : yan ? 1 : paneller.length;
  const enCokPanel = 104;
  const enAzPanel = dar ? 66 : 62;
  // The cards take what the rest leaves; the panels shrink first.
  const kalan = (ph: number) =>
    H - etiketH - ortaH - cizgiH - panelSatiri * (ph + 10) - (satir - 1) * ara;
  const ph = kalan(enCokPanel) / satir >= 84 ? enCokPanel : enAzPanel;
  const kw = Math.min(150, (en - ara * (sutun - 1)) / sutun);
  const kh = Math.max(30, Math.min(kalan(ph) / satir, kw * 0.86, 112));
  const kullanilan =
    etiketH + satir * kh + (satir - 1) * ara + ortaH + cizgiH + panelSatiri * (ph + 10);
  const bosluk = Math.min(18, Math.max(0, (H - kullanilan) / 3));
  let y = ust + Math.max(0, (H - kullanilan - 2 * bosluk) / 2);

  const etiket = sirali ? "Küçükten büyüğe" : d.uygulama ? "Veriler" : "Verilen sırayla";
  sekiller.push(
    ...cerceveSekilleri,
    yazi(`${etiket}${c.birim ? ` (${c.birim})` : ""}`, 0, y, en, etiketH - 6, {
      buyuk: 22,
      kucuk: 13,
      renk: RENK.ikincil,
    }),
  );
  y += etiketH;
  const x0 = (en - sutun * kw - (sutun - 1) * ara) / 2;
  kartlar(x0, y, kw, kh, sutun, ara);
  if (ortancaAcik && satir === 1) {
    const ilk = s.ortadakiler[0] ?? 0;
    const son = s.ortadakiler[s.ortadakiler.length - 1] ?? ilk;
    const bas = x0 + ilk * (kw + ara);
    const w = (son - ilk) * (kw + ara) + kw;
    const genis = Math.max(w, 160);
    const tx = Math.min(en - genis, Math.max(0, bas + w / 2 - genis / 2));
    sekiller.push(
      yazi(ilk === son ? "Ortadaki" : "Ortadaki iki değer", tx, y + kh + 4, genis, 24, {
        buyuk: 21,
        kucuk: 13,
        kalin: true,
        renk: RENK.karamel,
      }),
    );
  }
  y += satir * kh + (satir - 1) * ara + ortaH + bosluk;

  // Far values pull the mean away from the median: the line shows by how much.
  if (cizgiH > 0) {
    const dogruY = y + 54;
    const e = eksen(c.degerler);
    const yer = (v: number) => 30 + ((v - e.bas) / (e.son - e.bas)) * (en - 60);
    sekiller.push({
      t: "cizgi",
      x1: 6,
      y1: dogruY,
      x2: en - 6,
      y2: dogruY,
      renk: RENK.kabuk,
      kalinlik: 2,
    });
    for (const v of e.isaretler) {
      sekiller.push(
        {
          t: "cizgi",
          x1: yer(v),
          y1: dogruY - 5,
          x2: yer(v),
          y2: dogruY + 5,
          renk: RENK.kabuk,
          kalinlik: 1.5,
        },
        yazi(sayiYaz(v), Math.min(en - 60, Math.max(0, yer(v) - 30)), dogruY + 7, 60, 20, {
          buyuk: 17,
          kucuk: 10,
          renk: RENK.ikincil,
        }),
      );
    }
    s.sirali.forEach((v, i) =>
      sekiller.push({
        t: "elips",
        x: yer(v) - 7,
        y: dogruY - 7,
        w: 14,
        h: 14,
        dolgu: s.ucDegerler.includes(i) ? RENK.tugla : RENK.kabuk,
        cizgi: RENK.beyaz,
        kalinlik: 1.5,
      }),
    );
    const isaretler = [
      { v: s.ortanca, ad: "Ortanca", renk: RENK.karamel },
      { v: s.ortalama, ad: "Ortalama", renk: RENK.ciniKoyu },
    ].sort((a, b) => a.v - b.v);
    let sag = -Infinity;
    for (const m of isaretler) {
      const w = metinEni(m.ad) * 19 + 8;
      const tx = Math.min(en - w, Math.max(0, sag + 6, yer(m.v) - w / 2));
      sag = tx + w;
      sekiller.push(
        yazi(m.ad, tx, dogruY - 52, w, 24, { buyuk: 19, kucuk: 11, kalin: true, renk: m.renk }),
        {
          t: "cizgi",
          x1: yer(m.v),
          y1: dogruY - 27,
          x2: yer(m.v),
          y2: dogruY - 9,
          renk: m.renk,
          kalinlik: 3,
          ok: true,
        },
      );
    }
    y += cizgiH;
  }
  y += bosluk;

  const pAra = 16;
  const pw = yan ? (en - pAra * (paneller.length - 1)) / paneller.length : Math.min(en, 560);
  paneller.forEach((p, i) => {
    const px = yan ? i * (pw + pAra) : (en - pw) / 2;
    sekiller.push(...sonucPaneli(p, px, yan ? y : y + i * (ph + 10), pw, ph, false));
  });
  return sekiller;
}

/** Cards in a row or a grid with nothing solved: things to put in order or in place. */
function kartDizisi(
  metinler: string[],
  x: number,
  y: number,
  en: number,
  boy: number,
  sutun: number,
  buyuk = 30,
): Sekil[] {
  const ara = 12;
  const satir = Math.ceil(metinler.length / sutun);
  const w = (en - ara * (sutun - 1)) / sutun;
  const h = (boy - ara * (satir - 1)) / satir;
  return metinler.flatMap((m, i): Sekil[] => {
    const kx = x + (i % sutun) * (w + ara);
    const ky = y + Math.floor(i / sutun) * (h + ara);
    return [
      {
        t: "kutu",
        x: kx,
        y: ky,
        w,
        h,
        r: 12,
        dolgu: RENK.beyaz,
        cizgi: RENK.ikincil,
        kalinlik: 1.5,
        kesik: true,
      },
      yazi(m, kx + 8, ky + 2, w - 16, h - 4, { buyuk, kucuk: 11, kalin: true, grup: "dizi" }),
    ];
  });
}

const alfabetik = (l: string[]) => [...l].sort((a, b) => a.localeCompare(b, "tr"));

function sayiDogrusu(
  c: Extract<Cizim, { tur: "sayi_dogrusu" }>,
  en: number,
  boy: number,
  d: CizimDurumu,
): Sekil[] {
  const { ust, alt, sekiller } = cerceve(c, en, boy);
  const bekleyen = d.uygulama && d.siralat && !d.sonuc;
  const tekil = [...new Set(c.degerler)];
  const adi = (v: number) => `${sayiYaz(v)}${c.birim ? ` ${c.birim}` : ""}`;
  const y = bekleyen ? ust + (alt - ust) * 0.72 : (ust + alt) / 2 + 20;
  if (bekleyen) {
    const sutun = en < 450 ? Math.min(4, tekil.length) : tekil.length;
    const w = Math.min(en, sutun * 130);
    const h = Math.min((alt - ust) * 0.42, Math.ceil(tekil.length / sutun) * 74);
    sekiller.push(...kartDizisi(tekil.map(adi), (en - w) / 2, ust + 4, w, h, sutun));
  }
  const e = eksen(c.degerler, en < 450 ? 4 : 6);
  const yer = (v: number) => 34 + ((v - e.bas) / (e.son - e.bas)) * (en - 68);
  sekiller.push({
    t: "cizgi",
    x1: 6,
    y1: y,
    x2: en - 6,
    y2: y,
    renk: RENK.kabuk,
    kalinlik: 3,
    ok: true,
  });
  for (const v of e.isaretler) {
    sekiller.push(
      { t: "cizgi", x1: yer(v), y1: y - 8, x2: yer(v), y2: y + 8, renk: RENK.kabuk, kalinlik: 2 },
      yazi(sayiYaz(v), Math.min(en - 64, Math.max(0, yer(v) - 32)), y + 12, 64, 26, {
        buyuk: en < 450 ? 17 : 21,
        kucuk: 10,
        renk: RENK.ikincil,
      }),
    );
  }
  if (bekleyen) return sekiller;
  // Labels climb when they would touch the one before them.
  const doluluk: number[] = [];
  const sirali = [...tekil].sort((a, b) => a - b);
  const punto = en < 450 ? 20 : 27;
  const katBoyu = Math.min(punto * 1.45, (y - ust - 40) / Math.max(1, Math.min(sirali.length, 5)));
  for (const v of sirali) {
    const ad = adi(v);
    const w = metinEni(ad) * punto + 14;
    const x = Math.min(en - w, Math.max(0, yer(v) - w / 2));
    let kat = doluluk.findIndex((sag) => sag + 4 <= x);
    if (kat === -1) kat = doluluk.length;
    doluluk[kat] = x + w;
    const ky = Math.max(ust, y - 30 - katBoyu - kat * katBoyu);
    sekiller.push(
      {
        t: "cizgi",
        x1: yer(v),
        y1: ky + katBoyu,
        x2: yer(v),
        y2: y - 9,
        renk: RENK.cini,
        kalinlik: 2,
        kesik: true,
      },
      {
        t: "elips",
        x: yer(v) - 9,
        y: y - 9,
        w: 18,
        h: 18,
        dolgu: RENK.cini,
        cizgi: RENK.beyaz,
        kalinlik: 2,
      },
      yazi(ad, x, ky, w, katBoyu, {
        buyuk: punto,
        kucuk: 11,
        kalin: true,
        renk: RENK.ciniKoyu,
      }),
    );
  }
  return sekiller;
}

function sutun(
  c: Extract<Cizim, { tur: "sutun" }>,
  en: number,
  boy: number,
  d: CizimDurumu,
): Sekil[] {
  const { ust, alt, sekiller } = cerceve(c, en, boy, d.sonuc ? sutunFarki(c) : null);
  const n = c.ogeler.length;
  const taban = alt - 48;
  const tavan = ust + 38;
  const enCok = Math.max(...c.ogeler.map((o) => o.deger), 0) || 1;
  const dilim = en / n;
  const w = Math.min(130, dilim * 0.62);
  c.ogeler.forEach((o, i) => {
    const h = (o.deger / enCok) * (taban - tavan);
    const x = i * dilim + (dilim - w) / 2;
    const tepe = d.sonuc && sutunFarki(c) !== null && o.deger === enCok;
    sekiller.push(
      {
        t: "kutu",
        x,
        y: taban - Math.max(h, 1),
        w,
        h: Math.max(h, 1),
        dolgu: tepe ? RENK.cini : RENK.bal,
      },
      yazi(
        `${sayiYaz(o.deger)}${c.birim ? ` ${c.birim}` : ""}`,
        i * dilim + 2,
        taban - h - 34,
        dilim - 4,
        32,
        { buyuk: 27, kucuk: 9, kalin: true, dikey: "alt", grup: "deger" },
      ),
      yazi(o.ad, i * dilim + 3, taban + 4, dilim - 6, 44, {
        buyuk: 25,
        kucuk: 9,
        dikey: "ust",
        grup: "ad",
      }),
    );
  });
  sekiller.push({ t: "cizgi", x1: 0, y1: taban, x2: en, y2: taban, renk: RENK.kabuk, kalinlik: 2 });
  return sekiller;
}

/** Two toppings on each piece, in the same places: the pieces stay easy to count. */
function malzeme(k: { payda: number }, adet: number, mx: number, my: number, r: number): Sekil[] {
  const aci = (2 * Math.PI) / k.payda;
  const b = Math.min(r * 0.085, r * 0.26 * aci);
  return Array.from({ length: adet }, (_, p) => {
    const orta = -Math.PI / 2 + (p + 0.5) * aci;
    return [
      [orta - aci * 0.16, 0.72],
      [orta + aci * 0.14, 0.48],
    ].map(([t = 0, u = 0]): Sekil => ({
      t: "elips",
      x: mx + r * u * Math.cos(t) - b,
      y: my + r * u * Math.sin(t) - b,
      w: 2 * b,
      h: 2 * b,
      dolgu: RENK.cini,
    }));
  }).flat();
}

function kesir(
  c: Extract<Cizim, { tur: "kesir" }>,
  en: number,
  boy: number,
  d: CizimDurumu,
): Sekil[] {
  const { ust, alt, sekiller } = cerceve(c, en, boy);
  const n = c.kesirler.length;
  const sonuc = karsilastirilir(c) ? kesirKarsilastir(c.kesirler) : null;
  const boyali = !(d.boyat && !d.sonuc);
  const yuvarlak = c.bicim ? c.bicim !== "serit" : d.daire;
  const pizza = c.bicim === "pizza" || c.bicim === "dilim";
  // "Hangi kesir?": the picture shows the parts, the students say the fraction.
  const kesri = (k: Kesir, x: number, y: number, w: number, h: number): Sekil[] => {
    // A whole that is only cut has no fraction beside it.
    if (k.pay === 0) return [];
    if (!d.adSor || d.sonuc) return kesirYazisi(k.pay, k.payda, x, y, w, h);
    const b = Math.min(w, h, 64);
    return [
      {
        t: "kutu",
        x: x + (w - b) / 2,
        y: y + (h - b) / 2,
        w: b,
        h: b,
        r: 10,
        dolgu: RENK.beyaz,
        cizgi: RENK.ikincil,
        kesik: true,
      },
      yazi("?", x + (w - b) / 2, y + (h - b) / 2, b, b, {
        buyuk: 36,
        kucuk: 16,
        kalin: true,
        renk: RENK.ikincil,
      }),
    ];
  };

  if (yuvarlak && n <= 3 && en / n >= 150) {
    const isaretEni = n > 1 ? (en < 450 ? 40 : 90) : 0;
    const dilim = (en - isaretEni * (n - 1)) / n;
    const yaziH = en < 450 ? 74 : 96;
    // Every whole has the same size: that is what makes the pieces comparable.
    // On the wide slide the fraction stands beside its whole, so the whole can be large.
    // In a low, narrow place it stands there too, smaller, when that leaves a larger whole.
    const adEni = en >= 600 ? 100 : 56;
    const yandaCap = Math.min(dilim - adEni - 4, alt - ust - 8, 320);
    const altCap = Math.min(dilim - 8, alt - ust - yaziH - 14, 300);
    const yanda = en >= 600 || yandaCap > altCap;
    const cap = yanda ? yandaCap : altCap;
    const y0 = ust + (alt - ust - cap - (yanda ? 0 : yaziH + 10)) / 2;
    c.kesirler.forEach((k, i) => {
      const x0 = i * (dilim + isaretEni);
      // A whole that is only cut has no fraction beside it.
      const mx = x0 + (yanda && k.pay > 0 ? (dilim + adEni) / 2 : dilim / 2);
      const my = y0 + cap / 2;
      const aci = 360 / k.payda;
      const tekDilim = c.bicim === "dilim" && k.pay > 0;
      if (pizza && !tekDilim) {
        sekiller.push({ t: "elips", x: mx - cap / 2, y: y0, w: cap, h: cap, dolgu: "#B98A5A" });
      }
      if (tekDilim) {
        // The whole the piece was cut from: faint, and the same size for every piece.
        sekiller.push({
          t: "yol",
          kapali: true,
          noktalar: yay(mx, my, cap / 2 - 2, 0, 360, 60),
          ...(d.sonuc || d.sirali ? { dolgu: RENK.beyaz } : {}),
          cizgi: d.sonuc || d.sirali ? RENK.ikincil : RENK.cizgi,
          kalinlik: d.sonuc || d.sirali ? 2.5 : 1.5,
        });
      }
      for (let p = 0; p < (tekDilim ? k.pay : k.payda); p++) {
        const bas = -90 + p * aci;
        sekiller.push({
          t: "yol",
          kapali: true,
          noktalar: [
            [mx, my],
            ...yay(
              mx,
              my,
              pizza && !tekDilim ? cap / 2 - Math.max(6, cap * 0.045) : cap / 2 - 2,
              bas,
              bas + aci,
              Math.ceil(aci / 6),
            ),
          ],
          dolgu: boyali && p < k.pay ? RENK.bal : pizza ? "#FBE6BF" : "#FBEBCB",
          cizgi: RENK.kabuk,
          kalinlik: 2.5,
        });
      }
      if (pizza) sekiller.push(...malzeme(k, tekDilim ? k.pay : k.payda, mx, my, cap / 2));
      sekiller.push(
        ...(k.pay === 0
          ? []
          : yanda
            ? kesri(
                k,
                mx - cap / 2 - adEni,
                my - Math.min(62, cap / 2),
                adEni - 10,
                Math.min(124, cap),
              )
            : kesri(k, mx - 50, y0 + cap + 10, 100, yaziH)),
      );
      const onceki = c.kesirler[i - 1];
      if (onceki && sonuc) {
        const b = Math.min(isaretEni - 4, 64);
        const ix = x0 - isaretEni / 2 - b / 2;
        const iy = my - b / 2;
        sekiller.push(
          { t: "elips", x: ix, y: iy, w: b, h: b, dolgu: d.sonuc ? RENK.hamur : RENK.krem },
          yazi(d.sonuc ? kesirIsareti(onceki, k) : "?", ix, iy, b, b, {
            buyuk: b * 0.68,
            kucuk: 14,
            kalin: true,
            renk: d.sonuc ? RENK.kabuk : RENK.ikincil,
          }),
        );
      }
    });
    return sekiller;
  }

  const sonucH = d.sonuc && sonuc ? (en < 450 ? 44 : 56) : 0;
  const dilim = (alt - ust - sonucH) / n;
  const h = Math.min(84, dilim * 0.72);
  const x0 = c.kesirler.every((k) => k.pay === 0) ? 2 : en < 450 ? 74 : 104;
  c.kesirler.forEach((k, i) => {
    const y = ust + i * dilim + (dilim - h) / 2;
    const w = (en - x0 - 2) / k.payda;
    sekiller.push(...kesri(k, 4, y - 4, x0 - 26, h + 8));
    for (let p = 0; p < k.payda; p++) {
      sekiller.push({
        t: "kutu",
        x: x0 + p * w,
        y,
        w,
        h,
        dolgu: boyali && p < k.pay ? RENK.bal : "#FBEBCB",
        cizgi: RENK.kabuk,
        kalinlik: 2,
      });
    }
  });
  if (sonucH > 0 && sonuc) {
    const w = Math.min(en, 420);
    sekiller.push(
      {
        t: "kutu",
        x: (en - w) / 2,
        y: alt - sonucH + 4,
        w,
        h: sonucH - 6,
        r: 14,
        dolgu: RENK.hamur,
      },
      yazi(sonuc, (en - w) / 2 + 10, alt - sonucH + 4, w - 20, sonucH - 6, {
        buyuk: 34,
        kucuk: 15,
        kalin: true,
      }),
    );
  }
  return sekiller;
}

type Adim = Extract<Cizim, { tur: "akis" }>["adimlar"][number];

/** The step's symbol in a round field, or its number when it has none. */
function adimIsareti(a: Adim, sira: number, x: number, y: number, s: number): Sekil[] {
  return [
    { t: "elips", x, y, w: s, h: s, dolgu: RENK.hamur },
    ...(a.simge === "yok"
      ? [
          yazi(String(sira + 1), x, y, s, s, {
            buyuk: s * 0.52,
            kucuk: 13,
            kalin: true,
            renk: RENK.karamel,
          }),
        ]
      : simgeCiz(simgeSec(a.ad, a.simge), x + s * 0.2, y + s * 0.2, s * 0.6, RENK.karamel)),
  ];
}

/** A cycle drawn as one: the steps stand on an oval and the last arrow closes it. */
function halka(
  c: Extract<Cizim, { tur: "akis" }>,
  en: number,
  ust: number,
  alt: number,
  d: CizimDurumu,
) {
  const n = c.adimlar.length;
  const sekiller: Sekil[] = [];
  const w = Math.min(280, en * 0.31);
  const h = Math.min(92, (alt - ust) * 0.29);
  const mx = en / 2;
  const my = (ust + alt) / 2;
  const rx = Math.min(en / 2 - w / 2 - 4, 320);
  const ry = (alt - ust - h) / 2 - 2;
  const nokta = (aci: number): [number, number] => {
    const r = (aci * Math.PI) / 180;
    return [mx + rx * Math.cos(r), my + ry * Math.sin(r)];
  };
  const acilar = c.adimlar.map((_, i) => -90 + (360 * i) / n);
  const kutular = acilar.map((a) => {
    const [x, y] = nokta(a);
    // An odd ring has no step at the bottom; its box may not leave the canvas.
    return { x: x - w / 2, y: Math.min(alt - h, Math.max(ust, y - h / 2)) };
  });
  const icinde = ([x, y]: [number, number], pay: number) =>
    kutular.some((k) => x > k.x - pay && x < k.x + w + pay && y > k.y - pay && y < k.y + h + pay);
  c.adimlar.forEach((a, i) => {
    if (i >= d.gorunen) return;
    const k = kutular[i] ?? { x: 0, y: 0 };
    const s = h * 0.6;
    sekiller.push(
      {
        t: "kutu",
        x: k.x,
        y: k.y,
        w,
        h,
        r: 16,
        dolgu: RENK.beyaz,
        cizgi: RENK.cizgi,
        kalinlik: 2,
      },
      ...adimIsareti(a, i, k.x + 14, k.y + (h - s) / 2, s),
      yazi(a.ad, k.x + s + 24, k.y + 4, w - s - 36, a.aciklama ? h * 0.5 : h - 8, {
        buyuk: 28,
        kucuk: 12,
        kalin: true,
        hiza: "sol",
        dikey: a.aciklama ? "alt" : "orta",
        grup: "adim",
      }),
      ...(a.aciklama
        ? [
            yazi(a.aciklama, k.x + s + 24, k.y + h * 0.54, w - s - 36, h * 0.4, {
              buyuk: 20,
              kucuk: 10,
              hiza: "sol",
              dikey: "ust",
              renk: RENK.ikincil,
              grup: "adim-alt",
            }),
          ]
        : []),
    );
    // The arrow to the next step belongs to it: it opens together with that step.
    if (i + 1 < n ? i + 1 >= d.gorunen : d.gorunen < n) return;
    const bas = acilar[i] ?? 0;
    const yol = Array.from({ length: 61 }, (_, t) => nokta(bas + ((360 / n) * t) / 60)).filter(
      (p) => !icinde(p, 9),
    );
    const son = yol[yol.length - 1];
    const oncesi = yol[yol.length - 5] ?? yol[0];
    if (!son || !oncesi || yol.length < 3) return;
    sekiller.push(
      {
        t: "yol",
        kapali: false,
        noktalar: yol.slice(0, -2),
        cizgi: RENK.cini,
        kalinlik: 4.5,
      },
      {
        t: "cizgi",
        x1: oncesi[0],
        y1: oncesi[1],
        x2: son[0],
        y2: son[1],
        renk: RENK.cini,
        kalinlik: 4.5,
        ok: true,
      },
    );
  });
  return sekiller;
}

function akis(
  c: Extract<Cizim, { tur: "akis" }>,
  en: number,
  boy: number,
  d: CizimDurumu,
): Sekil[] {
  const { ust, alt, sekiller } = cerceve(c, en, boy);
  const n = c.adimlar.length;
  const su = en >= 300 && alt - ust >= 190 ? suAsamalari(c) : null;
  if (su) return [...sekiller, ...suSahnesi(c, su, { x: 0, y: ust, w: en, h: alt - ust }, d)];
  if (d.uygulama && d.siralat && !d.sonuc) {
    const sutunlar = en < 450 ? 1 : n === 4 && en < 900 ? 2 : Math.min(n, 3);
    const adlar = alfabetik(c.adimlar.map((a) => a.ad));
    return [...sekiller, ...kartDizisi(adlar, 0, ust + 2, en, alt - ust - 4, sutunlar)];
  }
  if (c.dongu && n >= 3 && en >= 700 && alt - ust >= 270) {
    return [...sekiller, ...halka(c, en, ust, alt, d)];
  }
  const yatay = (en >= 480 && n <= 3) || en >= 700;

  if (yatay) {
    const ok = en >= 700 ? 44 : 40;
    const w = (en - ok * (n - 1)) / n;
    const donus = c.dongu ? 34 : 0;
    const h = Math.min(250, alt - ust - 12 - donus);
    const y = ust + (alt - ust - donus - h) / 2;
    const s = Math.min(c.adimlar.some((a) => a.simge !== "yok") ? 76 : 52, h * 0.34);
    c.adimlar.forEach((a, i) => {
      if (i >= d.gorunen) return;
      const x = i * (w + ok);
      const tY = y + s + 22;
      const tH = h - s - 30;
      sekiller.push(
        { t: "kutu", x, y, w, h, r: 18, dolgu: RENK.beyaz, cizgi: RENK.cizgi, kalinlik: 2 },
        ...adimIsareti(a, i, x + (w - s) / 2, y + 16, s),
        yazi(a.ad, x + 10, tY, w - 20, a.aciklama ? tH * 0.56 : tH, {
          buyuk: 31,
          kucuk: 13,
          kalin: true,
          grup: "adim",
        }),
        ...(a.aciklama
          ? [
              yazi(a.aciklama, x + 10, tY + tH * 0.58, w - 20, tH * 0.42, {
                buyuk: 24,
                kucuk: 12,
                renk: RENK.ikincil,
                dikey: "ust",
                grup: "adim-alt",
              }),
            ]
          : []),
      );
      if (i < n - 1 && i + 1 < d.gorunen) {
        sekiller.push({
          t: "cizgi",
          x1: x + w + 5,
          y1: y + h / 2,
          x2: x + w + ok - 5,
          y2: y + h / 2,
          renk: RENK.cini,
          kalinlik: 4.5,
          ok: true,
        });
      }
    });
    if (c.dongu && d.gorunen >= n) {
      const alty = y + h + 24;
      const bas = w / 2;
      const son = en - w / 2;
      sekiller.push(
        {
          t: "yol",
          kapali: false,
          cizgi: RENK.cini,
          kalinlik: 3.5,
          noktalar: [
            [son, y + h + 4],
            [son, alty],
            [bas, alty],
            [bas, y + h + 18],
          ],
        },
        {
          t: "cizgi",
          x1: bas,
          y1: y + h + 20,
          x2: bas,
          y2: y + h + 3,
          renk: RENK.cini,
          kalinlik: 3.5,
          ok: true,
        },
      );
    }
    return sekiller;
  }

  const donus = c.dongu ? 34 : 0;
  const ok = (alt - ust) / n < 50 ? 14 : 22;
  const h = Math.min(84, (alt - ust - ok * (n - 1)) / n);
  const y0 = ust + (alt - ust - n * h - (n - 1) * ok) / 2;
  const w = en - donus;
  const s = Math.min(50, h - 10);
  // In a low place the names alone, large enough to read.
  const aciklamali = h >= 46;
  c.adimlar.forEach((ham, i) => {
    if (i >= d.gorunen) return;
    const a = aciklamali ? ham : { ...ham, aciklama: null };
    const y = y0 + i * (h + ok);
    const tx = s + 26;
    sekiller.push(
      { t: "kutu", x: 0, y, w, h, r: 14, dolgu: RENK.beyaz, cizgi: RENK.cizgi, kalinlik: 1.5 },
      ...adimIsareti(a, i, 12, y + (h - s) / 2, s),
      yazi(a.ad, tx, y + 3, w - tx - 10, a.aciklama ? h * 0.52 : h - 6, {
        buyuk: en < 450 ? 23 : 31,
        kucuk: 12,
        kalin: true,
        hiza: "sol",
        dikey: a.aciklama ? "alt" : "orta",
      }),
      ...(a.aciklama
        ? [
            yazi(a.aciklama, tx, y + 3 + h * 0.54, w - tx - 10, h * 0.4, {
              buyuk: 17,
              kucuk: 11,
              hiza: "sol",
              dikey: "ust",
              renk: RENK.ikincil,
            }),
          ]
        : []),
    );
    if (i < n - 1 && i + 1 < d.gorunen) {
      sekiller.push({
        t: "cizgi",
        x1: 12 + s / 2,
        y1: y + h + 2,
        x2: 12 + s / 2,
        y2: y + h + ok - 2,
        renk: RENK.cini,
        kalinlik: 3.5,
        ok: true,
      });
    }
  });
  if (c.dongu && d.gorunen >= n) {
    const sonY = y0 + (n - 1) * (h + ok) + h / 2;
    sekiller.push(
      {
        t: "yol",
        kapali: false,
        cizgi: RENK.cini,
        kalinlik: 3.5,
        noktalar: [
          [w + 2, sonY],
          [en - 8, sonY],
          [en - 8, y0 + h / 2],
          [w + 18, y0 + h / 2],
        ],
      },
      {
        t: "cizgi",
        x1: w + 20,
        y1: y0 + h / 2,
        x2: w + 3,
        y2: y0 + h / 2,
        renk: RENK.cini,
        kalinlik: 3.5,
        ok: true,
      },
    );
  }
  return sekiller;
}

/** Empty places with the middle marked: how the median is found, without any data. */
function ortancaKurali(x: number, y: number, w: number, h: number): Sekil[] {
  const satir = (adet: number, sy: number, ad: string): Sekil[] => {
    const b = Math.min(32, h * 0.3);
    const ara = 5;
    const ortadakiler = adet % 2 === 1 ? [(adet - 1) / 2] : [adet / 2 - 1, adet / 2];
    return [
      ...Array.from({ length: adet }, (_, i): Sekil => {
        const orta = ortadakiler.includes(i);
        return {
          t: "kutu",
          x: x + i * (b + ara),
          y: sy,
          w: b,
          h: b,
          r: 7,
          dolgu: orta ? RENK.bal : RENK.krem,
          cizgi: orta ? RENK.kabuk : RENK.cizgi,
          kalinlik: orta ? 2.5 : 1.5,
        };
      }),
      yazi(ad, x + 5 * (b + ara) + 10, sy + b / 2 - h * 0.24, w - 5 * (b + ara) - 10, h * 0.48, {
        buyuk: 23,
        kucuk: 10,
        hiza: "sol",
        grup: "kural",
      }),
    ];
  };
  return [
    ...satir(5, y + h * 0.1, "Veri sayısı tekse ortadaki değer"),
    ...satir(4, y + h * 0.58, "Çiftse ortadaki ikisinin ortalaması"),
  ];
}

/** Uneven columns and the same total shared out evenly: what the mean does. */
function ortalamaKurali(x: number, y: number, w: number, h: number): Sekil[] {
  const boylar = [0.45, 0.95, 0.7];
  const esit = 0.7;
  const grupEni = Math.min(130, w * 0.3);
  const b = grupEni / 3 - 7;
  const taban = y + h - 6;
  const tam = h - 14;
  const sutunlar = (x0: number, l: number[], renk: string): Sekil[] => [
    ...l.map((o, i): Sekil => {
      const bh = tam * o;
      return { t: "kutu", x: x0 + i * (b + 7), y: taban - bh, w: b, h: bh, r: 4, dolgu: renk };
    }),
    {
      t: "cizgi",
      x1: x0 - 4,
      y1: taban,
      x2: x0 + grupEni,
      y2: taban,
      renk: RENK.kabuk,
      kalinlik: 2,
    },
  ];
  const ikinci = x + w - grupEni - 4;
  return [
    ...sutunlar(x + 4, boylar, RENK.bal),
    {
      t: "cizgi",
      x1: x + grupEni + 18,
      y1: y + h * 0.62,
      x2: ikinci - 16,
      y2: y + h * 0.62,
      renk: RENK.cini,
      kalinlik: 4.5,
      ok: true,
    },
    yazi("Topla, eşit paylaştır", x + grupEni + 10, y, ikinci - x - grupEni - 20, h * 0.52, {
      buyuk: 23,
      kucuk: 10,
    }),
    ...sutunlar(ikinci, [esit, esit, esit], RENK.cini),
  ];
}

const kurali = (ad: string) => {
  const k = ad.toLocaleLowerCase("tr");
  return /ortanca/u.test(k) ? ortancaKurali : /ortalama/u.test(k) ? ortalamaKurali : null;
};

/** Two concepts with equal weight: each gets half of the slide and says one thing. */
function ikiAlan(c: Extract<Cizim, { tur: "karsilastirma" }>, en: number, boy: number): Sekil[] {
  const { ust, alt, sekiller } = cerceve(c, en, boy);
  const satir = c.satirlar[0];
  if (!satir) return sekiller;
  const dikey = en < 600;
  const ara = 20;
  const w = dikey ? en : (en - ara) / 2;
  const tam = dikey ? (alt - ust - ara) / 2 : alt - ust;
  const kurallar = [kurali(c.sol), kurali(c.sag)];
  const kuralVar = kurallar.every((k) => k !== null) && tam > 180;
  const pay = dikey ? 16 : 26;
  const enBuyuk = kuralVar ? 34 : dikey ? 24 : 44;
  // Without a rule to draw, the panels end where the longer text ends: no empty half.
  const metinBoyu = Math.max(
    ...[satir.sol, satir.sag].map((m) => {
      const r = sigdir(m, { en: w - 2 * pay, boy: tam - 62 - 2 * pay }, enBuyuk, 12);
      return r.satirlar.length * r.punto * 1.25;
    }),
  );
  const h =
    kuralVar || dikey ? tam : Math.min(tam, Math.max(210, 62 + 2 * pay + metinBoyu * 1.15 + 12));
  [
    { ad: c.sol, metin: satir.sol },
    { ad: c.sag, metin: satir.sag },
  ].forEach((p, i) => {
    const x = dikey ? 0 : i * (w + ara);
    const y = ust + (dikey ? i * (h + ara) : (tam - h) * 0.12);
    const basH = Math.min(62, h * 0.26);
    const kuralH = kuralVar ? Math.min(120, h * 0.38) : 0;
    const metinY = y + pay + basH;
    const metinH = h - basH - kuralH - 2 * pay - (kuralVar ? 6 : 0);
    sekiller.push(
      {
        t: "kutu",
        x,
        y,
        w,
        h,
        r: 18,
        dolgu: i ? RENK.hamur : RENK.beyaz,
        cizgi: i ? RENK.hamur : RENK.cizgi,
        kalinlik: 2,
      },
      yazi(p.ad, x + pay, y + pay * 0.7, w - 2 * pay, basH, {
        buyuk: 40,
        kucuk: 15,
        kalin: true,
        hiza: "sol",
        renk: i ? RENK.karamel : RENK.ciniKoyu,
        grup: "alan-ad",
      }),
      yazi(p.metin, x + pay, metinY, w - 2 * pay, metinH, {
        buyuk: enBuyuk,
        kucuk: 12,
        hiza: "sol",
        dikey: "ust",
        grup: "alan",
      }),
      ...(kuralVar
        ? (kurallar[i]?.(x + pay, y + h - pay - kuralH, w - 2 * pay, kuralH) ?? [])
        : []),
    );
  });
  return sekiller;
}

function karsilastirma(
  c: Extract<Cizim, { tur: "karsilastirma" }>,
  en: number,
  boy: number,
  d: CizimDurumu,
): Sekil[] {
  if (c.satirlar.length === 1) return ikiAlan(c, en, boy);
  const { ust, alt, sekiller } = cerceve(c, en, boy);
  const ara = 12;
  const w = (en - ara) / 2;
  const basH = 54;
  const n = c.satirlar.length;
  const satirH = Math.min(130, (alt - ust - basH - 6) / n);
  const ozH = Math.min(30, satirH * 0.34);
  const hucreler = [c.sol, c.sag].map((ad) =>
    /bitki hücre/iu.test(ad) ? "bitki" : /hayvan hücre/iu.test(ad) ? "hayvan" : null,
  );
  // The two cells beside their names: the table is about something one has seen.
  const resimli = w >= 220 && hucreler.every((x) => x !== null);
  [c.sol, c.sag].forEach((ad, i) => {
    const x = i * (w + ara);
    const hucre = resimli ? hucreler[i] : null;
    sekiller.push(
      { t: "kutu", x, y: ust, w, h: basH, r: 14, dolgu: i ? RENK.hamur : RENK.kabuk },
      yazi(ad, x + (hucre ? 66 : 8), ust, w - (hucre ? 74 : 16), basH, {
        buyuk: 32,
        kucuk: 13,
        kalin: true,
        renk: i ? RENK.kabuk : RENK.krem,
        grup: "alan-ad",
      }),
      ...(hucre ? hucreCiz(hucre, x + 10, ust + 6, 54, basH - 12).sekiller : []),
    );
  });
  c.satirlar.forEach((s, i) => {
    if (i >= d.gorunen) return;
    const y = ust + basH + 6 + i * satirH;
    // The compared property sits above its pair, so both columns keep the full width.
    sekiller.push(yazi(s.ozellik, 0, y, en, ozH, { buyuk: 21, kucuk: 11, renk: RENK.ikincil }));
    [s.sol, s.sag].forEach((m, k) => {
      const x = k * (w + ara);
      const h = satirH - ozH - 6;
      sekiller.push(
        yazi(m, x + 8, y + ozH, w - 16, h, { buyuk: 29, kucuk: 10, kalin: true, grup: "hucre" }),
      );
    });
    // A hairline between the rows does what a box round every cell did.
    if (i < n - 1 && i + 1 < d.gorunen) {
      sekiller.push({
        t: "cizgi",
        x1: 0,
        y1: y + satirH - 2,
        x2: en,
        y2: y + satirH - 2,
        renk: RENK.cizgi,
        kalinlik: 2,
      });
    }
  });
  return sekiller;
}

function zaman(
  c: Extract<Cizim, { tur: "zaman" }>,
  en: number,
  boy: number,
  d: CizimDurumu,
): Sekil[] {
  const { ust, alt, sekiller } = cerceve(c, en, boy);
  const n = c.olaylar.length;
  if (d.uygulama && d.siralat && !d.sonuc) {
    // The dates would give the order away.
    const sutunlar = en < 450 ? 1 : Math.min(n, n === 4 ? 2 : 3);
    const adlar = alfabetik(c.olaylar.map((o) => o.olay));
    return [...sekiller, ...kartDizisi(adlar, 0, ust + 2, en, alt - ust - 4, sutunlar)];
  }

  // Known years stand on the line in the ratio of the time between them. When two of them would
  // touch, the line shows only the order, and says so.
  const yillar = c.olaylar.map((o) => Number(/^\s*(\d{3,4})\s*$/u.exec(o.zaman)?.[1] ?? NaN));
  const araliklar = yillar.slice(1).map((y, i) => y - (yillar[i] ?? NaN));
  const olculur = araliklar.length > 1 && araliklar.every((f) => f > 0);
  const esit = araliklar.every((f) => f === araliklar[0]);
  const SIRA_NOTU = "Aralıklar ölçekli değildir; çizelge yalnızca oluş sırasını gösterir.";
  const siraNotu = (y: number) =>
    yazi(SIRA_NOTU, 0, y, en, 24, { buyuk: 18, kucuk: 12, renk: RENK.ikincil });

  if (en >= 700) {
    const ara = 16;
    const w = (en - ara * (n - 1)) / n;
    const top = (yillar[n - 1] ?? 0) - (yillar[0] ?? 0);
    const uzunluk = en - w;
    const oranli = olculur && !esit && (Math.min(...araliklar) / top) * uzunluk >= 104;
    const notlu = olculur && !esit && !oranli;
    const kartH = Math.min(190, alt - ust - 116 - (notlu ? 28 : 0));
    const y0 = ust + (alt - ust - kartH - 112 - (notlu ? 28 : 0)) / 2;
    const cizgiY = y0 + 74;
    if (notlu) sekiller.push(siraNotu(cizgiY + 38 + kartH + 6));
    sekiller.push({
      t: "cizgi",
      x1: 0,
      y1: cizgiY,
      x2: en,
      y2: cizgiY,
      renk: RENK.cizgi,
      kalinlik: 5,
      ok: true,
    });
    c.olaylar.forEach((o, i) => {
      if (i >= d.gorunen) return;
      const x = i * (w + ara);
      const mx = oranli
        ? w / 2 + (((yillar[i] ?? 0) - (yillar[0] ?? 0)) / top) * uzunluk
        : x + w / 2;
      const tw = oranli ? 100 : w;
      sekiller.push(
        yazi(o.zaman, mx - tw / 2, y0, tw, 54, {
          buyuk: 44,
          kucuk: 14,
          kalin: true,
          renk: RENK.ciniKoyu,
          dikey: "alt",
          grup: "tarih",
        }),
        {
          t: "cizgi",
          x1: mx,
          y1: cizgiY,
          x2: x + w / 2,
          y2: cizgiY + 38,
          renk: RENK.karamel,
          kalinlik: 2.5,
        },
        {
          t: "elips",
          x: mx - 12,
          y: cizgiY - 12,
          w: 24,
          h: 24,
          dolgu: RENK.bal,
          cizgi: RENK.karamel,
          kalinlik: 2.5,
        },
        {
          t: "kutu",
          x,
          y: cizgiY + 38,
          w,
          h: kartH,
          r: 16,
          dolgu: RENK.beyaz,
          cizgi: RENK.cizgi,
          kalinlik: 2,
        },
        yazi(o.olay, x + 12, cizgiY + 44, w - 24, kartH - 12, {
          buyuk: 30,
          kucuk: 12,
          grup: "olay",
        }),
      );
    });
    return sekiller;
  }

  const notH = olculur && !esit ? 24 : 0;
  const h = Math.min(86, (alt - ust - notH) / n);
  const y0 = ust + (alt - ust - notH - n * h) / 2;
  const x = en < 450 ? 96 : 130;
  if (notH) sekiller.push(siraNotu(y0 + n * h));
  sekiller.push({
    t: "cizgi",
    x1: x,
    y1: y0 + h / 2,
    x2: x,
    y2: y0 + (n - 0.5) * h,
    renk: RENK.cizgi,
    kalinlik: 4,
  });
  c.olaylar.forEach((o, i) => {
    if (i >= d.gorunen) return;
    const y = y0 + i * h;
    sekiller.push(
      yazi(o.zaman, 0, y, x - 20, h, {
        buyuk: 25,
        kucuk: 12,
        kalin: true,
        hiza: "sag",
        renk: RENK.ciniKoyu,
      }),
      {
        t: "elips",
        x: x - 9,
        y: y + h / 2 - 9,
        w: 18,
        h: 18,
        dolgu: RENK.bal,
        cizgi: RENK.karamel,
        kalinlik: 2,
      },
      yazi(o.olay, x + 22, y + 2, en - x - 24, h - 4, {
        buyuk: 23,
        kucuk: 12,
        hiza: "sol",
        grup: "olay",
      }),
    );
  });
  return sekiller;
}

/** Two canvases: beside a slide's text and for a narrow phone screen. */
export const TUVAL = { genis: { en: 500, boy: 360 }, dar: { en: 340, boy: 420 } } as const;

/** The phone's canvas follows the content: the page scrolls, the labels stay readable. */
export function darTuval(c: Cizim): { en: number; boy: number } {
  const { en, boy } = TUVAL.dar;
  if (sahneMi(c))
    return { en, boy: sahneTanimi(c).dar(c) + (c.baslik ? 40 : 0) + (c.not ? 68 : 0) };
  switch (c.tur) {
    case "sayi_dagilimi": {
      const satir = c.degerler.length > 5 ? 2 : 1;
      const panel = Number(c.ortalama) + Number(c.ortanca);
      return { en, boy: 170 + satir * 66 + panel * 96 };
    }
    case "kesir":
      return { en, boy: c.kesirler.length <= 2 ? 300 : boy };
    case "sayi_dogrusu":
      return { en, boy: 320 };
    case "karsilastirma":
      return { en, boy: boy + 40 + Math.max(0, c.satirlar.length - 2) * 60 };
    default:
      return { en, boy };
  }
}

/** The drawing as shapes, as far as it is open (see `CizimDurumu`). `true`: practice, closed. */
export function cizimiYerlestir(
  c: Cizim,
  tuval: { en: number; boy: number } = TUVAL.genis,
  durum: CizimDurumu | boolean = COZULMUS,
): Cizimler {
  const { en, boy } = tuval;
  const d = typeof durum === "boolean" ? (durum ? SORULAN : COZULMUS) : durum;
  const sekiller = (() => {
    if (sahneMi(c)) return sahneCiz(c, en, boy, d);
    switch (c.tur) {
      case "sayi_dagilimi":
        return sayiDagilimi(c, en, boy, d);
      case "sayi_dogrusu":
        return sayiDogrusu(c, en, boy, d);
      case "sutun":
        return sutun(c, en, boy, d);
      case "kesir":
        return kesir(c, en, boy, d);
      case "akis":
        return akis(c, en, boy, d);
      case "karsilastirma":
        return karsilastirma(c, en, boy, d);
      case "zaman":
        return zaman(c, en, boy, d);
    }
  })();
  return { en, boy, sekiller: esitle(sekiller) };
}
