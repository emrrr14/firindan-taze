/** Slide minutes as they are and as proposed, side by side, before anything is applied. */
export function SureTablosu({
  basliklar,
  simdi,
  oneri,
  ekSuresi,
}: {
  basliklar: string[];
  simdi: number[];
  oneri: number[];
  /** Minutes of the reinforcement activities, the same in both columns. */
  ekSuresi: number;
}) {
  const topla = (d: number[]) => d.reduce((t, s) => t + s, 0);
  return (
    <table className="w-full border-collapse text-left text-[15px]">
      <thead>
        <tr className="border-b border-cizgi text-ikincil">
          <th scope="col" className="py-1.5 pr-3 font-medium">
            Bölüm
          </th>
          <th scope="col" className="w-[4.5rem] py-1.5 pr-3 text-right font-medium">
            Şimdi
          </th>
          <th scope="col" className="w-[4.5rem] py-1.5 text-right font-medium">
            Öneri
          </th>
        </tr>
      </thead>
      <tbody>
        {basliklar.map((b, i) => {
          const degisti = simdi[i] !== oneri[i];
          return (
            <tr key={i} className="border-b border-cizgi">
              <th scope="row" className="break-words py-1.5 pr-3 font-normal">
                {i + 1}. slayt: {b}
              </th>
              <td className="py-1.5 pr-3 text-right tabular-nums">{simdi[i]} dk</td>
              <td
                className={
                  degisti
                    ? "py-1.5 text-right font-medium tabular-nums"
                    : "py-1.5 text-right tabular-nums"
                }
              >
                {oneri[i]} dk
              </td>
            </tr>
          );
        })}
        {ekSuresi > 0 ? (
          <tr className="border-b border-cizgi">
            <th scope="row" className="py-1.5 pr-3 font-normal">
              Pekiştirme etkinliği
            </th>
            <td className="py-1.5 pr-3 text-right tabular-nums">{ekSuresi} dk</td>
            <td className="py-1.5 text-right tabular-nums">{ekSuresi} dk</td>
          </tr>
        ) : null}
      </tbody>
      <tfoot>
        <tr>
          <th scope="row" className="py-1.5 pr-3 font-medium">
            Toplam
          </th>
          <td className="py-1.5 pr-3 text-right font-medium tabular-nums">
            {topla(simdi) + ekSuresi} dk
          </td>
          <td className="py-1.5 text-right font-medium tabular-nums">
            {topla(oneri) + ekSuresi} dk
          </td>
        </tr>
      </tfoot>
    </table>
  );
}
