import { Alert, Stack } from "@mui/material";
import { useToasts } from "../../lib/toastStore";

function ToastHost() {
  const toasts = useToasts();

  if (!toasts.length) return null;

  return (
    <Stack
      spacing={1}
      sx={{
        boxSizing: "border-box",
        position: "fixed",
        right: {
          xs: "calc(12px + env(safe-area-inset-right, 0px))",
          sm: 20,
        },
        left: {
          xs: "calc(12px + env(safe-area-inset-left, 0px))",
          sm: "auto",
        },
        top: "calc(var(--sat) + 16px)",
        bottom: "auto",
        zIndex: 2000,
        width: { xs: "auto", sm: 320 },
        maxHeight: "calc(100vh - var(--sat) - 32px)",
        overflowY: "auto",
      }}
    >
      {toasts.map((toast) => {
        const severity =
          toast.type === "error"
            ? "error"
            : toast.type === "info"
              ? "info"
              : "success";

        return (
          <Alert
            key={toast.id}
            severity={severity}
            variant="filled"
            sx={{
              borderRadius: 2,
              fontWeight: 600,
              py: 0.5,
              px: 1.5,
              alignItems: "center",
            }}
          >
            {toast.message}
          </Alert>
        );
      })}
    </Stack>
  );
}

export default ToastHost;
