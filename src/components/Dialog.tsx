import * as D from "@radix-ui/react-dialog";
import { HTMLAttributes, ReactNode } from "react";
import { X } from "lucide-react";
import styles from "./Dialog.module.css";

export const Dialog = D.Root;
export const DialogTitle = ({ className, ...p }: D.DialogTitleProps) => <D.Title className={[styles.title, className].filter(Boolean).join(" ")} {...p} />;
export const DialogDescription = ({ className, ...p }: D.DialogDescriptionProps) => <D.Description className={[styles.desc, className].filter(Boolean).join(" ")} {...p} />;
export const DialogHeader = (p: HTMLAttributes<HTMLDivElement>) => <div className={styles.header} {...p} />;
export const DialogFooter = (p: HTMLAttributes<HTMLDivElement>) => <div className={styles.footer} {...p} />;
export const DialogContent = ({ children, className, onEscapeKeyDown }: { children: ReactNode; className?: string; onEscapeKeyDown?: D.DialogContentProps["onEscapeKeyDown"] }) => (
  <D.Portal>
    <D.Overlay className={styles.overlay} />
    <D.Content className={[styles.content, className].filter(Boolean).join(" ")} onEscapeKeyDown={onEscapeKeyDown}>
      {children}
      <D.Close className={styles.close} aria-label="Schließen"><X size={20} /></D.Close>
    </D.Content>
  </D.Portal>
);
