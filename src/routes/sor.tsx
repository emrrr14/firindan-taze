import { createFileRoute } from "@tanstack/react-router";

import { BosArac } from "@/components/BosArac";

const BASLIK = "Öğrenci sohbeti | Fırından Taze";
const ACIKLAMA = "Öğrenci sorar; cevap yerine ipucu alır.";

export const Route = createFileRoute("/sor")({
  head: () => ({
    meta: [
      { title: BASLIK },
      { name: "description", content: ACIKLAMA },
      { property: "og:title", content: BASLIK },
      { property: "og:description", content: ACIKLAMA },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SorSayfasi,
});

function SorSayfasi() {
  return <BosArac baslik="Öğrenci sohbeti" kimIcin="Öğrenci için" />;
}
