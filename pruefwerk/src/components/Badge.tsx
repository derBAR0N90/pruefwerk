import { HTMLAttributes } from "react";
import styles from "./Badge.module.css";
export const Badge = ({ variant = "default", className, ...p }: HTMLAttributes<HTMLSpanElement> & { variant?: "default" | "outline" | "secondary" | "destructive" | "success" | "warning" }) => (
  <span className={[styles.badge, styles[variant], className].filter(Boolean).join(" ")} {...p} />
);
