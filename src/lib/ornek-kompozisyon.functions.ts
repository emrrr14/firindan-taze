import { createServerFn } from "@tanstack/react-start";

import { OrnekIstekSema } from "./kompozisyon-schema";
import { ornekKompozisyonUret } from "./ornek-kompozisyon.server";

export const ornekKompozisyon = createServerFn({ method: "POST" })
  .inputValidator((d) => OrnekIstekSema.parse(d))
  .handler(async ({ data }) => ornekKompozisyonUret(data));
