import { createServerFn } from "@tanstack/react-start";

import { dersPlaniUret } from "./ders-plani.server";
import { DersPlaniIstekSema } from "./plan-schema";

export const dersPlani = createServerFn({ method: "POST" })
  .inputValidator((d) => DersPlaniIstekSema.parse(d))
  .handler(async ({ data }) => dersPlaniUret(data));
