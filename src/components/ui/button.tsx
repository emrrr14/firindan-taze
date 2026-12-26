import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-control text-base font-medium cursor-pointer transition-colors disabled:pointer-events-none disabled:cursor-not-allowed disabled:border-cizgi disabled:bg-pasif disabled:text-ikincil [&_svg]:pointer-events-none [&_svg]:size-[18px] [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-cini text-beyaz hover:bg-cini-koyu",
        destructive: "bg-tugla text-beyaz",
        outline: "border border-cizgi bg-beyaz text-kabuk hover:bg-yumusak",
        secondary: "border border-cini bg-beyaz text-baglanti hover:bg-yumusak",
        ghost: "text-kabuk hover:bg-yumusak",
        link: "text-baglanti underline underline-offset-4 hover:text-cini-koyu disabled:bg-transparent",
      },
      size: {
        default: "min-h-11 px-4 py-2",
        xs: "min-h-11 px-3 text-[15px]",
        sm: "min-h-11 px-3 text-[15px]",
        lg: "min-h-12 px-6",
        icon: "size-11",
        "icon-xs": "size-11",
        "icon-sm": "size-11",
        "icon-lg": "size-12",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
