import { createServerFn } from "@tanstack/react-start";

import { kompozisyonDegerlendir } from "./kompozisyon.server";
import { KompozisyonIstekSema } from "./kompozisyon-schema";

export const kompozisyon = createServerFn({ method: "POST" })
  .inputValidator((d) => KompozisyonIstekSema.parse(d))
  .handler(async ({ data }) => kompozisyonDegerlendir(data));
