import React, { useEffect, useMemo, useState } from "react";
import { Alert, CircularProgress } from "@mui/material";
import { fetchStoresForReview, setStoreStatus } from "../../api/adminApi";
import "./AdminStores.scss";

// Store vetting.
//
// This exists because buyers pay a merchant's own treasury wallet
// directly — WRHSE never holds the funds, so there is no escrow to
// reverse and no chargeback. Checking a store before it can take money is
// the only protection a buyer actually has, which is why nothing here is
// cosmetic: a store sitting in this queue is invisible in the marketplace
// and its products are absent from every feed.

const TABS = [
  ["PENDING", "Waiting"],
  ["APPROVED", "Live"],
  ["REJECTED", "Rejected"],
  ["ALL", "All"],
];

const AdminStores = () => {
  const [tab, setTab] = useState("PENDING");
  const [stores, setStores] = useState(null);
  const [counts, setCounts] = useState({});
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);
  // Per-store rejection reason, keyed by id — a rejection without one is
  // refused by the server, since "no" with no reason just becomes a
  // support email.
  const [notes, setNotes] = useState({});

  const load = (status) => {
    setStores(null);
    setError(null);
    fetchStoresForReview(status)
      .then((res) => {
        setStores(res.data);
        setCounts(res.counts || {});
      })
      .catch((err) =>
        setError(
          err?.response?.status === 404
            ? "This account isn't an admin."
            : err?.response?.data?.message || "Could not load stores.",
        ),
      );
  };

  useEffect(() => load(tab), [tab]);

  const decide = async (store, status) => {
    const note = (notes[store.id] || "").trim();
    if (status === "REJECTED" && !note) {
      setError("Give a reason before rejecting — the merchant sees it.");
      return;
    }

    setBusyId(store.id);
    setError(null);
    try {
      const updated = await setStoreStatus(store.id, status, note || undefined);
      setCounts((c) => ({
        ...c,
        [store.status]: Math.max(0, (c[store.status] || 0) - 1),
        [status]: (c[status] || 0) + 1,
      }));
      // Drop it from a filtered list, update it in place on "All".
      setStores((prev) =>
        prev
          ? tab === "ALL"
            ? prev.map((s) => (s.id === store.id ? updated : s))
            : prev.filter((s) => s.id !== store.id)
          : prev,
      );
      setNotes((n) => ({ ...n, [store.id]: "" }));
    } catch (err) {
      setError(err?.response?.data?.message || "Could not update that store.");
    } finally {
      setBusyId(null);
    }
  };

  const empty = useMemo(
    () =>
      ({
        PENDING: "Nothing waiting. New stores appear here before they can trade.",
        APPROVED: "No live stores yet.",
        REJECTED: "Nothing rejected.",
        ALL: "No stores yet.",
      })[tab],
    [tab],
  );

  return (
    <div className="adminPage">
      <header className="adminHeader">
        <h1>Store review</h1>
        <p>
          A store can&apos;t be seen or bought from until it&apos;s approved here.
          Its products stay out of every feed until then.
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

      {stores === null ? (
        !error && <CircularProgress size={28} />
      ) : stores.length === 0 ? (
        <p className="adminEmpty">{empty}</p>
      ) : (
        <ul className="adminStoreList">
          {stores.map((s) => (
            <li key={s.id} className="adminStoreCard">
              <div className="adminStoreTop">
                <div className="adminStoreIdentity">
                  {s.logoUrl ? (
                    <img src={s.logoUrl} alt="" className="adminStoreLogo" />
                  ) : (
                    <span className="adminStoreLogo adminStoreLogo--empty" />
                  )}
                  <div>
                    <h2>{s.name}</h2>
                    <div className="adminStoreMeta">
                      {s.areas?.length ? s.areas.map((a) => a.name).join(", ") : s.area?.name || "No area"} · {s.tenantSlug}
                    </div>
                  </div>
                </div>
                <span className={`adminStatus adminStatus--${s.status.toLowerCase()}`}>
                  {s.status === "PENDING" ? "Waiting" : s.status === "APPROVED" ? "Live" : "Rejected"}
                </span>
              </div>

              {s.description && <p className="adminStoreDesc">{s.description}</p>}

              {/* The merchant behind the store, which is most of what
                  there is to judge: an account created minutes ago
                  selling event tickets is a different risk from one
                  that's been trading for months. */}
              <dl className="adminStoreFacts">
                <div>
                  <dt>Merchant</dt>
                  <dd>{s.user?.username || "—"}</dd>
                </div>
                <div>
                  <dt>Email</dt>
                  <dd>{s.user?.email || "—"}</dd>
                </div>
                <div>
                  <dt>Account created</dt>
                  <dd>
                    {s.user?.createdAt ? new Date(s.user.createdAt).toLocaleDateString() : "—"}
                  </dd>
                </div>
                <div>
                  <dt>Ships</dt>
                  <dd>
                    {s.shippingScope === "GLOBAL" ? "All served countries" : s.country || "—"}
                  </dd>
                </div>
              </dl>

              {s.reviewNote && (
                <p className="adminStoreNote">
                  <strong>Reason given:</strong> {s.reviewNote}
                </p>
              )}

              <div className="adminStoreActions">
                <input
                  type="text"
                  placeholder="Reason (required to reject)"
                  value={notes[s.id] || ""}
                  onChange={(e) => setNotes((n) => ({ ...n, [s.id]: e.target.value }))}
                />
                <div className="adminStoreButtons">
                  {s.status !== "APPROVED" && (
                    <button
                      type="button"
                      className="adminApprove"
                      disabled={busyId === s.id}
                      onClick={() => decide(s, "APPROVED")}
                    >
                      {busyId === s.id ? "Saving…" : "Approve"}
                    </button>
                  )}
                  {s.status !== "REJECTED" && (
                    <button
                      type="button"
                      className="adminReject"
                      disabled={busyId === s.id}
                      onClick={() => decide(s, "REJECTED")}
                    >
                      {s.status === "APPROVED" ? "Suspend" : "Reject"}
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

export default AdminStores;
