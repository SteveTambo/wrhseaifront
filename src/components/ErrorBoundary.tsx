import { Component, type ErrorInfo, type ReactNode } from "react";
import { reloadPage } from "../lib/reloadPage";
import { captureError } from "../lib/errorTracking";
import ErrorState from "./ErrorState/ErrorState";

interface ErrorBoundaryProps {
  children?: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

// Renders a fallback instead of a blank page when something below throws.
// Client-side only; SSR errors are handled in entry-server.jsx. A class
// because componentDidCatch has no hook equivalent.
class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error in component tree:", error, errorInfo);
    // Reported to Sentry when the build has a DSN; see lib/errorTracking.js.
    // Crashes inside a route are caught first by RouteError, which reports
    // them the same way; this catches whatever sits outside the router.
    captureError(error, { componentStack: errorInfo.componentStack });
  }

  handleReload = () => {
    reloadPage();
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
