import React, { useEffect } from "react";
import { Link, useRouteError } from "react-router-dom";
import { captureError } from "../../lib/errorTracking";
import { reloadPage } from "../../lib/reloadPage";
import ErrorState from "../ErrorState/ErrorState";
import "./RouteError.scss";

// Shown when a route throws or nothing matches. Offers reload or home.
const RouteError = () => {
  const error = useRouteError();

  // The catch-all route renders this with no error, which means the URL
  // didn't match, so treat it as not found rather than "something went wrong".
  const status =
    typeof error === "object" && error !== null && "status" in error
      ? error.status
      : undefined;
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "object" && error !== null && "message" in error
        ? String(error.message)
        : "";
  const notFound = status === 404 || !error;

  // lazyRoute already reloaded once for a stale deploy, so this is usually
  // being offline.
  const chunkFailed =
    /dynamically imported module|Importing a module script failed/i.test(
      message,
    );

  // Only a real crash is worth an error report: a 404 is a bad link and a
  // failed chunk is a connection problem. See lib/errorTracking.js.
  useEffect(() => {
    if (error && !notFound && !chunkFailed) captureError(error);
  }, [error, notFound, chunkFailed]);

  return (
    <div className="routeError">
      <div className="routeErrorCard">
        <ErrorState
          title={
            notFound
              ? "That page doesn't exist"
              : chunkFailed
                ? "Couldn't finish loading"
                : "Something went wrong"
          }
          message={
            notFound
              ? "The link may be out of date, or the page may have moved."
              : chunkFailed
                ? "Part of the app didn't load. This is usually a connection problem. Try again."
                : "That's on us. Reloading usually clears it."
          }
        >
          {!notFound && (
            <button type="button" onClick={reloadPage}>
              Reload
            </button>
          )}
          <Link to="/">Back to the marketplace</Link>
        </ErrorState>
      </div>
    </div>
  );
};

export default RouteError;
