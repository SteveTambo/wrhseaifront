// @ts-nocheck
import React, { useCallback, useEffect, useState } from "react";
import { Alert, CircularProgress, Tab, Tabs } from "@mui/material";
import {
  fetchAdvertisingConfig,
  fetchMyAdSubmissions,
} from "../../../api/advertisingApi";
import AddSubmission from "./AddSubmission";
import SubmissionList from "./SubmissionLists";
import "./Advertising.scss";

const SUBTABS = [
  ["add", "Add submission"],
  ["submitted", "Submitted"],
  ["accepted", "Accepted"],
  ["rejected", "Rejected"],
];

// Profile → Advertising: pay 5 USDC a month to submit up to three photos, one of which
// runs in the homepage carousel. Past months stay as history.
export default function AdvertisingTab() {
  const [sub, setSub] = useState("add");
  const [config, setConfig] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      const [nextConfig, rows] = await Promise.all([
        fetchAdvertisingConfig(),
        fetchMyAdSubmissions(),
      ]);
      setConfig(nextConfig);
      setSubmissions(rows);
      setError(null);
    } catch (caught) {
      setError(
        caught?.response?.data?.message ||
          "Could not load advertising. Please try again.",
      );
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const count = (status) =>
    submissions.filter((row) => row.status === status).length;
  const badge = {
    submitted: count("SUBMITTED"),
    accepted: count("ACCEPTED"),
    rejected: count("REJECTED"),
  };

  return (
    <section className="adTab" aria-label="Advertising">
      <p className="adIntro">
        Feature your brand on the WRHSE homepage. One monthly submission of up
        to {config?.maxPhotos ?? 3} photos is {config?.feeUsdc ?? 5} USDC. We
        choose one of them to run in the carousel.
      </p>
      <Tabs
        value={sub}
        onChange={(_, value) => setSub(value)}
        variant="scrollable"
        scrollButtons={false}
        className="adSubtabs"
        aria-label="Advertising sections"
      >
        {SUBTABS.map(([value, label]) => (
          <Tab
            key={value}
            value={value}
            label={badge[value] ? `${label} (${badge[value]})` : label}
          />
        ))}
      </Tabs>
      {error && <Alert severity="error">{error}</Alert>}
      {!config && !error && <CircularProgress size={24} />}
      {config && sub === "add" && (
        <AddSubmission
          config={config}
          submissions={submissions}
          onChanged={load}
          onSubmitted={() => {
            load();
            setSub("submitted");
          }}
        />
      )}
      {config && sub !== "add" && (
        <SubmissionList kind={sub} submissions={submissions} />
      )}
    </section>
  );
}
