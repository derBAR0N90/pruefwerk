import * as T from "@radix-ui/react-toggle-group";
import { ComponentProps } from "react";
import styles from "./ToggleGroup.module.css";

type Props = ComponentProps<typeof T.Root> & { size?: "md" | "lg" };
export const ToggleGroup = ({ className, size = "md", ...p }: Props) => (
  <T.Root className={[styles.group, styles[size], className].filter(Boolean).join(" ")} {...(p as any)} />
);
export const ToggleGroupItem = ({ className, ...p }: ComponentProps<typeof T.Item>) => (
  <T.Item className={[styles.item, className].filter(Boolean).join(" ")} {...p} />
);
