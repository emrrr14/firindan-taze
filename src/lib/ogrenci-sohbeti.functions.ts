import { createServerFn } from "@tanstack/react-start";

import { sohbetYanitla } from "./ogrenci-sohbeti.server";
import { SohbetIstekSema } from "./sohbet-schema";

export const ogrenciSohbeti = createServerFn({ method: "POST" })
  .inputValidator((d) => SohbetIstekSema.parse(d))
  .handler(async ({ data }) => sohbetYanitla(data));
