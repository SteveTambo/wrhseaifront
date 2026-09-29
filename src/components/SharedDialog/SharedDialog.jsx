// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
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
          ...slotProps.paper,
          ...(ariaLabel ? { "aria-label": ariaLabel } : {}),
        },
      }}
    >
      {children}
    </Dialog>
  );
}
