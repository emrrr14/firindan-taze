import { Check, Pencil, SpellCheck, TriangleAlert } from "lucide-react";

import type { YorumTuru } from "@/lib/kompozisyon-schema";

export const TUR_ADI: Record<YorumTuru, string> = {
  guclu: "Güçlü",
  gelistir: "Geliştir",
  yanilgi: "Kavram yanılgısı",
  yazim: "Yazım",
};

/** How each kind of comment looks: always a colour, a symbol and a word together. */
export const TUR_GORUNUMU = {
  guclu: { Simge: Check, rozet: "bg-fistik-acik text-fistik", isaret: "bg-fistik-acik" },
  gelistir: {
    Simge: Pencil,
    rozet: "bg-tereyagi text-karamel",
    isaret: "bg-tereyagi underline decoration-karamel decoration-2 underline-offset-4",
  },
  yanilgi: {
    Simge: TriangleAlert,
    rozet: "bg-tugla-acik text-tugla",
    isaret:
      "bg-tugla-acik underline decoration-tugla decoration-wavy decoration-1 underline-offset-4",
  },
  yazim: {
    Simge: SpellCheck,
    rozet: "bg-cini-acik text-kabuk",
    isaret:
      "bg-cini-acik underline decoration-kabuk decoration-dotted decoration-2 underline-offset-4",
  },
} as const;
