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

describe("DersFormu serbest konu", () => {
  const serbest = { sinif: 5, serbest: true as const, konu: "Mevsimler" };

  function kur(ornekler = false) {
    const onGonder = vi.fn();
    render(
      <DersFormu
        baslangic={serbest}
        dugmeMetni="Kaydet"
        ornekleriGoster={ornekler}
        onGonder={onGonder}
      />,
    );
    return onGonder;
  }
  const yaz = (deger: string) =>
    fireEvent.change(screen.getByLabelText("Konu"), { target: { value: deger } });
  const kaydet = () => fireEvent.click(screen.getByRole("button", { name: "Kaydet" }));

  it("kayıtlı serbest dersle serbest modda ve dolu açılır", () => {
    kur();
    expect(screen.getByLabelText("Konu")).toHaveValue("Mevsimler");
    expect(screen.queryByText("Ünite / tema")).toBeNull();
  });

  it("temizlenmiş konuyu serbest ders olarak gönderir", () => {
    const onGonder = kur();
    yaz("  Mevsimler   nasıl oluşur? ");
    kaydet();
    expect(onGonder).toHaveBeenCalledWith({
      sinif: 5,
      serbest: true,
      konu: "Mevsimler nasıl oluşur?",
    });
  });

  it("kısa konuyu ve kişisel veriyi göndermez", () => {
    const onGonder = kur();
    yaz(" ab ");
    kaydet();
    expect(screen.getByText("Konuyu yazın (en az 3 karakter).")).toBeInTheDocument();
    expect(screen.getByLabelText("Konu")).toHaveFocus();
    yaz("Beni ara 0532 123 45 67");
    kaydet();
    expect(
      screen.getByText("Konuda telefon, e-posta ya da kimlik numarası olmamalı."),
    ).toBeInTheDocument();
    expect(onGonder).not.toHaveBeenCalled();
  });

  it("MEB programına dönünce hatalar temizlenir, geri gelince konu durur", () => {
    kur();
    yaz("ab");
    kaydet();
    fireEvent.click(screen.getByRole("button", { name: "MEB programından seç" }));
    expect(screen.queryByText("Konuyu yazın (en az 3 karakter).")).toBeNull();
    expect(screen.getByText("Ünite / tema")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Kendi konumu girmek istiyorum" }));
    expect(screen.getByLabelText("Konu")).toHaveValue("ab");
  });

  it("örneğe tıklanınca MEB moduna döner ve MEB dersini gönderir", () => {
    const onGonder = kur(true);
    const ornek = ORNEKLER[0];
    if (!ornek) throw new Error("örnek yok");
    fireEvent.click(
      screen.getByRole("button", { name: `${ornek.sinif}. sınıf ${ornek.ders}: ${ornek.tema.ad}` }),
    );
    kaydet();
    expect(onGonder).toHaveBeenCalledWith({
      sinif: ornek.sinif,
      dersKodu: ornek.dersKodu,
      ders: ornek.ders,
      temaId: ornek.tema.id,
      konu: ornek.tema.ad,
    });
  });
});
