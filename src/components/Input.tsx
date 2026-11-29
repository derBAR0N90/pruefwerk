import { InputHTMLAttributes, forwardRef } from "react";
import styles from "./Field.module.css";
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...p }, ref) => <input ref={ref} className={[styles.field, className].filter(Boolean).join(" ")} {...p} />,
);
Input.displayName = "Input";
