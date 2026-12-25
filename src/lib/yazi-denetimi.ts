// A guard for model output. The fast model now and then drops a word in another alphabet
// into a Turkish sentence ("մեծükten küçüğe"). Such an answer is not shown: it is asked again.

/**
 * Alphabets that have no place in a Turkish lesson draft: Cyrillic, Armenian, Hebrew,
 * Devanagari, Thai, Georgian, Hangul, kana and Han. Greek stays allowed (π, Δ, μ).
 */
const YABANCI =
  /[\p{Script=Cyrillic}\p{Script=Armenian}\p{Script=Hebrew}\p{Script=Devanagari}\p{Script=Thai}\p{Script=Georgian}\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u;

/** Arabic on its own is fine (a verse in a religion lesson); glued to Latin letters it is not. */
const KARISIK = /\p{Script=Latin}\p{Script=Arabic}|\p{Script=Arabic}\p{Script=Latin}/u;

export function yabanciYazi(metin: string): boolean {
  return YABANCI.test(metin) || KARISIK.test(metin);
}

/** True when any string inside the value (object, list or text) has such a word. */
export function yabanciYaziVar(deger: unknown): boolean {
  if (typeof deger === "string") return yabanciYazi(deger);
  if (Array.isArray(deger)) return deger.some(yabanciYaziVar);
  if (deger !== null && typeof deger === "object") {
    return Object.values(deger).some(yabanciYaziVar);
  }
  return false;
}
