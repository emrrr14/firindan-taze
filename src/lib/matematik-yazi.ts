const US: Record<string, string> = {
  "0": "⁰",
  "1": "¹",
  "2": "²",
  "3": "³",
  "4": "⁴",
  "5": "⁵",
  "6": "⁶",
  "7": "⁷",
  "8": "⁸",
  "9": "⁹",
};

/**
 * Plain-text mathematics as students write it in class: "1/2 * m * v^2" → "1/2 × m × v²".
 * Only signs between numbers, letters and brackets change; the words stay as they are.
 */
export function matematikYaz(metin: string): string {
  return metin
    .replace(/([\p{L}\d)])\^\(?(\d{1,2})\)?/gu, (_, once: string, us: string) =>
      once.concat([...us].map((h) => US[h] ?? h).join("")),
    )
    .replace(/(?<=[\p{L}\d)²³⁰-⁹])(?: \* |\*)(?=[\p{L}\d(])/gu, " × ")
    .replace(/(?<=\d)\s*[xX]\s*(?=\d)/g, " × ")
    .replace(/<=/g, "≤")
    .replace(/>=/g, "≥")
    .replace(/!=/g, "≠")
    .replace(/(?<=[\s(])-(?=\d)/g, "−")
    .replace(/(?<=\d) - (?=\d)/g, " − ");
}
