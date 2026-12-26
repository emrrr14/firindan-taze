import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { DersSaglayici, useDers } from "@/lib/lesson-context";
import { temaBul } from "@/lib/mufredat";

const DERS_ANAHTARI = "firindan-taze:ders";
const bulunan = temaBul(7, "t429")!;
const kayitli = {
  sinif: 7,
  dersKodu: bulunan.liste.dersKodu,
  ders: bulunan.liste.ders,
  temaId: "t429",
  konu: bulunan.tema.ad,
};

/** Every value a page rendered with, so a moment without the lesson would show. */
let gorulen: (string | null)[] = [];

function Goster({ sayfa }: { sayfa: string }) {
  const { ders, hazir, oncekiDers, dersiAyarla } = useDers();
  if (hazir) gorulen.push(ders?.konu ?? null);
  return (
    <div>
      <p>{sayfa}</p>
      <p data-testid="ders">{hazir ? (ders?.konu ?? "yok") : "okunuyor"}</p>
      <p data-testid="onceki">{oncekiDers?.konu ?? "yok"}</p>
      {oncekiDers ? <button onClick={() => dersiAyarla(oncekiDers)}>Devam et</button> : null}
    </div>
  );
}

async function ac(yol: string) {
  gorulen = [];
  const kok = createRootRoute({
    component: () => (
      <DersSaglayici>
        <Outlet />
      </DersSaglayici>
    ),
  });
  const ana = createRoute({
    getParentRoute: () => kok,
    path: "/",
    component: () => <Goster sayfa="ana" />,
  });
  const hazirla = createRoute({
    getParentRoute: () => kok,
    path: "/hazirla",
    component: () => <Goster sayfa="hazirla" />,
  });
  const router = createRouter({
    routeTree: kok.addChildren([ana, hazirla]),
    history: createMemoryHistory({ initialEntries: [yol] }),
  });
  const cizim = render(<RouterProvider router={router as never} />);
  await screen.findByTestId("ders");
  return { ...cizim, git: (to: string) => act(() => router.navigate({ to } as never)) };
}

const ders = () => screen.getByTestId("ders").textContent;
const onceki = () => screen.getByTestId("onceki").textContent;

describe("Ana sayfanın karşılaması", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    window.localStorage.setItem(DERS_ANAHTARI, JSON.stringify(kayitli));
  });

  it("yeni girişte son ders açılmaz, devam seçeneği olarak sunulur ve silinmez", async () => {
    await ac("/");
    expect(ders()).toBe("yok");
    expect(onceki()).toBe(kayitli.konu);
    expect(JSON.parse(window.localStorage.getItem(DERS_ANAHTARI)!)).toEqual(kayitli);
  });

  it("devam et son dersi açar; aynı sekmede yenileyince ders kalır", async () => {
    const { unmount } = await ac("/");
    fireEvent.click(screen.getByText("Devam et"));
    expect(ders()).toBe(kayitli.konu);
    expect(onceki()).toBe("yok");
    unmount();
    await ac("/");
    expect(ders()).toBe(kayitli.konu);
  });

  it("araç sayfası doğrudan açılınca son ders ilk andan itibaren vardır", async () => {
    await ac("/hazirla");
    expect(ders()).toBe(kayitli.konu);
    expect(gorulen).not.toContain(null);
  });

  it("karşılamadan araca geçince ders gelir ve ana sayfaya dönünce kalır", async () => {
    const { git } = await ac("/");
    await git("/hazirla");
    expect(await screen.findByText("hazirla")).toBeTruthy();
    expect(ders()).toBe(kayitli.konu);
    await git("/");
    expect(await screen.findByText("ana")).toBeTruthy();
    expect(ders()).toBe(kayitli.konu);
  });

  it("kayıtlı ders yoksa sunulacak ders de yoktur", async () => {
    window.localStorage.clear();
    await ac("/");
    expect(ders()).toBe("yok");
    expect(onceki()).toBe("yok");
  });
});
