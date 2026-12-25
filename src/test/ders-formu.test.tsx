import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { DersFormu, ORNEKLER } from "@/components/DersFormu";

describe("DersFormu örnekleri", () => {
  it.each(ORNEKLER)("$sinif. sınıf $ders örneğini doğru dersle gönderir", (ornek) => {
    const onGonder = vi.fn();
    render(
      <DersFormu
        baslangic={null}
        dugmeMetni="Dersi tepsiye koy"
        ornekleriGoster
        onGonder={onGonder}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: `${ornek.sinif}. sınıf ${ornek.ders}: ${ornek.tema.ad}`,
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Dersi tepsiye koy" }));

    expect(onGonder).toHaveBeenCalledTimes(1);
    expect(onGonder).toHaveBeenCalledWith({
      sinif: ornek.sinif,
      dersKodu: ornek.dersKodu,
      ders: ornek.ders,
      temaId: ornek.tema.id,
      konu: ornek.tema.ad,
    });
  });
});
