import { Clock, EyeOff, Image, KeyRound, NotebookPen, Ruler } from "lucide-react";
import type { ReactNode } from "react";

import { SlaytYuzu } from "@/components/plan/SlaytYuzu";
import { gorselAciklamasi, gorselDurumu } from "@/lib/gorsel-cozum";
import { cevapNotu, slaytAl, slaytSirasi } from "@/lib/plan-blocks";
import type { BlokId, Plan, Slayt } from "@/lib/plan-schema";
import { slaytDuzeni } from "@/lib/slayt-duzeni";

function Not({ simge, ad, children }: { simge: ReactNode; ad: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2.5">
      <dt className="contents">
        <span className="mt-0.5 text-ikincil [&_svg]:size-[18px]">{simge}</span>
        <span className="text-[15px] font-medium text-ikincil">{ad}</span>
      </dt>
      <dd className="col-start-2 break-words text-[16px]">{children}</dd>
    </div>
  );
}

/** A slide as the class will see it, with what only the teacher sees beside it. */
function SlaytIcerigi({
  slayt,
  sira,
  ders,
}: {
  slayt: Slayt;
  sira: number;
  ders: readonly Slayt[];
}) {
  const d = slaytDuzeni(slayt, sira, ders);
  const durum = gorselDurumu(slayt, sira, ders);
  const cevap = cevapNotu(slayt, sira, ders);
  const aciklama = d.cizimSigmadi
    ? d.cizimler.length > 0
      ? "Metin uzun olduğu için ikinci çizime yer kalmadı. Maddeleri kısaltınca geri gelir."
      : "Metin uzun olduğu için çizime yer kalmadı. Maddeleri kısaltınca çizim geri gelir."
    : gorselAciklamasi(slayt, sira, ders);
  return (
    <div className="slayt-ve-notlar grid gap-x-6 gap-y-4 min-[720px]:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
      <SlaytYuzu
        slayt={slayt}
        sira={sira}
        toplam={ders.length}
        ders={ders}
        className="self-start overflow-hidden rounded-control border border-cizgi"
      />
      <dl aria-label="Yalnızca öğretmen için" className="flex flex-col gap-3">
        {slayt.sureDk ? (
          <Not simge={<Clock strokeWidth={1.75} aria-hidden />} ad="Süre">
            {slayt.sureDk} dk
          </Not>
        ) : null}
        {slayt.ogretmenNotu ? (
          <Not simge={<NotebookPen strokeWidth={1.75} aria-hidden />} ad="Öğretmen notu">
            {slayt.ogretmenNotu}
          </Not>
        ) : null}
        {cevap ? (
          <Not simge={<KeyRound strokeWidth={1.75} aria-hidden />} ad="Cevap anahtarı (hesaplandı)">
            <span className="whitespace-pre-line">{cevap}</span>
          </Not>
        ) : null}
        {d.cevaplar.length > 0 ? (
          <Not simge={<EyeOff strokeWidth={1.75} aria-hidden />} ad="Slaytta gizli tutulan cevap">
            {d.cevaplar.join(" ")}
          </Not>
        ) : null}
        {d.kucukMetin && !d.cizimSigmadi ? (
          <Not simge={<Ruler strokeWidth={1.75} aria-hidden />} ad="Okunurluk">
            Bu slaytta metin uzun; yazı arka sıradan küçük kalabilir. Maddeleri kısaltın.
          </Not>
        ) : null}
        <Not simge={<Image strokeWidth={1.75} aria-hidden />} ad="Görsel">
          {durum ? (
            <span className="yazdirma-gizle block font-medium" data-gorsel-durumu={durum}>
              {d.cizimSigmadi ? "Kısmen uygulandı" : durum}
            </span>
          ) : null}
          {aciklama ? <span className="yazdirma-gizle block">{aciklama}</span> : null}
          <span className="block text-[15px] text-ikincil">Görsel önerisi: {slayt.gorsel}</span>
        </Not>
      </dl>
    </div>
  );
}

/** Read-only view of one block's content. */
export function BlokIcerigi({ plan, id }: { plan: Plan; id: BlokId }) {
  const slayt = slaytAl(plan, id);
  if (slayt) {
    return <SlaytIcerigi slayt={slayt} sira={slaytSirasi(id) ?? 0} ders={plan.slaytlar} />;
  }
  if (id === "hedefler") {
    return (
      <ol className="max-w-[75ch] list-decimal space-y-1.5 pl-5 text-[17px]">
        {plan.hedefler.map((h, i) => (
          <li key={i}>{h}</li>
        ))}
      </ol>
    );
  }
  if (id === "kavramlar") {
    return (
      <dl className="grid gap-x-8 gap-y-3 min-[720px]:grid-cols-2">
        {plan.kavramlar.map((k, i) => (
          <div key={i}>
            <dt className="font-medium">{k.terim}</dt>
            <dd>{k.tanim}</dd>
          </div>
        ))}
      </dl>
    );
  }
  if (id === "sorular") {
    return (
      <ol className="max-w-[75ch] list-decimal space-y-3 pl-5 text-[17px]">
        {plan.sorular.map((s, i) => (
          <li key={i}>
            {s.soru}
            <span className="mt-0.5 block text-[15px] text-ikincil">
              <span className="font-medium">Neyi düşündürür: </span>
              {s.dusundurur}
            </span>
          </li>
        ))}
      </ol>
    );
  }
  return (
    <>
      <p className="max-w-[75ch] text-[17px]">{plan.yanilgi.yanilgi}</p>
      <p className="mt-2 max-w-[75ch]">
        <span className="font-medium">Nasıl ele alınır: </span>
        {plan.yanilgi.cozum}
      </p>
    </>
  );
}
