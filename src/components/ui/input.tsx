import * as React from "react";

import { cn } from "@/lib/utils";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex min-h-11 w-full rounded-control border border-cizgi bg-beyaz px-3 py-2 text-base text-kabuk placeholder:text-ikincil disabled:cursor-not-allowed disabled:bg-pasif aria-invalid:border-tugla",
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";

export { Input };
