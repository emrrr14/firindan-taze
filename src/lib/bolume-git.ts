/** Scrolls to a part of the page; jumps instead when the system asks for less motion. */
export function bolumeGit(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const sade = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ block: "start", behavior: sade ? "auto" : "smooth" });
}
