import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Sunum } from "@/components/plan/Sunum";
import { bosOnay } from "@/lib/plan-blocks";
import type { Plan } from "@/lib/plan-schema";
import { rehberiUnut, tercihiAyarla } from "@/lib/use-rehber";
import { matematikPlani } from "./ornek-plan";

const plan = (): Plan => {
  const p = matematikPlani();
  const { cizim: _a, ...ornek } = p.slaytlar[2]!;
  const { cizim: _b, ...uygulama } = p.slaytlar[3]!;
  p.slaytlar[2] = {
    ...ornek,
    maddeler: [
      "Beş günde 10, 12, 8, 15, 5 dakika okundu.",
      "Küçükten büyüğe: 5, 8, 10, 12, 15.",
      "Ortanca 10 dakikadır.",
      "Ortalama 50 ÷ 5 = 10 dakikadır.",
    ],
    gorsel: "10, 12, 8, 15, 5 yazılı beş renkli kart.",
  };
  p.slaytlar[3] = {
    ...uygulama,
    maddeler: [
      "1. grup: 7, 9, 9, 10, 15 dakika. Ortalamayı ve ortancayı bul.",
      "2. grup: 8, 8, 8, 20 dakika. Ortalamayı ve ortancayı bul.",
    ],
  };
  return p;
};
let p: Plan;
const ac = (slayt: number) => {
  p = plan();
  render(<Sunum plan={p} onay={bosOnay()} acik onKapat={() => {}} onOdakDonsun={() => {}} />);
  for (let i = 1; i < slayt; i++) bas("Sonraki");
};
const bas = (ad: string) => fireEvent.click(screen.getByRole("button", { name: ad }));
const yuz = () => document.querySelector<HTMLElement>(".slayt-yuz")!;
const kartlar = () =>
  [...yuz().querySelectorAll<SVGGElement>(".cizim-genis [data-kart]")]
    .map((g) => ({
      x: Number(/translate\(([\d.]+)px/.exec(g.getAttribute("style") ?? "")?.[1]),
      m: g.textContent,
    }))
    .sort((a, b) => a.x - b.x)
    .map((k) => k.m);
const baslik = () => within(yuz()).getByRole("heading").textContent;

beforeEach(() => {
  localStorage.clear();
  rehberiUnut();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("çözümlü örnek adım adım açılır", () => {
  it("görsel tıklamadan hazırdır: beş kart verilen sırada, sonuçlar kapalı", () => {
    ac(3);
    expect(kartlar()).toEqual(["10", "12", "8", "15", "5"]);
    expect(yuz().innerHTML).not.toMatch(/Ortanca 10|50 ÷ 5|Küçükten büyüğe/);
  });
  it("sırala, ortanca, ortalama; geri al ve sıfırla", () => {
    ac(3);
    bas("Sırala");
    expect(kartlar()).toEqual(["5", "8", "10", "12", "15"]);
    expect(yuz().textContent).not.toContain("Ortanca 10");
    bas("Ortancayı göster");
    expect(yuz().textContent).toContain("Ortanca 10 dakika");
    expect(yuz().textContent).toContain("Ortadaki");
    bas("Ortalamayı göster");
    expect(yuz().textContent).toContain("50 ÷ 5 = 10 dakika");
    bas("Geri al");
    expect(yuz().textContent).not.toContain("50 ÷ 5");
    expect(yuz().textContent).toContain("Ortanca 10 dakika");
    bas("Sıfırla");
    expect(kartlar()).toEqual(["10", "12", "8", "15", "5"]);
    expect(baslik()).toBe("Okuma süreleri");
  });
  it("ortanca sıralanmamış veride gösterilmez: önce sıralar", () => {
    ac(3);
    bas("Ortancayı göster");
    expect(kartlar()).toEqual(["5", "8", "10", "12", "15"]);
    expect(screen.getByRole("button", { name: "Sırala" })).toHaveAttribute("aria-pressed", "true");
  });
  it("adımlar planı değiştirmez; başka slayta gidip dönünce kapanır", () => {
    ac(3);
    const once = JSON.stringify(p);
    bas("Ortancayı göster");
    bas("Sonraki");
    bas("Önceki");
    expect(kartlar()).toEqual(["10", "12", "8", "15", "5"]);
    expect(JSON.stringify(p)).toBe(once);
  });
});

describe("uygulama slaydı", () => {
  const kapali = () => {
    expect(kartlar()).toHaveLength(9);
    expect(yuz().innerHTML).not.toMatch(/Ortanca 9|÷|11 dakika|sıralı/iu);
  };
  it("cevap kapalı başlar, açılır, yeniden gizlenir", () => {
    ac(4);
    kapali();
    bas("Cevabı göster");
    expect(yuz().textContent).toContain("Ortalama: 44 ÷ 4 = 11 dakika");
    expect(yuz().textContent).toContain("Ortanca: (8 + 8) ÷ 2 = 8 dakika");
    bas("Tekrar gizle");
    kapali();
  });
  it("ipucu yöntemi söyler, sonucu söylemez", () => {
    ac(4);
    bas("İpucu göster");
    const serit = document.querySelector(".slayt-serit")?.textContent ?? "";
    expect(serit).toContain("topla");
    expect(serit).not.toMatch(/\d/);
    kapali();
  });
  it("slayt değişince cevap kapanır", () => {
    ac(4);
    bas("Cevabı göster");
    bas("Önceki");
    bas("Sonraki");
    kapali();
  });
  it("sayaç kendiliğinden başlamaz; başlatılınca sayar ve sessizce biter", () => {
    vi.useFakeTimers();
    ac(4);
    act(() => void vi.advanceTimersByTime(5000));
    expect(screen.queryByRole("timer")).toBeNull();
    bas("30 saniyelik sayacı başlat");
    act(() => void vi.advanceTimersByTime(10_000));
    expect(screen.getByRole("timer")).toHaveTextContent("0:20");
    act(() => void vi.advanceTimersByTime(21_000));
    expect(screen.getByRole("timer")).toHaveTextContent("Süre doldu");
    kapali();
  });
});

describe("klavye ve rehber", () => {
  it("ok tuşları slayt değiştirir, adım düğmesinde boşluk değiştirmez", () => {
    ac(3);
    const d = screen.getByRole("button", { name: "Sırala" });
    d.focus();
    fireEvent.keyDown(d, { key: " " });
    expect(baslik()).toBe("Okuma süreleri");
    fireEvent.keyDown(d, { key: "ArrowRight" });
    expect(baslik()).toBe("Sıra sende");
  });
  it("rehber kapalı başlar, istenince durağan görünür, “Gizle” seçiliyse sunulmaz", () => {
    ac(1);
    expect(document.querySelector("[data-rehber]")).toBeNull();
    bas("Rehberi göster");
    expect(screen.getByRole("button", { name: "Rehberi gizle" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(document.querySelector(".rehber")).toHaveAttribute("data-hareket", "yok");
    cleanup();
    act(() => tercihiAyarla("gizle"));
    ac(1);
    expect(screen.queryByRole("button", { name: "Rehberi göster" })).toBeNull();
  });
});
