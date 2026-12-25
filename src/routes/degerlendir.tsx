import { createFileRoute } from "@tanstack/react-router";

import { BosArac } from "@/components/BosArac";

const BASLIK = "Kompozisyon değerlendirme | Fırından Taze";
const ACIKLAMA = "Kompozisyonu yapıştır, yapılandırılmış geri bildirim al.";

export const Route = createFileRoute("/degerlendir")({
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
  component: DegerlendirSayfasi,
});

function DegerlendirSayfasi() {
  return <BosArac baslik="Kompozisyon değerlendirme" kimIcin="Öğretmen için" />;
}
