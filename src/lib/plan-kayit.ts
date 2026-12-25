import { z } from "zod";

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

// The teacher's saved plan (localStorage): read on the plan page and wherever a signal is
// added to it.

export const PLAN_ANAHTARI = "firindan-taze:plan";

/** `ekler`: reinforcement activities the teacher added from student signals. */
export type PlanKaydi = { plan: Plan; onay: OnayDurumu; girdi: PlanGirdi; ekler: Ek[] };

const KayitSema = z.object({
  plan: GevsekPlanSema,
  onay: z.record(BlokIdSema, z.boolean()),
  girdi: PlanGirdiSema,
  // A plan saved before signals existed has none.
  ekler: z.array(EkSema).max(20).optional(),
});

export function planKaydiCoz(ham: unknown): PlanKaydi | null {
  const r = KayitSema.safeParse(ham);
  if (!r.success) return null;
  return {
    plan: r.data.plan,
    onay: { ...bosOnay(), ...r.data.onay },
    girdi: r.data.girdi,
    ekler: r.data.ekler ?? [],
  };
}

export function planKaydiOku(): PlanKaydi | null {
  try {
    const ham = window.localStorage.getItem(PLAN_ANAHTARI);
    return ham ? planKaydiCoz(JSON.parse(ham)) : null;
  } catch {
    return null;
  }
}

export function planKaydiYaz(kayit: PlanKaydi | null): void {
  try {
    if (kayit) window.localStorage.setItem(PLAN_ANAHTARI, JSON.stringify(kayit));
    else window.localStorage.removeItem(PLAN_ANAHTARI);
  } catch {
    // Storage blocked: the plan stays for this visit only.
  }
}
