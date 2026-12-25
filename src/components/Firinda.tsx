import { Kabuk } from "@/components/Kabuk";
import { cn } from "@/lib/utils";

/** Loading state: three shells rising one after another. */
export function Firinda({ className }: { className?: string }) {
  return (
    <div role="status" className={cn("flex items-center gap-3 text-kabuk", className)}>
      <span className="flex items-end gap-1 pt-2" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <Kabuk
            key={i}
            dolu
            sirtRengi="var(--karamel)"
            className="size-6 animate-kabar text-bal"
            style={{ animationDelay: `${i * 0.18}s` }}
          />
        ))}
      </span>
      <span>Fırında…</span>
    </div>
  );
}
