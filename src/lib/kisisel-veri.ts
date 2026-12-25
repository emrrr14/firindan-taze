// Turkish mobile number, with or without +90 or a leading 0; spaces and dashes allowed.
const TELEFON =
  /(?:^|\D)(?:\+?90[\s.-]*|0[\s.-]*)?\(?5\d{2}\)?[\s.-]*\d{3}[\s.-]*\d{2}[\s.-]*\d{2}(?!\d)/;
const EPOSTA = /[^\s@]+@[^\s@]+\.[^\s@]{2,}/;
const ON_BIR_RAKAM = /\d{11}/;

/** True when the text seems to hold a phone number, an e-mail address or an ID number. */
export function kisiselVeriVar(metin: string): boolean {
  return TELEFON.test(metin) || EPOSTA.test(metin) || ON_BIR_RAKAM.test(metin);
}
