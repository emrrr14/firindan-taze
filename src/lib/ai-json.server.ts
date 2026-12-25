import { GatewayError, streamResponse } from "@lovable.dev/ai-gateway";

import { METIN_MODELI, PLAN_MODELI } from "./ai-model.server";
import type { HataKodu, Sonuc } from "./hatalar";
import { yabanciYaziVar } from "./yazi-denetimi";

export type JsonSema = Record<string, unknown>;
export type Ileti = { role: "user" | "assistant"; content: string };

async function modelCagir(
  sistem: string,
  girdi: Ileti[],
  ad: string,
  sema: JsonSema,
  hizli: boolean,
): Promise<unknown> {
  const ortak = {
    instructions: sistem,
    input: girdi.map((m) =>
      m.role === "assistant"
        ? {
            role: "assistant" as const,
            content: [{ type: "output_text" as const, text: m.content }],
          }
        : { role: "user" as const, content: m.content },
    ),
    text: { format: { type: "json_schema" as const, name: ad, schema: sema, strict: true } },
  };
  const akis = hizli
    ? await streamResponse({
        ...ortak,
        model: PLAN_MODELI,
        // Seen on the live site: with "low" a plan was not ready 5 s after the request (three
        // runs); with "none" it was (two runs). The quality gain did not justify the wait.
        reasoning: { effort: "none" },
        text: { ...ortak.text, verbosity: "low" },
      })
    : await streamResponse({
        ...ortak,
        model: METIN_MODELI,
        reasoning: { effort: "low" },
      });

  let metin = "";
  let tamamlandi = false;
  for await (const olay of akis) {
    if (olay.type === "response.output_text.delta") metin += olay.delta;
    else if (olay.type === "response.completed") tamamlandi = true;
  }
  if (!tamamlandi) return null;
  try {
    return JSON.parse(metin) as unknown;
  } catch {
    return null;
  }
}

function hataKodu(e: GatewayError): HataKodu {
  if (e.code === "rate_limited") return "limit";
  if (e.code === "timeout") return "timeout";
  if (e.code === "network_error") return "network";
  return "hata";
}

/** True when the provider refused or filtered the content. */
function icerikReddi(e: GatewayError): boolean {
  const iz = `${e.remote?.code ?? ""} ${e.remote?.type ?? ""}`;
  return /content_filter|refusal|moderation|safety/i.test(iz);
}

/**
 * Ask the model for strict-schema JSON and validate it. One automatic retry when the
 * JSON does not pass validation, then the typed error "invalid". An answer with a word in
 * another alphabet (a model slip) counts as not valid, unless the request itself had one.
 * A content refusal is also retried once, then reported with `reddedildi`.
 */
export async function jsonIste<T>(o: {
  /** Short tool name for logs. */
  etiket: string;
  sistem: string;
  girdi: Ileti[];
  ad: string;
  sema: JsonSema;
  /** A plainer schema to fall back to if the provider does not accept the first one. */
  yedekSema?: JsonSema;
  /** The fast model without reasoning: lesson plans and sample essays. Chat and evaluation never. */
  hizli?: boolean;
  /** How many times the model may be asked: 2 unless the call is itself a correction. */
  denemeSayisi?: 1 | 2;
  dogrula: (ham: unknown) => T | null;
}): Promise<Sonuc<T>> {
  const girdideYabanciYazi = yabanciYaziVar([o.sistem, o.girdi]);
  const enCok = o.denemeSayisi ?? 2;
  let sema = o.sema;
  for (let deneme = 0; deneme < enCok; deneme++) {
    try {
      const ham = await modelCagir(o.sistem, o.girdi, o.ad, sema, o.hizli === true);
      if (!girdideYabanciYazi && yabanciYaziVar(ham)) {
        console.error(`${o.etiket}: answer had a word in another alphabet; asking again`);
        continue;
      }
      const veri = o.dogrula(ham);
      if (veri !== null) return { ok: true, veri };
    } catch (e) {
      // Log only the error kind: never the user's text or the model's output.
      if (e instanceof GatewayError) {
        console.error(`${o.etiket} gateway error:`, e.name, e.code, e.httpStatus ?? "");
        if (e.httpStatus === 400 && !icerikReddi(e) && o.yedekSema && sema !== o.yedekSema) {
          sema = o.yedekSema;
          if (deneme + 1 < enCok) continue;
        }
        if (icerikReddi(e)) {
          if (deneme + 1 < enCok) continue;
          return { ok: false, hata: "hata", reddedildi: true };
        }
        return { ok: false, hata: hataKodu(e) };
      }
      console.error(`${o.etiket} error:`, e instanceof Error ? e.name : "unknown");
      return { ok: false, hata: "hata" };
    }
  }
  return { ok: false, hata: "invalid" };
}
