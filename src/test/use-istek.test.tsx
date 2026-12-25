import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Sonuc } from "@/lib/hatalar";
import { useIstek } from "@/lib/use-istek";

function sarmalayici() {
  const istemci = new QueryClient();
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={istemci}>{children}</QueryClientProvider>
  );
}

type Coz = (s: Sonuc<string>) => void;

afterEach(() => {
  vi.useRealTimers();
});

describe("useIstek", () => {
  it("ilk istek sürerken ikinci çağrı yeni istek başlatmaz", async () => {
    let coz: Coz = () => {};
    const fn = vi.fn(() => new Promise<Sonuc<string>>((r) => (coz = r)));
    const { result } = renderHook(() => useIstek(fn), { wrapper: sarmalayici() });

    let ilk: Promise<string | null> = Promise.resolve(null);
    let ikinci: Promise<string | null> = Promise.resolve("x");
    act(() => {
      ilk = result.current.calistir(1);
      ikinci = result.current.calistir(2);
    });
    expect(await ikinci).toBeNull();
    await waitFor(() => expect(fn).toHaveBeenCalledTimes(1));
    expect(result.current.mesgul).toBe(true);

    await act(async () => {
      coz({ ok: true, veri: "yanıt" });
      await ilk;
    });
    expect(await ilk).toBe("yanıt");
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith({ data: 1 }, expect.anything());
    expect(result.current.mesgul).toBe(false);
    expect(result.current.hata).toBeNull();
  });

  it("reddedilen istek network hatası verir", async () => {
    const fn = vi.fn(() => Promise.reject(new Error("fetch failed")));
    const { result } = renderHook(() => useIstek<number, string>(fn), { wrapper: sarmalayici() });

    let sonuc: string | null = "x";
    await act(async () => {
      sonuc = await result.current.calistir(1);
    });
    expect(sonuc).toBeNull();
    expect(result.current.hata).toBe("network");
    expect(result.current.mesgul).toBe(false);
  });

  it("sunucunun hata kodunu gösterir", async () => {
    const fn = vi.fn(() => Promise.resolve<Sonuc<string>>({ ok: false, hata: "konu" }));
    const { result } = renderHook(() => useIstek(fn), { wrapper: sarmalayici() });
    await act(async () => {
      await result.current.calistir(1);
    });
    expect(result.current.hata).toBe("konu");
  });

  it("45 sn sonra timeout hatası görünür; istek sürmeye devam eder", async () => {
    vi.useFakeTimers();
    const fn = vi.fn(() => new Promise<Sonuc<string>>(() => {}));
    const { result } = renderHook(() => useIstek(fn), { wrapper: sarmalayici() });

    act(() => {
      void result.current.calistir(1);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(44_000);
    });
    expect(result.current.hata).toBeNull();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_000);
    });
    expect(result.current.hata).toBe("timeout");
    expect(result.current.mesgul).toBe(true);
  });

  it("iptal edilen isteğin geç gelen yanıtı yok sayılır ve form hemen serbest kalır", async () => {
    let coz: Coz = () => {};
    const fn = vi.fn(() => new Promise<Sonuc<string>>((r) => (coz = r)));
    const { result } = renderHook(() => useIstek(fn), { wrapper: sarmalayici() });

    let ilk: Promise<string | null> = Promise.resolve("x");
    act(() => {
      ilk = result.current.calistir(1);
    });
    await waitFor(() => expect(result.current.mesgul).toBe(true));
    act(() => {
      expect(result.current.iptal()).toBe(true);
    });
    expect(result.current.mesgul).toBe(false);

    await act(async () => {
      coz({ ok: true, veri: "geç yanıt" });
      await ilk;
    });
    expect(await ilk).toBeNull();
    expect(result.current.hata).toBeNull();
    // Nothing is running any more, so there is nothing left to cancel.
    expect(result.current.iptal()).toBe(false);
  });

  it("iptalden sonra başlayan isteği, eskisinin geç gelen hatası bozmaz", async () => {
    const cozuculer: Coz[] = [];
    const fn = vi.fn(() => new Promise<Sonuc<string>>((r) => void cozuculer.push(r)));
    const { result } = renderHook(() => useIstek(fn), { wrapper: sarmalayici() });

    let ilk: Promise<string | null> = Promise.resolve("x");
    let ikinci: Promise<string | null> = Promise.resolve("x");
    act(() => {
      ilk = result.current.calistir(1);
    });
    await waitFor(() => expect(fn).toHaveBeenCalledTimes(1));
    act(() => {
      result.current.iptal();
    });
    act(() => {
      ikinci = result.current.calistir(2);
    });
    await waitFor(() => expect(fn).toHaveBeenCalledTimes(2));

    await act(async () => {
      cozuculer[0]?.({ ok: false, hata: "limit" });
      await ilk;
    });
    expect(result.current.mesgul).toBe(true);
    expect(result.current.hata).toBeNull();

    await act(async () => {
      cozuculer[1]?.({ ok: true, veri: "ikinci" });
      await ikinci;
    });
    expect(await ikinci).toBe("ikinci");
    expect(result.current.mesgul).toBe(false);
  });

  it("iptal edilen isteğin 45 sn sayacı timeout hatası göstermez", async () => {
    vi.useFakeTimers();
    const fn = vi.fn(() => new Promise<Sonuc<string>>(() => {}));
    const { result } = renderHook(() => useIstek(fn), { wrapper: sarmalayici() });

    act(() => {
      void result.current.calistir(1);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000);
    });
    act(() => {
      result.current.iptal();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(40_000);
    });
    expect(result.current.hata).toBeNull();
    expect(result.current.mesgul).toBe(false);
  });

  it("bağlantı yokken istek göndermez, network hatası gösterir", async () => {
    const cevrimdisi = vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
    const fn = vi.fn(() => Promise.resolve<Sonuc<string>>({ ok: true, veri: "yanıt" }));
    const { result } = renderHook(() => useIstek(fn), { wrapper: sarmalayici() });

    let sonuc: string | null = "x";
    await act(async () => {
      sonuc = await result.current.calistir(1);
    });
    expect(sonuc).toBeNull();
    expect(fn).not.toHaveBeenCalled();
    expect(result.current.hata).toBe("network");
    expect(result.current.mesgul).toBe(false);

    // Back online: the same call goes through.
    cevrimdisi.mockReturnValue(true);
    await act(async () => {
      sonuc = await result.current.calistir(1);
    });
    expect(sonuc).toBe("yanıt");
    expect(result.current.hata).toBeNull();
    cevrimdisi.mockRestore();
  });
});
