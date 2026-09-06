import React, { useEffect, useState } from "react";
import { Alert, CircularProgress } from "@mui/material";
import { fetchReports, resolveReports, setStoreStatus } from "../../api/adminApi";

// The report queue.
//
// Grouped by what was reported rather than listed row by row, because
// five people complaining about one store is a single decision with five
// pieces of evidence, and a flat list buries that under whichever report
// happened to arrive last. Sorted by how many distinct people complained,
// so the worst offender is at the top rather than the newest one.
//
// Suspending is offered inline for a reported store — including the store
// behind a reported product — because the point of reading reports is to
// be able to act on them, and making that a separate trip to another
// screen is how a queue turns into a list nobody works through.

const TABS = [
  ["OPEN", "Open"],
  ["ACTIONED", "Actioned"],
  ["DISMISSED", "Dismissed"],
];

const AdminReports = () => {
  const [tab, setTab] = useState("OPEN");
  const [groups, setGroups] = useState(null);
  const [counts, setCounts] = useState({});
  const [error, setError] = useState(null);
  const [busyKey, setBusyKey] = useState(null);

  const load = (status) => {
    setGroups(null);
    setError(null);
    fetchReports(status)
      .then((res) => {
        setGroups(res.data);
        setCounts(res.counts || {});
      })
      .catch((err) =>
        setError(
          err?.response?.status === 404
            ? "This account isn't an admin."
            : err?.response?.data?.message || "Could not load reports.",
        ),
      );
  };

  useEffect(() => load(tab), [tab]);

  const resolve = async (group, status) => {
    // Without this, a fast double-click could fire two resolveReports
    // calls before the disabled attribute's re-render committed — both
    // server-side no-ops against each other (see admin.controller.js),
    // but the optimistic setCounts below would still double-apply,
    // leaving the tab badges wrong until the next full load().
    if (busyKey === group.key) return;
    setBusyKey(group.key);
    setError(null);
    try {
      // fromStatus: the tab this group was fetched under — the server
      // only resolves reports still in that exact status, so this can
      // never touch a different report on the same target that a
      // previous admin already reviewed separately.
      await resolveReports(group.targetType, group.targetId, status, tab);
      setCounts((c) => ({
        ...c,
        [tab]: Math.max(0, (c[tab] || 0) - group.count),
        [status]: (c[status] || 0) + group.count,
      }));
      setGroups((prev) => (prev ? prev.filter((g) => g.key !== group.key) : prev));
    } catch (err) {
      setError(err?.response?.data?.message || "Could not update those reports.");
    } finally {
      setBusyKey(null);
    }
  };

  // Suspending the store and marking the reports actioned are one gesture
  // here: doing the first without the second leaves the queue claiming
  // the complaint is unhandled.
  const suspendAndAction = async (group) => {
    if (!group.store || busyKey === group.key) return;
    setBusyKey(group.key);
    setError(null);
    try {
      await setStoreStatus(
        group.store.id,
        "REJECTED",
        `Suspended after ${group.count} report${group.count === 1 ? "" : "s"}.`,
      );
      await resolveReports(group.targetType, group.targetId, "ACTIONED", tab);
      setGroups((prev) => (prev ? prev.filter((g) => g.key !== group.key) : prev));
      setCounts((c) => ({
        ...c,
        [tab]: Math.max(0, (c[tab] || 0) - group.count),
        ACTIONED: (c.ACTIONED || 0) + group.count,
      }));
    } catch (err) {
      setError(err?.response?.data?.message || "Could not suspend that store.");
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="adminPage">
      <header className="adminHeader">
        <h1>Reports</h1>
        <p>
          What buyers have flagged, grouped by what they flagged. The most
          reported thing is first.
        </p>
      </header>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <div className="adminTabs">
        {TABS.map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={tab === value ? "isActive" : ""}
            onClick={() => setTab(value)}
          >
            {label}
            {counts[value] != null && <span className="adminTabCount">{counts[value]}</span>}
          </button>
        ))}
      </div>

      {groups === null ? (
        !error && <CircularProgress size={28} />
      ) : groups.length === 0 ? (
        <p className="adminEmpty">
          {tab === "OPEN" ? "Nothing reported. " : "Nothing here. "}
          {tab === "OPEN" && "Reports from buyers land here."}
        </p>
      ) : (
        <ul className="adminStoreList">
          {groups.map((g) => (
            <li key={g.key} className="adminStoreCard">
              <div className="adminStoreTop">
                <div>
                  <h2>
                    {g.targetType === "STORE"
                      ? g.store?.name || `Store #${g.targetId}`
                      : g.product?.title || `Product #${g.targetId}`}
                  </h2>
                  <div className="adminStoreMeta">
                    {g.targetType === "STORE" ? "Store" : "Product"}
                    {g.product && g.store ? ` · sold by ${g.store.name}` : ""}
                    {g.store ? ` · ${g.store.tenantSlug}` : ""}
                  </div>
                </div>
                <span className="adminReportCount">
                  {g.count} report{g.count === 1 ? "" : "s"}
                </span>
              </div>

              {/* A target that has since been deleted still needs clearing
                  out of the queue, so say so rather than rendering a card
                  with nothing in it. */}
              {!g.store && !g.product && (
                <p className="adminStoreNote">
                  This {g.targetType.toLowerCase()} no longer exists.
                </p>
              )}

              {g.store && (
                <p className="adminStoreNote">
                  Store is currently{" "}
                  <strong>
                    {g.store.status === "APPROVED"
                      ? "live"
                      : g.store.status === "PENDING"
                        ? "awaiting review"
                        : "suspended"}
                  </strong>
                  .
                </p>
              )}

              <ul className="adminReasonList">
                {g.reports.map((r) => (
                  <li key={r.id}>
                    <span className="adminReason">{r.reason}</span>
                    <span className="adminReasonMeta">
                      {r.reporter?.username || "unknown"} ·{" "}
                      {new Date(r.createdAt).toLocaleDateString()}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="adminStoreActions">
                <div className="adminStoreButtons">
                  {tab === "OPEN" && g.store && g.store.status === "APPROVED" && (
                    <button
                      type="button"
                      className="adminReject"
                      disabled={busyKey === g.key}
                      onClick={() => suspendAndAction(g)}
                    >
                      Suspend store
                    </button>
                  )}
                  {tab !== "DISMISSED" && (
                    <button
                      type="button"
                      className="adminApprove"
                      disabled={busyKey === g.key}
                      onClick={() => resolve(g, "DISMISSED")}
                    >
                      {busyKey === g.key ? "Saving…" : "Dismiss"}
                    </button>
                  )}
                  {tab !== "OPEN" && (
                    <button
                      type="button"
                      className="adminReject"
                      disabled={busyKey === g.key}
                      onClick={() => resolve(g, "OPEN")}
                    >
                      Reopen
                    </button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default AdminReports;
