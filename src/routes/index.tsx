import { createFileRoute, Link } from "@tanstack/react-router";

import { DersFormu } from "@/components/DersFormu";
import { Kabuk } from "@/components/Kabuk";
import { ISTASYONLAR } from "@/components/Kabuklu";
import { useDers } from "@/lib/lesson-context";

const BASLIK = "Fırından Taze: aynı dersi paylaşan üç yapay zekâ aracı";
const ACIKLAMA =
  "Sınıfı ve konuyu bir kez seçin; ders hazırlığı, öğrenci sohbeti ve kompozisyon değerlendirme aynı dersi kullansın.";

export const Route = createFileRoute("/")({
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
  component: AnaSayfa,
});

function AnaSayfa() {
  const { ders, hazir, dersiAyarla } = useDers();

  return (
    <div className="max-w-[760px]">
      <h1 className="text-[28px] md:text-[34px]">Bugün hangi dersi pişiriyoruz?</h1>
      <p className="mt-2 max-w-[70ch]">
        Sınıfı ve konuyu bir kez seçin; üç araç da aynı dersi kullanır.
      </p>

      <div className="mt-6 rounded-card border border-cizgi bg-beyaz p-4 sm:p-6">
        <DersFormu
          baslangic={ders}
          dugmeMetni="Dersi tepsiye koy"
          ornekleriGoster
          onGonder={dersiAyarla}
        />
      </div>

      {hazir && ders ? (
        <section aria-labelledby="istasyonlar" className="mt-10">
          <h2 id="istasyonlar" className="text-[22px]">
            {ders.sinif}. sınıf, {ders.konu} tepside
          </h2>
          <ul className="mt-4 grid gap-3">
            {ISTASYONLAR.map((i) => (
              <li key={i.yol}>
                <Link
                  to={i.yol}
                  className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 rounded-card border border-cizgi bg-beyaz p-4 transition-colors hover:bg-tereyagi sm:p-5"
                >
                  <Kabuk className="mt-1 size-7 text-karamel" />
                  <span className="min-w-0">
                    <span className="block font-display text-[20px] font-semibold text-cini">
                      {i.ad}
                    </span>
                    <span className="block">{i.cumle}</span>
                    <span className="block text-[15px] text-karamel">{i.kimIcin}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
