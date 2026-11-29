import * as S from "@radix-ui/react-select";
import { ReactNode } from "react";
import { Check, ChevronDown } from "lucide-react";
import styles from "./Select.module.css";

export const Select = S.Root;
export const SelectValue = S.Value;
export const SelectTrigger = ({ className, children, ...p }: S.SelectTriggerProps) => (
  <S.Trigger className={[styles.trigger, className].filter(Boolean).join(" ")} {...p}>
    {children}
    <S.Icon><ChevronDown size={18} /></S.Icon>
  </S.Trigger>
);
export const SelectContent = ({ children }: { children: ReactNode }) => (
  <S.Portal>
    <S.Content className={styles.content} position="popper" sideOffset={4}>
      <S.Viewport className={styles.viewport}>{children}</S.Viewport>
    </S.Content>
  </S.Portal>
);
export const SelectItem = ({ children, ...p }: S.SelectItemProps) => (
  <S.Item className={styles.item} {...p}>
    <S.ItemText>{children}</S.ItemText>
    <S.ItemIndicator className={styles.ind}><Check size={16} /></S.ItemIndicator>
  </S.Item>
);
