import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Firinda } from "@/components/Firinda";

afterEach(() => vi.useRealTimers());

describe("Firinda", () => {
  it("mesajı gösterir; süre 5 sn sonra, uzun sürdü notu 20 sn sonra görünür", () => {
    vi.useFakeTimers();
    render(<Firinda mesaj="Hedefler yeniden hazırlanıyor…" />);
    expect(screen.getByRole("status")).toHaveTextContent("Hedefler yeniden hazırlanıyor…");
    expect(screen.queryByText(/sn$/)).toBeNull();

    act(() => void vi.advanceTimersByTime(4_000));
    expect(screen.queryByText(/sn$/)).toBeNull();
    act(() => void vi.advanceTimersByTime(8_000));
    const sure = screen.getByText("12 sn");
    expect(sure).toHaveAttribute("aria-hidden", "true");
    expect(screen.queryByText("Yanıt beklenenden uzun sürüyor; hâlâ hazırlanıyor.")).toBeNull();

    act(() => void vi.advanceTimersByTime(8_000));
    expect(screen.getByText("20 sn")).toBeInTheDocument();
    expect(
      screen.getByText("Yanıt beklenenden uzun sürüyor; hâlâ hazırlanıyor."),
    ).toBeInTheDocument();
  });
});
