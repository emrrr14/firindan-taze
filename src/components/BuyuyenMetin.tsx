import { useLayoutEffect, useRef } from "react";
import type { ComponentProps } from "react";

import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

/** A textarea that is always as tall as its text, so it never scrolls inside. */
export function BuyuyenMetin({ className, ...props }: ComponentProps<typeof Textarea>) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const olc = () => {
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight + 2}px`;
    };
    olc();
    window.addEventListener("resize", olc);
    return () => window.removeEventListener("resize", olc);
  }, [props.value]);

  return (
    <Textarea ref={ref} {...props} className={cn("resize-none overflow-hidden", className)} />
  );
}
