import { Alert, Stack } from "@mui/material";
import { useToasts } from "../../lib/toastStore";

function ToastHost() {
  const toasts = useToasts();

  if (!toasts.length) return null;

  return (
    <Stack
      spacing={1}
      sx={{
        position: "fixed",
        right: 20,
        top: 20,
        bottom: "auto",
        zIndex: 2000,
        width: { xs: "calc(100% - 32px)", sm: 320 },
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
              boxShadow: "0 18px 38px rgba(17, 17, 17, 0.18)",
              fontWeight: 600,
              py: 0.5,
              px: 1.5,
              alignItems: "center",
              animation: "toastIn 220ms ease",
              "@keyframes toastIn": {
                from: {
                  opacity: 0,
                  transform: "translateY(12px) scale(0.98)",
                },
                to: {
                  opacity: 1,
                  transform: "translateY(0) scale(1)",
                },
              },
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
