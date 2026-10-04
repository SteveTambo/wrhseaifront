// @ts-nocheck
import React, { useCallback } from "react";
import Dialog from "@mui/material/Dialog";
import useBackButton from "../../hooks/useBackButton";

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
}) {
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
          ...slotProps.paper,
          ...(ariaLabel ? { "aria-label": ariaLabel } : {}),
        },
      }}
    >
      {children}
    </Dialog>
  );
}
