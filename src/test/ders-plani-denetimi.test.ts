import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  cizimsiz,
  dersPlaniUret,
  sistemIstemi,
  serbestSistemIstemi,
} from "@/lib/ders-plani.server";
import type { DersPlaniIstek, Plan } from "@/lib/plan-schema";
import { FEN_KONUSU, MATEMATIK_KONUSU, fenPlani, matematikPlani } from "./ornek-plan";

// The model is simulated: these tests cover what the server does with its answers.
const { cagri } = vi.hoisted(() => ({ cagri: vi.fn() }));
vi.mock("@lovable.dev/ai-gateway", () => {
  class GatewayError extends Error {
    code = "bad_request";
    constructor(public httpStatus: number) {
      super("x");
    }
  }
  return { GatewayError, streamResponse: cagri };
});

function akis(veri: unknown) {
  return (async function* () {
    yield { type: "response.output_text.delta", delta: JSON.stringify(veri) };
    yield { type: "response.completed" };
  })();
}
const istek: DersPlaniIstek = { sinif: 7, konu: MATEMATIK_KONUSU, sure: 40 };
const tam = (plan: Plan) => ({
  durum: "tamam",
  plan: { ...plan, slaytlar: plan.slaytlar.map((s) => ({ ...s, cizim: s.cizim ?? null })) },
});
const cikissiz = (): Plan => {
  const p = matematikPlani();
  p.slaytlar[4] = { ...p.slaytlar[4]!, maddeler: ["Bir cümle.", "İkinci cümle."] };
  return p;
};
async function uret(i = istek) {
  const s = await dersPlaniUret(i);
  if (!s.ok || s.tur !== "plan") throw new Error("plan bekleniyordu");
  return s.plan;
}

describe("ders planı: model ile öğretmen arasındaki denetim", () => {
  beforeEach(() => {
    cagri.mockReset();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("sorunsuz plan tek istekle gelir", async () => {
    cagri.mockResolvedValueOnce(akis(tam(matematikPlani())));
    expect((await uret()).slaytlar[2]?.cizim?.tur).toBe("sayi_dagilimi");
    expect(cagri).toHaveBeenCalledTimes(1);
  });

  it("çıkış sorusu yoksa yalnızca 5. slayt bir kez istenir; diğer bölümler aynı kalır", async () => {
    cagri.mockResolvedValueOnce(akis(tam(cikissiz())));
    cagri.mockResolvedValueOnce(
      akis({
        durum: "tamam",
        slayt: { ...matematikPlani().slaytlar[4], maddeler: ["Özet.", "Ne öğrendin?"], sureDk: 3 },
      }),
    );
    const plan = await uret();
    expect(cagri).toHaveBeenCalledTimes(2);
    expect(cagri.mock.calls[1]?.[0].input[0].content).toContain("5. slayt");
    expect(cagri.mock.calls[1]?.[0].input[0].content).toContain("çıkış sorusu");
    expect(plan.slaytlar[4]?.maddeler[1]).toBe("Ne öğrendin?");
    expect(plan.slaytlar[4]?.sureDk).toBe(8);
    // A new plan leaves "no drawing" out instead of writing null (null is the old, ambiguous form).
    const yalin = (l: Plan["slaytlar"]) =>
      l.map(({ cizim, ...s }) => (cizim ? { ...s, cizim } : s));
    expect(plan.slaytlar.slice(0, 4)).toEqual(yalin(matematikPlani().slaytlar.slice(0, 4)));
  });

  it("düzeltme işe yaramazsa döngüye girmez: iki istek, ilk plan durur", async () => {
    cagri.mockImplementation(async (g: { text: { format: { name: string } } }) =>
      akis(
        g.text.format.name.includes("bolumu")
          ? { durum: "tamam", slayt: { ...cikissiz().slaytlar[4], baslik: "Yeni", cizim: null } }
          : tam(cikissiz()),
      ),
    );
    expect((await uret()).slaytlar[4]?.baslik).toBe("Özet");
    expect(cagri).toHaveBeenCalledTimes(2);
  });

  it("düzeltme isteği hata verirse plan yine gelir", async () => {
    cagri.mockResolvedValueOnce(akis(tam(cikissiz())));
    cagri.mockRejectedValueOnce(new Error("ağ"));
    expect((await uret()).slaytlar).toHaveLength(5);
  });

  it("bozuk çizim planı düşürmez", async () => {
    const t = tam(fenPlani());
    const bozuk = {
      ...t,
      plan: { ...t.plan, slaytlar: t.plan.slaytlar.map((s) => ({ ...s, cizim: { tur: "3d" } })) },
    };
    cagri.mockResolvedValueOnce(akis(bozuk));
    const plan = await uret({ ...istek, konu: FEN_KONUSU });
    expect(plan.slaytlar.every((s) => !("cizim" in s))).toBe(true);
  });

  it("sağlayıcı büyük şemayı kabul etmezse çizimsiz şemayla yeniden ister", async () => {
    const { GatewayError } = await import("@lovable.dev/ai-gateway");
    cagri.mockRejectedValueOnce(new (GatewayError as unknown as new (n: number) => Error)(400));
    cagri.mockResolvedValueOnce(akis(tam(matematikPlani())));
    await uret();
    const semalar = cagri.mock.calls.map((c) => JSON.stringify(c[0].text.format.schema));
    expect(semalar[0]).toContain("sayi_dagilimi");
    expect(semalar[1]).not.toContain("sayi_dagilimi");
  });

  it("çizimsiz şema strict kalır", () => {
    expect(
      cizimsiz({ type: "object", properties: { a: {}, cizim: {} }, required: ["a", "cizim"] }),
    ).toEqual({ type: "object", properties: { a: {} }, required: ["a"] });
  });

  it("istemler çizim, açık tanım ve birim kurallarını taşır", () => {
    const m = serbestSistemIstemi(7, MATEMATIK_KONUSU, 40);
    expect(m).toContain("sayi_dagilimi");
    expect(m).toContain("toplamının sayı adedine bölünmesiyle");
    expect(m).toContain("ders boyunca değişmesin");
    expect(typeof sistemIstemi).toBe("function");
  });
});
