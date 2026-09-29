// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { Component } from "react";
import { captureError } from "../lib/errorTracking";
import ErrorState from "./ErrorState/ErrorState";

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
        <ErrorState
          title="Something went wrong"
          message="Sorry about that. Try reloading the page. If it keeps happening, let us know through the contact form."
        >
          <button type="button" onClick={this.handleReload}>
            Reload
          </button>
        </ErrorState>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
