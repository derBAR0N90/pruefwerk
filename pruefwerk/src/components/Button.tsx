import { ButtonHTMLAttributes, forwardRef } from "react";
import { Slot } from "@radix-ui/react-slot";
import styles from "./Button.module.css";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "default" | "outline" | "ghost" | "destructive";
  size?: "sm" | "md" | "lg" | "icon-md";
  asChild?: boolean;
};

export const Button = forwardRef<HTMLButtonElement, Props>(
  ({ variant = "default", size = "md", asChild, className, ...rest }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        ref={ref}
        className={[styles.btn, styles[variant], styles[size], className].filter(Boolean).join(" ")}
        {...rest}
      />
    );
  },
);
Button.displayName = "Button";
