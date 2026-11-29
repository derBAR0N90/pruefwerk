import { TextareaHTMLAttributes, forwardRef } from "react";
import styles from "./Field.module.css";
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...p }, ref) => <textarea ref={ref} className={[styles.field, styles.area, className].filter(Boolean).join(" ")} {...p} />,
);
Textarea.displayName = "Textarea";
