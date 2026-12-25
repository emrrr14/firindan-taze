import { Clock, KeyRound, Lightbulb, NotebookPen } from "lucide-react";
import type { ReactNode } from "react";

import { SlaytYuzu } from "@/components/plan/SlaytYuzu";
import { cevapAnahtari } from "@/lib/cizim-hesap";
import { slaytAl, slaytSirasi } from "@/lib/plan-blocks";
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
function SlaytIcerigi({ slayt, sira, toplam }: { slayt: Slayt; sira: number; toplam: number }) {
  const { cizim, cevapsiz } = slaytDuzeni(slayt, sira);
  const cevap = cizim && cevapsiz ? cevapAnahtari(cizim) : null;
  return (
    <div className="slayt-ve-notlar grid gap-x-6 gap-y-4 min-[720px]:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
      <SlaytYuzu
        slayt={slayt}
        sira={sira}
        toplam={toplam}
        className="overflow-hidden rounded-control border border-cizgi"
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
            {cevap}
          </Not>
        ) : null}
        <Not simge={<Lightbulb strokeWidth={1.75} aria-hidden />} ad="Görsel önerisi">
          {slayt.gorsel}
        </Not>
      </dl>
    </div>
  );
}

/** Read-only view of one block's content. */
export function BlokIcerigi({ plan, id }: { plan: Plan; id: BlokId }) {
  const slayt = slaytAl(plan, id);
  if (slayt) {
    return <SlaytIcerigi slayt={slayt} sira={slaytSirasi(id) ?? 0} toplam={plan.slaytlar.length} />;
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
