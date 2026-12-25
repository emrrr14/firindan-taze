import { z } from "zod";

import { SerbestDersSema, dersAnahtari, dersSatiri, type Ders } from "./ders";
import { bosOnay, type OnayDurumu } from "./plan-blocks";
import {
  BlokIdSema,
  EkSema,
  GevsekPlanSema,
  PlanGirdiSema,
  type Ek,
  type Plan,
  type PlanGirdi,
} from "./plan-schema";
import { sureleriTamamla } from "./sure";

// The teacher's saved plans ("Planlarım"), kept in this browser (localStorage). A plan holds
// no student writing: only the teacher's own text and the impersonal activities added to it.

/** One plan, as it was saved before "Planlarım" existed. Read once, never deleted. */
export const ESKI_PLAN_ANAHTARI = "firindan-taze:plan";
export const PLANLAR_ANAHTARI = "firindan-taze:planlar";
/** A copy of a plan list that could not be read, so that it is not lost on the next save. */
export const PLANLAR_YEDEK_ANAHTARI = "firindan-taze:planlar-yedek";
export const PLAN_SINIRI = 30;
export const AD_SINIRI = 80;

/** `ekler`: reinforcement activities the teacher added from student signals. */
export type PlanIcerigi = { plan: Plan; onay: OnayDurumu; girdi: PlanGirdi; ekler: Ek[] };
export type PlanKaydi = PlanIcerigi & {
  id: string;
  ad: string;
  olusturma: number;
  degisim: number;
};
export type PlanDeposu = { aktifId: string | null; planlar: PlanKaydi[] };

export const BOS_DEPO: PlanDeposu = { aktifId: null, planlar: [] };

const IcerikSema = z.object({
  plan: GevsekPlanSema,
  // Partial on purpose: a record with a missing key is still a plan (see `bosOnay`).
  onay: z.partialRecord(BlokIdSema, z.boolean()),
  girdi: PlanGirdiSema,
  // A plan saved before signals existed has none.
  ekler: z.array(EkSema).max(20).optional(),
});
const KimlikSema = z.object({
  id: z.string().min(1).max(80),
  ad: z.string().max(200),
  olusturma: z.number(),
  degisim: z.number(),
});
const DepoSema = z.object({
  surum: z.literal(2),
  aktifId: z.string().nullable(),
  planlar: z.array(z.unknown()).max(200),
});

/** A plan's content. Slides saved before minutes were stored get them here, once. */
export function planKaydiCoz(ham: unknown): PlanIcerigi | null {
  const r = IcerikSema.safeParse(ham);
  if (!r.success) return null;
  return {
    plan: sureleriTamamla(r.data.plan, r.data.girdi.sure),
    onay: { ...bosOnay(), ...r.data.onay },
    girdi: r.data.girdi,
    ekler: r.data.ekler ?? [],
  };
}

const adTemizle = (ad: string) => ad.replace(/\s+/g, " ").trim().slice(0, AD_SINIRI);

/** "7. sınıf, Fen Bilimleri · Kuvvet ve Enerjiyi Keşfedelim": what a new plan is called. */
export function varsayilanAd(girdi: PlanGirdi): string {
  return adTemizle(dersSatiri(girdi));
}

function kayitCoz(ham: unknown): PlanKaydi | null {
  const icerik = planKaydiCoz(ham);
  const kimlik = KimlikSema.safeParse(ham);
  if (!icerik || !kimlik.success) return null;
  return {
    ...icerik,
    id: kimlik.data.id,
    ad: adTemizle(kimlik.data.ad) || varsayilanAd(icerik.girdi),
    olusturma: kimlik.data.olusturma,
    degisim: kimlik.data.degisim,
  };
}

/**
 * The plan list. A plan that cannot be read is skipped and counted, the others stay; null
 * when the list itself is not in a known shape.
 */
export function depoCoz(ham: unknown): { depo: PlanDeposu; okunamayan: number } | null {
  const r = DepoSema.safeParse(ham);
  if (!r.success) return null;
  const planlar: PlanKaydi[] = [];
  const gorulen = new Set<string>();
  let okunamayan = 0;
  for (const h of r.data.planlar) {
    const k = kayitCoz(h);
    if (!k || gorulen.has(k.id)) {
      okunamayan++;
      continue;
    }
    gorulen.add(k.id);
    planlar.push(k);
  }
  const aktifId = r.data.aktifId !== null && gorulen.has(r.data.aktifId) ? r.data.aktifId : null;
  return { depo: { aktifId, planlar }, okunamayan };
}

/** The single plan saved before "Planlarım" becomes the first plan of the list. */
export function eskidenTasi(ham: unknown, id: string, simdi: number): PlanDeposu | null {
  const icerik = planKaydiCoz(ham);
  if (!icerik) return null;
  return {
    aktifId: id,
    planlar: [{ ...icerik, id, ad: varsayilanAd(icerik.girdi), olusturma: simdi, degisim: simdi }],
  };
}

export function depoMetni(depo: PlanDeposu): string {
  return JSON.stringify({ surum: 2, aktifId: depo.aktifId, planlar: depo.planlar });
}

export function yeniKimlik(): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
  } catch {
    // Falls through to the time-based id.
  }
  return `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** `bozuk`: the saved list could not be read (a copy was kept); `kapali`: storage is blocked. */
export type DepoDurumu = "tamam" | "tasindi" | "bozuk" | "kapali";
export type OkunanDepo = { depo: PlanDeposu; okunamayan: number; durum: DepoDurumu };

type Kasa = Pick<Storage, "getItem" | "setItem">;

export function depoOku(
  kasa: Kasa = window.localStorage,
  id: () => string = yeniKimlik,
  simdi: () => number = Date.now,
): OkunanDepo {
  try {
    const ham = kasa.getItem(PLANLAR_ANAHTARI);
    if (ham !== null) {
      let cozulen: ReturnType<typeof depoCoz> = null;
      try {
        cozulen = depoCoz(JSON.parse(ham));
      } catch {
        cozulen = null;
      }
      if (cozulen) return { ...cozulen, durum: "tamam" };
      // Unreadable list: keep what was there before anything new is written over it.
      try {
        if (kasa.getItem(PLANLAR_YEDEK_ANAHTARI) === null) {
          kasa.setItem(PLANLAR_YEDEK_ANAHTARI, ham);
        }
      } catch {
        // No room for the copy: the list itself is still untouched until the next save.
      }
      return { depo: BOS_DEPO, okunamayan: 0, durum: "bozuk" };
    }
    const eski = kasa.getItem(ESKI_PLAN_ANAHTARI);
    if (eski !== null) {
      let tasinan: PlanDeposu | null = null;
      try {
        tasinan = eskidenTasi(JSON.parse(eski), id(), simdi());
      } catch {
        tasinan = null;
      }
      if (tasinan) {
        try {
          kasa.setItem(PLANLAR_ANAHTARI, depoMetni(tasinan));
        } catch {
          // Could not be written now; the old plan is still read on the next visit.
        }
        return { depo: tasinan, okunamayan: 0, durum: "tasindi" };
      }
    }
    return { depo: BOS_DEPO, okunamayan: 0, durum: "tamam" };
  } catch {
    return { depo: BOS_DEPO, okunamayan: 0, durum: "kapali" };
  }
}

/** False when the browser refused the save (storage full or blocked). */
export function depoYaz(depo: PlanDeposu, kasa: Kasa = window.localStorage): boolean {
  try {
    kasa.setItem(PLANLAR_ANAHTARI, depoMetni(depo));
    return true;
  } catch {
    return false;
  }
}

function benzersizAd(depo: PlanDeposu, ad: string, haric?: string): string {
  const adlar = new Set(depo.planlar.filter((p) => p.id !== haric).map((p) => p.ad));
  if (!adlar.has(ad)) return ad;
  for (let n = 2; n < 1000; n++) {
    const ek = ` (${n})`;
    const aday = `${ad.slice(0, AD_SINIRI - ek.length)}${ek}`;
    if (!adlar.has(aday)) return aday;
  }
  return ad;
}

/**
 * Adds a plan and opens it. Returns "dolu" at the limit: an older plan is never dropped to
 * make room, the teacher chooses what to delete.
 */
export function planEkle(
  depo: PlanDeposu,
  icerik: PlanIcerigi,
  id: string,
  simdi: number,
  ad?: string,
): PlanDeposu | "dolu" {
  if (depo.planlar.length >= PLAN_SINIRI) return "dolu";
  const kayit: PlanKaydi = {
    ...icerik,
    id,
    ad: benzersizAd(depo, adTemizle(ad ?? "") || varsayilanAd(icerik.girdi)),
    olusturma: simdi,
    degisim: simdi,
  };
  return { aktifId: id, planlar: [...depo.planlar, kayit] };
}

/** Changes one plan's content. The other plans keep their identity (same objects). */
export function planDegistir(
  depo: PlanDeposu,
  id: string,
  degisim: (icerik: PlanKaydi) => PlanIcerigi,
  simdi: number,
): PlanDeposu {
  let degisti = false;
  const planlar = depo.planlar.map((p) => {
    if (p.id !== id) return p;
    const yeni = degisim(p);
    if (
      yeni.plan === p.plan &&
      yeni.onay === p.onay &&
      yeni.girdi === p.girdi &&
      yeni.ekler === p.ekler
    ) {
      return p;
    }
    degisti = true;
    return {
      ...p,
      plan: yeni.plan,
      onay: yeni.onay,
      girdi: yeni.girdi,
      ekler: yeni.ekler,
      degisim: simdi,
    };
  });
  return degisti ? { ...depo, planlar } : depo;
}

export function planAc(depo: PlanDeposu, id: string | null): PlanDeposu {
  if (id !== null && !depo.planlar.some((p) => p.id === id)) return depo;
  return depo.aktifId === id ? depo : { ...depo, aktifId: id };
}

/** An empty name is not accepted: the plan keeps the name it had. */
export function planAdlandir(depo: PlanDeposu, id: string, ad: string, simdi: number): PlanDeposu {
  const temiz = adTemizle(ad);
  if (!temiz) return depo;
  const hedef = depo.planlar.find((p) => p.id === id);
  if (!hedef || hedef.ad === temiz) return depo;
  const yeniAd = benzersizAd(depo, temiz, id);
  return {
    ...depo,
    planlar: depo.planlar.map((p) => (p.id === id ? { ...p, ad: yeniAd, degisim: simdi } : p)),
  };
}

/** A copy with its own id, opened at once; approvals come along with the text they belong to. */
export function planKopyala(
  depo: PlanDeposu,
  id: string,
  yeniId: string,
  simdi: number,
): PlanDeposu | "dolu" {
  const kaynak = depo.planlar.find((p) => p.id === id);
  if (!kaynak) return depo;
  if (depo.planlar.length >= PLAN_SINIRI) return "dolu";
  const ek = " (kopya)";
  const kopya: PlanKaydi = {
    ...kaynak,
    id: yeniId,
    ad: benzersizAd(depo, `${kaynak.ad.slice(0, AD_SINIRI - ek.length)}${ek}`),
    olusturma: simdi,
    degisim: simdi,
    onay: { ...kaynak.onay },
    ekler: kaynak.ekler.map((e) => ({ ...e })),
  };
  return { aktifId: yeniId, planlar: [...depo.planlar, kopya] };
}

export function planSil(depo: PlanDeposu, id: string): PlanDeposu {
  if (!depo.planlar.some((p) => p.id === id)) return depo;
  return {
    aktifId: depo.aktifId === id ? null : depo.aktifId,
    planlar: depo.planlar.filter((p) => p.id !== id),
  };
}

export const planAnahtari = (p: Pick<PlanKaydi, "girdi">): string => dersAnahtari(p.girdi);

/**
 * The lesson a plan was made for, to put it back in the strip when the plan is opened. Null
 * for a plan saved before the programme picker whose topic cannot be a typed topic either.
 */
export function planinDersi(girdi: PlanGirdi): Ders | null {
  if (girdi.temaId && girdi.dersKodu && girdi.ders) {
    return {
      sinif: girdi.sinif,
      dersKodu: girdi.dersKodu,
      ders: girdi.ders,
      temaId: girdi.temaId,
      konu: girdi.konu,
      ...(girdi.ciktiKodu ? { ciktiKodu: girdi.ciktiKodu } : {}),
    };
  }
  if (girdi.temaId) return null;
  const serbest = SerbestDersSema.safeParse({
    sinif: girdi.sinif,
    serbest: true,
    konu: girdi.konu,
  });
  return serbest.success ? serbest.data : null;
}

/** Plans made for one lesson, the most recently changed first. */
export function dersinPlanlari(depo: PlanDeposu, anahtar: string): PlanKaydi[] {
  return depo.planlar
    .filter((p) => planAnahtari(p) === anahtar)
    .sort((a, b) => b.degisim - a.degisim);
}

/** Every plan, the most recently changed first. */
export function sonPlanlar(depo: PlanDeposu): PlanKaydi[] {
  return [...depo.planlar].sort((a, b) => b.degisim - a.degisim);
}

/**
 * The plan the plan page shows for the lesson in the strip: the open plan when it belongs to
 * that lesson, otherwise the lesson's most recently changed plan, otherwise none (the teacher
 * sees the form for a new plan; older plans stay in "Planlarım"). Without a lesson, the open plan.
 */
export function gorunenPlan(depo: PlanDeposu, anahtar: string | null): PlanKaydi | null {
  const acik = depo.planlar.find((p) => p.id === depo.aktifId) ?? null;
  if (anahtar === null) return acik;
  if (acik && planAnahtari(acik) === anahtar) return acik;
  return dersinPlanlari(depo, anahtar)[0] ?? null;
}
