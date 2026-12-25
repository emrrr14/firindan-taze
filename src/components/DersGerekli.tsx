import { DersFormu } from "@/components/DersFormu";
import { useDers } from "@/lib/lesson-context";

/** Shown by a tool when no lesson is on the tray yet: the home page's two fields, inline. */
export function DersGerekli() {
  const { dersiAyarla } = useDers();
  return (
    <div className="mt-6 rounded-card border border-cizgi bg-beyaz p-4 sm:p-6">
      <p className="mb-4">Başlamak için sınıfı ve konuyu seçin.</p>
      <DersFormu baslangic={null} dugmeMetni="Dersi tepsiye koy" onGonder={dersiAyarla} />
    </div>
  );
}
