// Checks the arithmetic written in a text ("(10 + 15 + 20) / 3 = 15"). Only expressions made
// of plain numbers are read; anything with letters, powers or units inside is left alone, so a
// finding is always a real mismatch.

const SAYI = String.raw`\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:,\d+)?`;

/** "1.250" is 1250 and "7,5" is 7.5 in Turkish. */
export function sayiOku(ham: string): number {
  return Number(ham.replace(/\./g, "").replace(",", "."));
}

type Parca = { tur: "sayi"; deger: number } | { tur: "isaret"; deger: string };

function parcala(ifade: string): Parca[] | null {
  const sonuc: Parca[] = [];
  const re = new RegExp(`\\s*(?:(${SAYI})|([-+*/():]))`, "y");
  const metin = ifade
    .replace(/[−–]/g, "-")
    .replace(/[×·xX]/g, "*")
    .replace(/[÷:]/g, "/")
    .trim();
  while (re.lastIndex < metin.length) {
    const m = re.exec(metin);
    if (!m) return null;
    if (m[1] !== undefined) sonuc.push({ tur: "sayi", deger: sayiOku(m[1]) });
    else sonuc.push({ tur: "isaret", deger: m[2] ?? "" });
  }
  return sonuc;
}

/** The value of an expression of plain numbers, or null when it is not one. */
export function ifadeyiHesapla(ifade: string): number | null {
  const parcalar = parcala(ifade);
  if (!parcalar || parcalar.length === 0) return null;
  let i = 0;
  const isaret = (d: string) => {
    const p = parcalar[i];
    if (p?.tur !== "isaret" || p.deger !== d) return false;
    i++;
    return true;
  };
  const carpan = (): number | null => {
    if (isaret("-")) {
      const d = carpan();
      return d === null ? null : -d;
    }
    if (isaret("(")) {
      const d = toplam();
      return d !== null && isaret(")") ? d : null;
    }
    const p = parcalar[i];
    if (p?.tur !== "sayi") return null;
    i++;
    return p.deger;
  };
  const carpim = (): number | null => {
    let sol = carpan();
    while (sol !== null) {
      if (isaret("*")) {
        const sag = carpan();
        sol = sag === null ? null : sol * sag;
      } else if (isaret("/")) {
        const sag = carpan();
        sol = sag === null || sag === 0 ? null : sol / sag;
      } else break;
    }
    return sol;
  };
  const toplam = (): number | null => {
    let sol = carpim();
    while (sol !== null) {
      if (isaret("+")) {
        const sag = carpim();
        sol = sag === null ? null : sol + sag;
      } else if (isaret("-")) {
        const sag = carpim();
        sol = sag === null ? null : sol - sag;
      } else break;
    }
    return sol;
  };
  const sonuc = toplam();
  return i === parcalar.length && sonuc !== null && Number.isFinite(sonuc) ? sonuc : null;
}

export type HesapHatasi = { ifade: string; yazilan: string; dogru: number };

const IFADE = String.raw`[\d.,\s+\-−–*×·xX/÷:()]*\d[\d.,\s+\-−–*×·xX/÷:()]*?`;

/** Equations in the text whose two sides do not agree. */
export function hesapHatalari(metin: string): HesapHatasi[] {
  const hatalar: HesapHatasi[] = [];
  const re = new RegExp(
    `(${IFADE})\\s*([=≈])\\s*(?=(${SAYI})(?![\\d,.]*\\s*[-+*/×÷·:−–^²³]\\s*[\\d(]))`,
    "gu",
  );
  for (const m of metin.matchAll(re)) {
    const once = metin.slice(0, m.index);
    let sol = (m[1] ?? "").trim();
    // Text before the numbers can end in punctuation that is not part of the sum.
    sol = sol.replace(/^[.,:;)\s]+/, "").trim();
    // "x + 5 = 8", "2a × 3 = 6", "10 dk + 15 = 25": part of the sum is not a number.
    if (/^[+*×·xX/÷]/.test(sol) || (/[\p{L}\d²³^=]$/u.test(once.trimEnd()) && /^[-−–+]/.test(sol)))
      continue;
    if (/[\p{L}²³^]$/u.test(once) && !/^(?:\s|[:;,.]\s)/.test(m[1] ?? "")) continue;
    if (!/\d\s*[-+*×·xX/÷:−–)(]+\s*[\d(]/.test(sol)) continue;
    const yazilan = m[3] ?? "";
    const sonra = metin.slice((m.index ?? 0) + m[0].length + yazilan.length);
    if (
      /^\s*(?:kalan|[xX²³^]|\p{L}{1,2}\s*[²³^])/u.test(sonra) &&
      !/^\s*(?:cm|dk|kg|km|mL|L|m|g|J|N|W|s|sn)\b/.test(sonra)
    )
      continue;
    const deger = ifadeyiHesapla(sol);
    if (deger === null) continue;
    const beklenen = sayiOku(yazilan);
    const basamak = (yazilan.split(",")[1] ?? "").length;
    // "≈" and a rounded decimal are right up to the digits written.
    const pay = m[2] === "≈" || basamak > 0 ? 0.5 * 10 ** -basamak + 1e-9 : 1e-9;
    if (Math.abs(deger - beklenen) > pay) hatalar.push({ ifade: sol, yazilan, dogru: deger });
  }
  return hatalar;
}

/** Lists of at least `enAz` numbers written one after another ("10, 15, 20 ve 25"). */
export function sayiListeleri(metin: string, enAz = 3): number[][] {
  const re = new RegExp(
    `(?:${SAYI})(?:\\s*(?:;|,\\s|\\s-\\s|\\sve\\s|\\sile\\s)\\s*(?:${SAYI}))+`,
    "g",
  );
  return [...metin.matchAll(re)]
    .map((m) => [...m[0].matchAll(new RegExp(SAYI, "g"))].map((x) => sayiOku(x[0])))
    .filter((l) => l.length >= enAz);
}
