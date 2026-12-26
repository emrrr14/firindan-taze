import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Sunum } from "@/components/plan/Sunum";
import { bosOnay } from "@/lib/plan-blocks";
import { matematikPlani } from "./ornek-plan";

afterEach(cleanup);

describe("Sunumdan klavyeyle çıkış", () => {
  it("Escape sunumu kapatır", () => {
    const kapat = vi.fn();
    render(
      <Sunum
        plan={matematikPlani()}
        onay={bosOnay()}
        acik
        onKapat={kapat}
        onOdakDonsun={() => {}}
      />,
    );
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(kapat).toHaveBeenCalledOnce();
  });

  it("tarayıcı tam ekrandan çıkınca sunumu da kapatır", () => {
    const kapat = vi.fn();
    render(
      <Sunum
        plan={matematikPlani()}
        onay={bosOnay()}
        acik
        onKapat={kapat}
        onOdakDonsun={() => {}}
      />,
    );
    Object.defineProperty(document, "fullscreenElement", {
      configurable: true,
      value: document.documentElement,
    });
    fireEvent(document, new Event("fullscreenchange"));
    expect(kapat).not.toHaveBeenCalled();
    Object.defineProperty(document, "fullscreenElement", { configurable: true, value: null });
    fireEvent(document, new Event("fullscreenchange"));
    expect(kapat).toHaveBeenCalledOnce();
  });
});
