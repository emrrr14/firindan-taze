import { createFileRoute, Link } from "@tanstack/react-router";

import { DersFormu } from "@/components/DersFormu";
import { Tepsi } from "@/components/Tepsi";
import { Button } from "@/components/ui/button";
import { useGorunum } from "@/lib/gorunum";
import { serbestMi, useDers } from "@/lib/lesson-context";
import { useProgramBilgisi } from "@/lib/use-program";

const BASLIK = "Fırından Taze: aynı dersi paylaşan üç yapay zekâ aracı";
const ACIKLAMA =
  "Dersinizi planlayın, öğrencilerin sorularını keşfedin ve değerlendirme sonuçlarını bir sonraki dersinize taşıyın: üç araç aynı dersi paylaşır.";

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

const BASLIK_SINIFI =
  "break-words font-display text-[clamp(34px,4.4vw,54px)] font-bold leading-[1.08]";

function AnaSayfa() {
  const { ders, hazir, dersiAyarla, duzenleAyarla } = useDers();
  const meb = ders && !serbestMi(ders) ? ders : null;
  const bilgi = useProgramBilgisi(meb?.sinif, meb?.temaId, meb?.ciktiKodu);
  const odak = meb?.ciktiKodu ? (bilgi?.odak ?? null) : null;
  const { gorunum } = useGorunum();

  if (gorunum === "ogrenci") {
    // The student preview: the lesson and the one tool a student uses.
    return (
      <div className={hazir ? "max-w-[640px]" : "invisible max-w-[640px]"}>
        <p className="text-[15px] font-medium text-baglanti">Bugünün dersi</p>
        {ders ? (
          <>
            <h1 className={BASLIK_SINIFI}>
              {ders.sinif}. sınıf{meb ? ` ${meb.ders}` : ""}
            </h1>
            <p className="mt-2 break-words font-display text-[24px] font-medium leading-snug">
              {ders.konu}
            </p>
            <p className="mt-4 max-w-[60ch]">
              Takıldığın yeri sor. Düşünme ortağın cevabı söylemez; ipuçlarıyla senin bulmana yardım
              eder.
            </p>
            <Button asChild className="mt-6">
              <Link to="/sor">Soru sormaya başla</Link>
            </Button>
          </>
        ) : (
          <>
            <h1 className={BASLIK_SINIFI}>Ders bekleniyor</h1>
            <p className="mt-4 max-w-[60ch]">Öğretmenin bir ders seçince burada görünür.</p>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="grid gap-10 min-[900px]:grid-cols-[5fr_7fr] min-[900px]:items-center min-[900px]:gap-12">
      {/* Hidden, at full size, until the saved lesson has been read: nothing jumps. */}
      <div className={hazir ? "min-w-0" : "invisible min-w-0"}>
        {ders ? (
          <>
            <p className="text-[15px] font-medium text-baglanti">Tepside</p>
            <h1 className={BASLIK_SINIFI}>
              {ders.sinif}. sınıf{meb ? ` ${meb.ders}` : ""}
            </h1>
            <p className="mt-2 break-words font-display text-[24px] font-medium leading-snug">
              {ders.konu}
            </p>
            {meb?.ciktiKodu ? (
              <p className="mt-2 max-w-[70ch] text-[15px] text-ikincil">
                Öğrenme çıktısı: {meb.ciktiKodu}
                {odak ? ` ${odak.metin}` : ""}
              </p>
            ) : null}
            {meb ? null : (
              <p className="mt-2 max-w-[70ch] text-[15px] text-ikincil">
                Kendi konunuz; MEB programına bağlı değil.
              </p>
            )}
            <p className="mt-4 max-w-[70ch]">
              Üç araç da bu dersi biliyor. Öğrencilerin sohbette ve yazılarında takıldığı yerler
              ders planınıza öneri olarak döner. Yapay zekâ hamuru hazırlar; son söz sizde.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild>
                <Link to="/hazirla">Ders planına git</Link>
              </Button>
              <Button variant="secondary" onClick={() => duzenleAyarla(true)}>
                Dersi değiştir
              </Button>
            </div>
          </>
        ) : (
          <>
            <h1 className={BASLIK_SINIFI}>Bugün hangi dersi pişiriyoruz?</h1>
            <p className="mt-4 max-w-[70ch]">
              Dersinizi planlayın, öğrencilerin sorularını keşfedin ve değerlendirme sonuçlarını bir
              sonraki dersinize taşıyın. Sınıfı, dersi ve temayı bir kez seçin; üç araç da aynı
              dersle açılır.
            </p>
            <div className="mt-6">
              <DersFormu
                baslangic={null}
                dugmeMetni="Dersi tepsiye koy"
                ornekleriGoster
                onGonder={dersiAyarla}
              />
            </div>
          </>
        )}
      </div>
      <div className="min-w-0">
        <Tepsi ders={hazir ? ders : null} hazir={hazir} />
      </div>
    </div>
  );
}
