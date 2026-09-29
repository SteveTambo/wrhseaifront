// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React, { useEffect } from "react";
import { Link, useRouteError } from "react-router-dom";
import { captureError } from "../../lib/errorTracking";
import ErrorState from "../ErrorState/ErrorState";
import "./RouteError.scss";

// What a user sees when a route throws.
//
// Until this existed the router had no errorElement at all, so every
// failure — a 404, a chunk that wouldn't load, an exception in a page —
// rendered React Router's built-in developer screen, complete with
// "Hey developer 👋" and advice about adding an errorElement. Shipping
// that to buyers is bad on its own; shipping it in an app under review
// for an app store is worse.
//
// Deliberately plain: it says what happened, offers the two things that
// actually help (reload, or go home), and doesn't pretend to diagnose.
const RouteError = () => {
  const error = useRouteError();

  // Two ways to land here, and they deserve different words.
  //
  // A thrown 404 comes from the router. But the catch-all route ("*")
  // renders this component directly, with nothing thrown at all — so
  // "no error object" also means the URL simply didn't match anything,
  // and telling that person "something went wrong, that's on us" would
  // be both wrong and slightly alarming.
  const notFound = error?.status === 404 || !error;

  // The stale-deploy case. lazyRoute already reloads once on its own, so
  // reaching here means that didn't fix it — usually offline.
  const chunkFailed =
    /dynamically imported module|Importing a module script failed/i.test(
      error?.message || "",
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
            <button type="button" onClick={() => window.location.reload()}>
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
