import { Component } from "react";
import { captureError } from "../lib/errorTracking";

// Catches a throw anywhere in the component tree beneath it and renders a
// fallback instead of unmounting the whole app to a blank white screen.
// React only calls componentDidCatch on the client (render errors during
// SSR skip this entirely and are handled by entry-server.jsx's own
// try/catch), so this only protects the hydrated/CSR tree — which is where
// almost all real-world crashes happen anyway (a bad API payload, a
// third-party script, a null a developer didn't guard).
//
// Deliberately a class component: componentDidCatch has no hook
// equivalent yet.
class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    console.error("Uncaught error in component tree:", error, errorInfo);
    // Reported to Sentry when the build has a DSN; see lib/errorTracking.js.
    // Crashes inside a route are caught first by RouteError, which reports
    // them the same way; this catches whatever sits outside the router.
    captureError(error, { componentStack: errorInfo?.componentStack });
  }

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          style={{
            minHeight: "60vh",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: "1rem",
            padding: "2rem",
            textAlign: "center",
          }}
        >
          <h1 style={{ fontSize: "1.25rem", margin: 0 }}>
            Something went wrong.
          </h1>
          <p style={{ margin: 0, color: "#666" }}>
            Sorry about that — try reloading the page. If it keeps
            happening, let us know through the contact form.
          </p>
          <button type="button" onClick={this.handleReload}>
            Reload
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
