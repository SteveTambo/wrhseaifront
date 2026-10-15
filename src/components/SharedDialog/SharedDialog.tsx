import React, { useCallback } from "react";
import Dialog, { type DialogProps } from "@mui/material/Dialog";
import useBackButton from "../../hooks/useBackButton";

export interface SharedDialogProps extends Omit<DialogProps, "onClose"> {
  /** While true the dialog ignores Escape, backdrop and Android back. */
  busy?: boolean;
  onClose?: () => void;
  /** Applied to the paper element, which is what carries role="dialog". */
  PaperProps?: Record<string, unknown>;
}

// One owner for focus trapping, focus restoration, Escape, backdrop and Android back.
export default function SharedDialog({
  open,
  busy = false,
  onClose,
  children,
  "aria-label": ariaLabel,
  slotProps = {},
  PaperProps,
  ...props
}: SharedDialogProps) {
  const close = useCallback(() => {
    if (!busy) onClose?.();
  }, [busy, onClose]);
  useBackButton(open, close);
  return (
    <Dialog
      open={open}
      onClose={close}
      disableEscapeKeyDown={busy}
      {...props}
      slotProps={{
        ...slotProps,
        paper: {
          ...PaperProps,
          ...(slotProps.paper as Record<string, unknown> | undefined),
          ...(ariaLabel ? { "aria-label": ariaLabel } : {}),
        },
      }}
    >
      {children}
    </Dialog>
  );
}
