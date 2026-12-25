import type { Ek, Plan, Slayt } from "./plan-schema";

// Lesson timing. Minutes are numbers stored with each slide and each added activity; every
// screen and export reads the totals from here, so they cannot drift apart.

/** Minutes of a reinforcement activity unless the teacher sets another value. */
export const EK_SURESI = 5;
/** A slide is never planned shorter than this. */
export const EN_AZ_SLAYT_SURESI = 3;
export const EN_COK_SLAYT_SURESI = 120;
export const EN_COK_EK_SURESI = 40;

const tamDakika = (n: unknown): n is number =>
  typeof n === "number" && Number.isInteger(n) && n >= 1;

export function slaytSuresi(s: Pick<Slayt, "sureDk">): number {
  return tamDakika(s.sureDk) ? s.sureDk : 0;
}

export function ekSuresi(e: Pick<Ek, "sureDk">): number {
  return tamDakika(e.sureDk) ? e.sureDk : EK_SURESI;
}

export type SureOzeti = {
  /** What the teacher asked for when the plan was made: 40 or 80. */
  hedef: number;
  /** The five slides. */
  ders: number;
  /** The added reinforcement activities. */
  ek: number;
  toplam: number;
  /** True when the slides alone add up to the target. */
  dersHedefte: boolean;
};

export function sureOzeti(plan: Pick<Plan, "slaytlar">, ekler: Ek[], hedef: number): SureOzeti {
  const ders = plan.slaytlar.reduce((t, s) => t + slaytSuresi(s), 0);
  const ek = ekler.reduce((t, e) => t + ekSuresi(e), 0);
  return { hedef, ders, ek, toplam: ders + ek, dersHedefte: ders === hedef };
}

/** "40 dk", or "45 dk (40 dk ders + 5 dk pekiştirme)" once an activity is added. */
export function sureEtiketi(o: SureOzeti): string {
  return o.ek > 0 ? `${o.toplam} dk (${o.ders} dk ders + ${o.ek} dk pekiştirme)` : `${o.toplam} dk`;
}

/** Splits `toplam` minutes into `adet` whole parts that differ by at most one. */
export function esitBol(toplam: number, adet: number): number[] {
  if (adet <= 0) return [];
  const taban = Math.floor(toplam / adet);
  const artan = toplam - taban * adet;
  return Array.from({ length: adet }, (_, i) => taban + (i < artan ? 1 : 0));
}

/**
 * Rescales the minutes so they add up to `hedef`, keeping their proportions: whole minutes,
 * none below `enAz`. Returns null when that cannot be done (too little time for the slides).
 */
export function dagit(
  sureler: number[],
  hedef: number,
  enAz: number = EN_AZ_SLAYT_SURESI,
): number[] | null {
  const n = sureler.length;
  if (n === 0 || !Number.isInteger(hedef) || hedef < n * enAz) return null;
  const temiz = sureler.map((s) => (Number.isFinite(s) && s > 0 ? s : 0));
  if (temiz.every((s) => s === 0)) return esitBol(hedef, n);

  // Slides that would fall under the minimum are pinned to it; the rest share what is left.
  const sabit = new Array<boolean>(n).fill(false);
  let ideal: number[] = [];
  for (;;) {
    const kalanHedef = hedef - sabit.filter(Boolean).length * enAz;
    const kalanToplam = temiz.reduce((t, s, i) => (sabit[i] ? t : t + s), 0);
    ideal = temiz.map((s, i) =>
      sabit[i] ? enAz : kalanToplam > 0 ? (s * kalanHedef) / kalanToplam : enAz,
    );
    const yeni = ideal.findIndex((d, i) => !sabit[i] && d < enAz);
    if (yeni === -1) break;
    sabit[yeni] = true;
  }

  const sonuc = ideal.map((d) => Math.floor(d + 1e-9));
  let artan = hedef - sonuc.reduce((t, s) => t + s, 0);
  // Largest remainder first; ties go to the longer slide, then to the earlier one.
  const sira = ideal
    .map((d, i) => ({ i, kalan: d - Math.floor(d + 1e-9), sure: temiz[i] ?? 0 }))
    .filter((x) => !sabit[x.i])
    .sort((a, b) => b.kalan - a.kalan || b.sure - a.sure || a.i - b.i);
  for (let k = 0; artan > 0 && sira.length > 0; k = (k + 1) % sira.length, artan--) {
    const hedefSlayt = sira[k];
    if (hedefSlayt) sonuc[hedefSlayt.i] = (sonuc[hedefSlayt.i] ?? 0) + 1;
  }
  return sonuc;
}

const NOT_SURESI = /^\s*(\d{1,3})\s*(?:dk|dakika)\b\.?\s*[:–—-]?\s*/i;

/**
 * A teacher note written before minutes were stored on their own starts with the time
 * ("8 dk. Tabloyu birlikte okuyun."). Used once, when such a plan is read.
 */
export function notunSuresi(not: string): { sure: number | null; not: string } {
  const m = NOT_SURESI.exec(not);
  if (!m) return { sure: null, not };
  const sure = Number(m[1]);
  if (!Number.isInteger(sure) || sure < 1 || sure > EN_COK_SLAYT_SURESI) return { sure: null, not };
  const kalan = not.slice(m[0].length).trim();
  return { sure, not: kalan || not };
}

/**
 * Makes sure every slide of a plan has its minutes. A plan saved before minutes were stored
 * takes them from its teacher notes; what is still missing shares the rest of the lesson.
 * A plan whose slides all have minutes comes back unchanged (same object).
 */
export function sureleriTamamla<P extends Pick<Plan, "slaytlar">>(plan: P, hedef: number): P {
  if (plan.slaytlar.every((s) => tamDakika(s.sureDk))) return plan;
  const okunan = plan.slaytlar.map((s) => {
    if (tamDakika(s.sureDk)) return { slayt: s, sure: s.sureDk as number | null };
    if (s.ogretmenNotu === undefined) return { slayt: s, sure: null };
    const { sure, not } = notunSuresi(s.ogretmenNotu);
    return { slayt: sure === null ? s : { ...s, ogretmenNotu: not }, sure };
  });
  const eksik = okunan.filter((o) => o.sure === null).length;
  const bilinen = okunan.reduce((t, o) => t + (o.sure ?? 0), 0);
  let pay: number[];
  if (eksik === 0) {
    pay = [];
  } else if (hedef - bilinen >= eksik * EN_AZ_SLAYT_SURESI) {
    pay = esitBol(hedef - bilinen, eksik);
  } else {
    // The notes do not leave room for the rest: every slide gets an equal share instead.
    const esit = esitBol(hedef, okunan.length);
    return {
      ...plan,
      slaytlar: plan.slaytlar.map((s, i) => ({ ...s, sureDk: esit[i] ?? EN_AZ_SLAYT_SURESI })),
    };
  }
  let sirada = 0;
  return {
    ...plan,
    slaytlar: okunan.map((o) => ({
      ...o.slayt,
      sureDk: o.sure ?? pay[sirada++] ?? EN_AZ_SLAYT_SURESI,
    })),
  };
}

/** The model's minutes, corrected so the five slides add up to the lesson it was asked for. */
export function sureleriHedefeGetir<P extends Pick<Plan, "slaytlar">>(plan: P, hedef: number): P {
  const sureler = plan.slaytlar.map(slaytSuresi);
  if (sureler.reduce((t, s) => t + s, 0) === hedef && sureler.every((s) => s >= 1)) return plan;
  const yeni = dagit(sureler, hedef) ?? esitBol(hedef, sureler.length);
  return {
    ...plan,
    slaytlar: plan.slaytlar.map((s, i) => ({ ...s, sureDk: yeni[i] ?? s.sureDk })),
  };
}

export type SureOnerisi = {
  /** Minutes of the five slides now and as proposed. */
  simdi: number[];
  oneri: number[];
};

/**
 * Keeping the lesson at its target once activities are added: the slides give up the
 * activities' minutes. Null when the slides cannot be shortened that far.
 */
export function hedefiKorumaOnerisi(
  plan: Pick<Plan, "slaytlar">,
  eklerinSuresi: number,
  hedef: number,
): SureOnerisi | null {
  const simdi = plan.slaytlar.map(slaytSuresi);
  const oneri = dagit(simdi, hedef - eklerinSuresi);
  if (!oneri) return null;
  return { simdi, oneri };
}

export function sureleriUygula<P extends Pick<Plan, "slaytlar">>(plan: P, sureler: number[]): P {
  return {
    ...plan,
    slaytlar: plan.slaytlar.map((s, i) => {
      const sure = sureler[i];
      return tamDakika(sure) ? { ...s, sureDk: sure } : s;
    }),
  };
}

/** "8" from a form field: a whole number of minutes within the limits, or null. */
export function dakikaOku(ham: string, enCok: number): number | null {
  const temiz = ham.trim();
  if (!/^\d{1,3}$/.test(temiz)) return null;
  const n = Number(temiz);
  return n >= 1 && n <= enCok ? n : null;
}
