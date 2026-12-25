// Small, certain fixes to the wording of a draft plan, applied to every answer of the model:
// the same slips come back however the prompt is written, and none of them needs a teacher.

const ilkHarfBuyuk = (v: string) => v.charAt(0).toLocaleUpperCase("tr") + v.slice(1);

/** A title is not a sentence: no full stop at its end ("Neyi merak ediyoruz." → no dot). */
export function baslikBicimi(v: string): string {
  return ilkHarfBuyuk(v.trim().replace(/\.+$/u, "").trim());
}

/** An objective is a sentence: it ends with a full stop unless it already ends a sentence. */
export function hedefBicimi(v: string): string {
  const t = v.trim();
  return /[.!?…]$/u.test(t) ? t : `${t}.`;
}

/** A key term starts with a capital ("kategorik veri" → "Kategorik veri"). */
export function terimBicimi(v: string): string {
  return ilkHarfBuyuk(v.trim());
}

/** The parts of a plan the fixes touch; anything else in the object passes through. */
type Parcalar = {
  hedefler?: string[] | undefined;
  kavramlar?: { terim: string }[] | undefined;
  slaytlar?: { baslik: string }[] | undefined;
};

/** The same fixes for a whole plan or for one regenerated section. */
export function planBicimi<T extends Parcalar>(plan: T): T {
  return {
    ...plan,
    ...(plan.hedefler ? { hedefler: plan.hedefler.map(hedefBicimi) } : {}),
    ...(plan.kavramlar
      ? { kavramlar: plan.kavramlar.map((k) => ({ ...k, terim: terimBicimi(k.terim) })) }
      : {}),
    ...(plan.slaytlar
      ? { slaytlar: plan.slaytlar.map((s) => ({ ...s, baslik: baslikBicimi(s.baslik) })) }
      : {}),
  };
}
