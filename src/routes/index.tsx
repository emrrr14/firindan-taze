import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useState } from "react";

import { DersFormu } from "@/components/DersFormu";
import { RehberGorseli } from "@/components/RehberGorseli";
import { Tepsi, type TepsiYolu } from "@/components/Tepsi";
import { Button } from "@/components/ui/button";
import { useGorunum } from "@/lib/gorunum";
import { dersAnahtari, dersSatiri, serbestMi, useDers } from "@/lib/lesson-context";
import { bolumSayisi, ilerlemeMetni, onayliSayisi } from "@/lib/plan-blocks";
import { gorunenPlan, planAc, planinDersi, sonPlanlar, type PlanKaydi } from "@/lib/plan-kayit";
import type { Poz } from "@/lib/rehber";
import { sureEtiketi, sureOzeti } from "@/lib/sure";
import { useIlkSelam, useRehber } from "@/lib/use-rehber";
import { planlariDegistir, usePlanlar } from "@/lib/use-planlar";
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
  "break-words font-display text-[clamp(32px,3.6vw,44px)] font-bold leading-[1.12]";

const VAAT =
  "Dersi hazırlayın. Öğrencinin nerede zorlandığını görün. Bir sonraki dersi buna göre şekillendirin.";

/** The guide gets ready for the tool under the pointer: it writes, listens or reads. */
const ARAC_POZU: Record<TepsiYolu, Poz> = {
  "/hazirla": "dusun",
  "/sor": "selam",
  "/degerlendir": "incele",
};

/** How far a saved plan has come, with the way back into it. */
function PlanaDevam({
  plan,
  baslik,
  eylem = "Plana devam et",
  onAc,
}: {
  plan: PlanKaydi;
  baslik: string;
  eylem?: string;
  onAc: () => void;
}) {
  const sayi = onayliSayisi(plan.onay, plan.ekler);
  const toplam = bolumSayisi(plan.ekler);
  return (
    <section
      aria-label={baslik}
      className="belir w-full rounded-card border border-cizgi bg-beyaz p-5 min-[800px]:max-w-[380px]"
    >
      <h2 className="text-[20px]">{baslik}</h2>
      <p className="mt-1 break-words text-[16px]">{plan.ad}</p>
      <p className="mt-1 text-[15px] text-ikincil">
        {sureEtiketi(sureOzeti(plan.plan, plan.ekler, plan.girdi.sure))} ·{" "}
        {ilerlemeMetni(plan.onay, plan.ekler)}
      </p>
      <div aria-hidden="true" className="mt-3 h-2 overflow-hidden rounded-full bg-cizgi">
        <div
          className="h-full rounded-full bg-bal"
          style={{ width: `${(sayi / toplam) * 100}%` }}
        />
      </div>
      <Button className="mt-4 w-full" onClick={onAc}>
        {eylem}
        <ArrowRight strokeWidth={1.75} aria-hidden />
      </Button>
    </section>
  );
}

function AnaSayfa() {
  const { ders, hazir, oncekiDers, dersiAyarla, duzenleAyarla } = useDers();
  const meb = ders && !serbestMi(ders) ? ders : null;
  const bilgi = useProgramBilgisi(meb?.sinif, meb?.temaId, meb?.ciktiKodu);
  const odak = meb?.ciktiKodu ? (bilgi?.odak ?? null) : null;
  const { gorunum } = useGorunum();
  const { okundu, depo } = usePlanlar();
  const git = useNavigate();
  const { gorunur: rehberVar } = useRehber();
  const selam = useIlkSelam(hazir && rehberVar && gorunum === "ogretmen");
  const [uzerinde, setUzerinde] = useState<TepsiYolu | null>(null);
  const poz: Poz = uzerinde ? ARAC_POZU[uzerinde] : selam ? "selam" : "dusun";

  /** Opens a saved plan on the plan page, with its lesson in the strip. */
  function planaGit(p: PlanKaydi) {
    planlariDegistir((d) => planAc(d, p.id));
    const planDersi = planinDersi(p.girdi);
    if (planDersi && (!ders || dersAnahtari(planDersi) !== dersAnahtari(ders))) {
      dersiAyarla(planDersi);
    }
    void git({ to: "/hazirla" });
  }

  if (gorunum === "ogrenci") {
    // The student preview: the lesson and the one tool a student uses.
    return (
      <div
        className={`mx-auto flex w-full max-w-[640px] flex-col items-center py-2 text-center sm:py-8 ${
          hazir ? "" : "invisible"
        }`}
      >
        <RehberGorseli poz="selam" className="mb-4 w-28 sm:w-40" />
        <p className="text-[15px] font-medium text-baglanti">Bugünün dersi</p>
        {ders ? (
          <>
            <h1 className={`mt-1 w-full text-balance ${BASLIK_SINIFI}`}>{ders.konu}</h1>
            <p className="mt-2 font-display text-[20px] font-medium leading-snug text-ikincil">
              {ders.sinif}. sınıf{meb ? ` ${meb.ders}` : ""}
            </p>
            <p className="mt-4 max-w-[46ch] text-pretty">
              Takıldığın yeri sor. Düşünme ortağın cevabı söylemez; ipuçlarıyla senin bulmana yardım
              eder.
            </p>
            <Button asChild className="mt-7 min-h-12 px-7 text-[18px] max-sm:w-full">
              <Link to="/sor">
                Soru sormaya başla
                <ArrowRight strokeWidth={1.75} aria-hidden />
              </Link>
            </Button>
          </>
        ) : (
          <>
            <h1 className={`mt-1 ${BASLIK_SINIFI}`}>Ders bekleniyor</h1>
            <p className="mt-4 max-w-[46ch]">Öğretmenin bir ders seçince burada görünür.</p>
          </>
        )}
      </div>
    );
  }

  const dersinPlani = ders && okundu ? gorunenPlan(depo, dersAnahtari(ders)) : null;
  // The plans other than the one offered above, newest first.
  const digerleri = okundu ? sonPlanlar(depo).filter((p) => p.id !== dersinPlani?.id) : [];
  const sonuncu = !dersinPlani ? digerleri[0] : undefined;
  const liste = (sonuncu ? digerleri.slice(1) : digerleri).slice(0, 3);

  const digerPlanlar =
    liste.length > 0 ? (
      <section aria-labelledby="diger-planlar" className="mt-8 max-w-[760px]">
        <h2 id="diger-planlar" className="text-[20px]">
          Diğer planlarınız
        </h2>
        <ul className="mt-2 divide-y divide-cizgi border-y border-cizgi">
          {liste.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => planaGit(p)}
                className="group grid min-h-14 w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-1 py-2 text-left transition-colors hover:bg-beyaz"
              >
                <span className="min-w-0">
                  <span className="block break-words font-medium">{p.ad}</span>
                  <span className="block text-[15px] text-ikincil">
                    {sureEtiketi(sureOzeti(p.plan, p.ekler, p.girdi.sure))} ·{" "}
                    {ilerlemeMetni(p.onay, p.ekler)}
                  </span>
                </span>
                <ArrowRight className="size-5 text-baglanti" strokeWidth={1.75} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </section>
    ) : null;

  if (hazir && !ders) {
    return (
      <div>
        {/* The guide sits on the tray's rim: under the promise on a phone, beside it on a desk. */}
        <div className="ana-bos">
          <div className="ana-bos-baslik min-w-0">
            <h1 className={BASLIK_SINIFI}>Bugün hangi dersi pişiriyoruz?</h1>
            <p className="mt-3 max-w-[60ch]">{VAAT}</p>
            {oncekiDers ? (
              <Button
                variant="outline"
                className="mt-4 h-auto min-h-11 max-w-full whitespace-normal text-left"
                onClick={() => dersiAyarla(oncekiDers)}
              >
                <span className="min-w-0 break-words">
                  Son dersle devam et: {dersSatiri(oncekiDers)}
                </span>
                <ArrowRight strokeWidth={1.75} aria-hidden />
              </Button>
            ) : null}
          </div>
          {rehberVar ? (
            <div className="ana-bos-rehber rehber-rafta">
              <RehberGorseli poz={poz} golge={false} className="w-24 min-[1000px]:w-[156px]" />
              {selam ? (
                <p className="belir rehber-balonu">Bugün hangi konuyu birlikte ele alalım?</p>
              ) : null}
            </div>
          ) : null}
          <div className="ana-bos-form min-w-0">
            <DersFormu
              baslangic={null}
              dugmeMetni="Dersi tepsiye koy"
              ornekleriGoster
              onGonder={dersiAyarla}
            />
          </div>
          <div className="ana-bos-tepsi min-w-0">
            <Tepsi ders={null} hazir />
            {sonuncu ? (
              <div className="mt-6">
                <PlanaDevam
                  plan={sonuncu}
                  baslik="Son çalıştığınız ders"
                  eylem="Son planı aç"
                  onAc={() => planaGit(sonuncu)}
                />
              </div>
            ) : null}
          </div>
        </div>
        {digerPlanlar}
      </div>
    );
  }

  return (
    <div>
      {/* Hidden, at full size, until the saved lesson has been read: nothing jumps. */}
      <div
        className={`ana-dolu ${rehberVar ? "ana-dolu-rehberli" : ""} ${
          hazir ? "" : "invisible min-h-[230px]"
        }`}
      >
        {ders ? (
          <>
            <div className="ana-dolu-metin min-w-0">
              <h1 className={BASLIK_SINIFI}>{ders.konu}</h1>
              <p className="mt-2 font-display text-[22px] font-medium leading-snug">
                {ders.sinif}. sınıf{meb ? ` ${meb.ders}` : ""}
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
              <p className="mt-4 max-w-[60ch]">{VAAT}</p>
              <div className="mt-5 flex flex-wrap gap-3">
                {dersinPlani ? null : (
                  <Button asChild>
                    <Link to="/hazirla">
                      Ders planını hazırla
                      <ArrowRight strokeWidth={1.75} aria-hidden />
                    </Link>
                  </Button>
                )}
                <Button variant="outline" onClick={() => duzenleAyarla(true)}>
                  Dersi değiştir
                </Button>
              </div>
            </div>
            {dersinPlani ? (
              <PlanaDevam
                plan={dersinPlani}
                baslik="Kaldığınız yerden devam edin"
                onAc={() => planaGit(dersinPlani)}
              />
            ) : sonuncu ? (
              <PlanaDevam
                plan={sonuncu}
                baslik="Son çalıştığınız ders"
                eylem="Son planı aç"
                onAc={() => planaGit(sonuncu)}
              />
            ) : null}
            {rehberVar ? (
              <div className="ana-dolu-rehber rehber-rafta">
                <RehberGorseli poz={poz} golge={false} className="w-24 min-[800px]:w-[148px]" />
              </div>
            ) : null}
          </>
        ) : null}
      </div>
      <div className={rehberVar ? undefined : "mt-8"}>
        <Tepsi ders={hazir ? ders : null} hazir={hazir} onUzerinde={setUzerinde} />
      </div>
      {digerPlanlar}
    </div>
  );
}
