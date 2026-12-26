import { act, cleanup, render, renderHook, screen } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { OrtancaOrnegi } from "@/components/plan/OrtancaOrnegi";
import { RehberGorseli } from "@/components/RehberGorseli";
import { RehberTercihi } from "@/components/RehberTercihi";
import { bosOnay } from "@/lib/plan-blocks";
import { planDenetle } from "@/lib/plan-denetim";
import {
  BEKLEME_ESIGI_MS,
  BOS_REHBER,
  KUTLAMA_MS,
  REHBER_ANAHTARI,
  degerlendirmeHedefi,
  hazirlaYeri,
  oneCikanUyari,
  oneriyiKapat,
  ortancaOrnegi,
  ortancaOrnegiMetni,
  rehberOku,
  rehberYaz,
  sohbetPozu,
  uyariAnahtari,
  uyariMetni,
} from "@/lib/rehber";
import { rehberiUnut, useGecikmeli, useIlkSelam, useKutlama } from "@/lib/use-rehber";
import { MATEMATIK_KONUSU, OKUMA_CIZIMI, matematikPlani } from "./ornek-plan";

/** The median lesson that never says what to do with an even number of values. */
function eksikPlan(sira = 3, veri = [8, 8, 8, 20]) {
  const p = matematikPlani();
  p.kavramlar[1] = { terim: "Ortanca", tanim: "Sıralı verinin ortasındaki değerdir." };
  p.slaytlar = p.slaytlar.map((s, i) =>
    i === sira
      ? {
          ...s,
          maddeler: ["Süreleri incele.", "Ortancayı bul."],
          cizim: { ...OKUMA_CIZIMI, degerler: veri },
        }
      : i === 3
        ? { ...s, maddeler: ["Ortancayı bul.", "Karşılaştır."], cizim: null }
        : s,
  );
  return p;
}

beforeEach(() => {
  window.localStorage.clear();
  rehberiUnut();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("Hazırla'da rehberin yeri", () => {
  const uyarilar = (p = eksikPlan()) => planDenetle(p, MATEMATIK_KONUSU);

  it("eksik açıklamayı bildiren notun yanında durur ve sayıyı veriden okur", () => {
    const u = oneCikanUyari(uyarilar(), bosOnay(), "p1", []);
    expect(u).toMatchObject({ kod: "cift-veri", blok: "slayt4", veri: [8, 8, 8, 20] });
    expect(u && uyariMetni(u).metin).toContain("Bu alıştırmada dört sayı var.");
    expect(hazirlaYeri({ uretilen: null, uyari: u, gidildi: false, kutlama: null })).toEqual({
      yer: "slayt4",
      poz: "dusun",
      icerik: "ornek",
    });
  });
  it("slayt numarasına ya da sayılara bağlı değildir", () => {
    const u = oneCikanUyari(uyarilar(eksikPlan(2, [3, 5, 1, 9, 7, 2])), bosOnay(), "p1", []);
    expect(u).toMatchObject({ kod: "cift-veri", blok: "slayt3" });
    expect(u && uyariMetni(u).metin).toContain("Bu bölümde altı sayı var.");
  });
  it("uyarı yoksa öneri üretmez", () => {
    expect(oneCikanUyari(uyarilar(matematikPlani()), bosOnay(), "p1", [])).toBeNull();
    expect(hazirlaYeri({ uretilen: null, uyari: null, gidildi: false, kutlama: null })).toEqual({
      yer: "ilerleme",
      poz: "incele",
      icerik: "yok",
    });
  });
  it("onaylanan bölümün notunu bırakır; kapatma yalnızca o plan ve not içindir", () => {
    const hepsi = uyarilar();
    const u = oneCikanUyari(hepsi, bosOnay(), "p1", []);
    if (!u) throw new Error("uyarı bekleniyordu");
    expect(oneCikanUyari(hepsi, { ...bosOnay(), slayt4: true }, "p1", [])).toBeNull();
    const kapali = oneriyiKapat(BOS_REHBER, uyariAnahtari("p1", u)).kapatilan;
    expect(oneCikanUyari(hepsi, bosOnay(), "p1", kapali)).toBeNull();
    expect(oneCikanUyari(hepsi, bosOnay(), "p2", kapali)).toEqual(u);
  });
  it("başka tür notta önce üstte yönlendirir, gidilince bölümde durur", () => {
    const p = matematikPlani();
    p.slaytlar[4] = {
      ...p.slaytlar[4]!,
      maddeler: ["Ortalama topla ve böl.", "Ortanca ortadadır."],
    };
    const u = oneCikanUyari(planDenetle(p, MATEMATIK_KONUSU), bosOnay(), "p1", []);
    expect(u?.kod).toBe("cikis");
    const d = { uretilen: null, uyari: u, kutlama: null };
    expect(hazirlaYeri({ ...d, gidildi: false })).toMatchObject({
      yer: "ust",
      icerik: "yonlendir",
    });
    expect(hazirlaYeri({ ...d, gidildi: true })).toMatchObject({
      yer: "slayt5",
      icerik: "inceleme",
    });
    // The guide does not read the note out again.
    expect(u && uyariMetni(u).metin).not.toBe(u?.mesaj);
  });
  it("kesin bulgu sezgisel olandan önce gelir; uyarı varken başarı pozu yoktur", () => {
    const p = eksikPlan();
    p.slaytlar[4] = {
      ...p.slaytlar[4]!,
      maddeler: ["Ortalama topla ve böl.", "Ortanca ortadadır."],
    };
    const u = oneCikanUyari(planDenetle(p, MATEMATIK_KONUSU), bosOnay(), "p1", []);
    expect(u?.kod).toBe("cikis");
    const kutlama = { yer: "ilerleme", an: true };
    expect(hazirlaYeri({ uretilen: null, uyari: u, gidildi: false, kutlama }).poz).not.toBe("onay");
    expect(hazirlaYeri({ uretilen: null, uyari: null, gidildi: false, kutlama }).poz).toBe("onay");
    expect(hazirlaYeri({ uretilen: "slayt2", uyari: u, gidildi: false, kutlama })).toMatchObject({
      yer: "slayt2",
      poz: "dusun",
    });
  });
});

describe("ortanca örneği", () => {
  it("briefteki örneği verir", () => {
    expect(ortancaOrnegiMetni(ortancaOrnegi([8, 8, 8, 20]))).toBe(
      "2, 4, 8 ve 10 sıralı. Ortadaki sayılar 4 ve 8. Ortanca, bu iki sayının ortalaması olan 6.",
    );
  });
  it.each([[[2, 4, 8, 10]], [[10, 8, 4, 2]], [[5, 6, 6, 7]], [[7, 7, 7, 7]], [[1, 6, 12, 15]]])(
    "alıştırmanın sayılarını ve cevabını kullanmaz: %j",
    (veri) => {
      const o = ortancaOrnegi(veri);
      const sirali = [...veri].sort((a, b) => a - b);
      expect(o.sayilar).not.toEqual(sirali);
      expect(o.ortanca).not.toBe(((sirali[1] ?? 0) + (sirali[2] ?? 0)) / 2);
      expect(o.ortanca).toBe((o.orta[0] + o.orta[1]) / 2);
    },
  );
  it("ekranda sayılar yazıyla da anlatılır", () => {
    render(<OrtancaOrnegi alistirma={[8, 8, 8, 20]} />);
    expect(screen.getByText(/Ortadaki sayılar 4 ve 8/)).toBeInTheDocument();
  });
});

describe("Sor ve Değerlendir", () => {
  it("sohbette hiçbir yanıt türü başarı pozu vermez; destek mesajında rehber yoktur", () => {
    for (const t of ["aciklama", "ipucu", "kontrol", "yonlendirme"] as const) {
      expect(sohbetPozu(t)).toBe("dusun");
    }
    expect(sohbetPozu("destek")).toBeNull();
  });
  it("önce metindeki kavram yanılgısına, yoksa öneriye, o da yoksa ölçütlere götürür", () => {
    const y = (id: number, tur: "guclu" | "gelistir" | "yanilgi" | "yazim") => ({
      yorum: { id, tur },
    });
    expect(degerlendirmeHedefi([y(1, "guclu"), y(2, "gelistir"), y(3, "yanilgi")])).toMatchObject({
      tur: "cumle",
      id: 3,
    });
    expect(degerlendirmeHedefi([y(1, "yazim"), y(2, "gelistir")])).toMatchObject({ id: 2 });
    expect(degerlendirmeHedefi([y(1, "guclu"), y(2, "yazim")])).toMatchObject({ tur: "olcut" });
    expect(degerlendirmeHedefi([])).toMatchObject({ tur: "olcut" });
  });
});

describe("tercih kaydı", () => {
  it("bozuk, eski ya da kapalı depoda varsayılana döner", () => {
    const kasa = (v: string | null) => ({ getItem: () => v, setItem: () => {} });
    expect(rehberOku(kasa(null))).toEqual(BOS_REHBER);
    expect(rehberOku(kasa("{bozuk"))).toEqual(BOS_REHBER);
    expect(rehberOku(kasa(JSON.stringify({ surum: 9, tercih: "gizle" })))).toEqual(BOS_REHBER);
    const kapali = {
      getItem: () => {
        throw new Error("kapalı");
      },
      setItem: () => {
        throw new Error("kapalı");
      },
    };
    expect(rehberOku(kapali)).toEqual(BOS_REHBER);
    expect(() => rehberYaz(BOS_REHBER, kapali)).not.toThrow();
  });
  it("kapatılan öneriler sınırlı sayıda tutulur ve yalnızca kimlik içerir", () => {
    let k = BOS_REHBER;
    for (let i = 0; i < 80; i++) k = oneriyiKapat(k, `p${i}:slayt4:cift-veri`);
    expect(k.kapatilan).toHaveLength(60);
    expect(oneriyiKapat(k, "p79:slayt4:cift-veri")).toBe(k);
  });
  it("Gizle görseli kaldırır, Göster geri getirir, seçim saklanır", () => {
    render(
      <>
        <RehberGorseli poz="dusun" />
        <RehberTercihi />
      </>,
    );
    expect(document.querySelector("[data-rehber='dusun']")).toHaveAttribute("aria-hidden", "true");
    fireEvent.click(screen.getByRole("radio", { name: "Gizle" }));
    expect(document.querySelector("[data-rehber]")).toBeNull();
    expect(JSON.parse(window.localStorage.getItem(REHBER_ANAHTARI) ?? "{}")).toMatchObject({
      surum: 1,
      tercih: "gizle",
    });
    fireEvent.click(screen.getByRole("radio", { name: "Hareketsiz göster" }));
    expect(document.querySelector("[data-rehber]")).toHaveAttribute("data-hareket", "yok");
    fireEvent.click(screen.getByRole("radio", { name: "Göster" }));
    expect(document.querySelector("[data-rehber]")).not.toHaveAttribute("data-hareket");
  });
});

describe("zamanlama", () => {
  it("kısa iş bekleme pozunu göstermez", () => {
    vi.useFakeTimers();
    const h = renderHook(({ m }) => useGecikmeli(m), { initialProps: { m: true } });
    act(() => void vi.advanceTimersByTime(BEKLEME_ESIGI_MS - 1));
    expect(h.result.current).toBe(false);
    h.rerender({ m: false });
    act(() => void vi.advanceTimersByTime(1000));
    expect(h.result.current).toBe(false);
    h.rerender({ m: true });
    act(() => void vi.advanceTimersByTime(BEKLEME_ESIGI_MS));
    expect(h.result.current).toBe(true);
    h.rerender({ m: false });
    expect(h.result.current).toBe(false);
  });
  it("başarı bir kez ve kısa sürer; aynı olay yinelenmez, bileşen gidince sayaç kalmaz", () => {
    vi.useFakeTimers();
    const h = renderHook(() => useKutlama());
    act(() => h.result.current.kutla("p1", "onay", "slayt5"));
    expect(h.result.current.kutlama).toEqual({ planId: "p1", yer: "slayt5", an: true });
    act(() => void vi.advanceTimersByTime(KUTLAMA_MS));
    expect(h.result.current.kutlama?.an).toBe(false);
    act(() => h.result.current.kutla("p1", "onay", "slayt5"));
    expect(h.result.current.kutlama?.an).toBe(false);
    act(() => h.result.current.kutla("p2", "yeni", "ilerleme"));
    act(() => h.result.current.birak());
    expect(h.result.current.kutlama).toBeNull();
    act(() => h.result.current.kutla("p3", "yeni", "ilerleme"));
    h.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
  it("ilk selam tarayıcıda bir kez verilir", () => {
    expect(renderHook(() => useIlkSelam(true)).result.current).toBe(true);
    expect(renderHook(() => useIlkSelam(true)).result.current).toBe(false);
    rehberiUnut();
    expect(renderHook(() => useIlkSelam(true)).result.current).toBe(false);
  });
});
