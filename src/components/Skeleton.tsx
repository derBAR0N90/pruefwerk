import { HTMLAttributes } from "react";
import styles from "./Skeleton.module.css";
export const Skeleton = ({ className, ...p }: HTMLAttributes<HTMLDivElement>) => (
  <div className={[styles.skeleton, className].filter(Boolean).join(" ")} {...p} />
);
