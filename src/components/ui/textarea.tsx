import * as React from "react";

import { cn } from "@/lib/utils";

const Textarea = React.forwardRef<HTMLTextAreaElement, React.ComponentProps<"textarea">>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        className={cn(
          "flex min-h-11 w-full rounded-control border border-cizgi bg-beyaz px-3 py-2 text-base leading-[1.5] text-kabuk placeholder:text-ikincil disabled:cursor-not-allowed disabled:bg-hamur aria-invalid:border-tugla",
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Textarea.displayName = "Textarea";

export { Textarea };
