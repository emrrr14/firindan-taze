import { Image } from "lucide-react";

import { slaytAl } from "@/lib/plan-blocks";
import type { BlokId, Plan } from "@/lib/plan-schema";

/** Read-only view of one block's content. */
export function BlokIcerigi({ plan, id }: { plan: Plan; id: BlokId }) {
  const slayt = slaytAl(plan, id);
  if (slayt) {
    return (
      <>
        <ul className="list-disc space-y-1 pl-5">
          {slayt.maddeler.map((m, i) => (
            <li key={i}>{m}</li>
          ))}
        </ul>
        <div className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-control border border-dashed border-ikincil bg-beyaz p-3">
          <Image className="mt-0.5 size-5 text-ikincil" strokeWidth={1.75} aria-hidden />
          <p className="min-w-0 text-[15px]">
            <span className="block font-medium text-ikincil">Görsel önerisi</span>
            {slayt.gorsel}
          </p>
        </div>
        {slayt.sureDk ? (
          <p className="mt-3 text-[15px]">
            <span className="font-medium text-ikincil">Süre: </span>
            {slayt.sureDk} dk
          </p>
        ) : null}
        {slayt.ogretmenNotu ? (
          <p className={slayt.sureDk ? "mt-1 text-[15px]" : "mt-3 text-[15px]"}>
            <span className="font-medium text-ikincil">Öğretmen notu: </span>
            {slayt.ogretmenNotu}
          </p>
        ) : null}
      </>
    );
  }
  if (id === "hedefler") {
    return (
      <ol className="list-decimal space-y-1 pl-5">
        {plan.hedefler.map((h, i) => (
          <li key={i}>{h}</li>
        ))}
      </ol>
    );
  }
  if (id === "kavramlar") {
    return (
      <dl className="space-y-2">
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
      <ol className="list-decimal space-y-3 pl-5">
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
      <p>{plan.yanilgi.yanilgi}</p>
      <p className="mt-2">
        <span className="font-medium">Nasıl ele alınır: </span>
        {plan.yanilgi.cozum}
      </p>
    </>
  );
}
