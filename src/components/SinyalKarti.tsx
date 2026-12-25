import type { ReactNode } from "react";

/**
 * A misconception seen in a student's work, worded for the teacher, with a short activity.
 * AI output: shown as a draft. The student's own words are never part of it.
 */
export function SinyalKarti({
  yanilgi,
  etkinlik,
  ust,
  children,
}: {
  yanilgi: string;
  etkinlik: string;
  /** The line above the card's text: where the signal came from and when. */
  ust?: ReactNode;
  /** The card's actions, or what happened to it. */
  children: ReactNode;
}) {
  return (
    <div className="rounded-card border border-dashed border-karamel bg-hamur p-4">
      {ust ? <p className="mb-2 text-[15px] text-ikincil">{ust}</p> : null}
      <dl className="flex max-w-[70ch] flex-col gap-2">
        <div>
          <dt className="font-medium">Tespit edilen kavram yanılgısı</dt>
          <dd className="break-words">{yanilgi}</dd>
        </div>
        <div>
          <dt className="font-medium">Önerilen etkinlik (5 dk)</dt>
          <dd className="break-words">{etkinlik}</dd>
        </div>
      </dl>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">{children}</div>
    </div>
  );
}
