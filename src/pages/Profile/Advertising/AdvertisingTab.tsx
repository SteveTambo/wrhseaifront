import { useCallback, useEffect, useState } from "react";
import i18n, { useTranslation } from "../../../i18n";
import { Alert, CircularProgress, Tab, Tabs } from "@mui/material";
import {
  fetchAdvertisingConfig,
  fetchMyAdSubmissions,
} from "../../../api/advertisingApi";
import type {
  AdSubmission,
  AdvertisingConfig,
} from "../../../api/advertisingApi";
import { apiErrorMessage } from "../../../lib/apiErrorMessage";
import AddSubmission from "./AddSubmission";
import SubmissionList from "./SubmissionLists";
import "./Advertising.scss";

const SUBTABS = ["add", "submitted", "accepted", "rejected"] as const;

type AdvertisingSubtab = (typeof SUBTABS)[number];
type SubmissionStatus = Exclude<Uppercase<AdvertisingSubtab>, "ADD">;

// Profile → Advertising: pay 5 USDC a month to submit up to three photos, one of which
// runs in the homepage carousel. Past months stay as history.
export default function AdvertisingTab() {
  const { t } = useTranslation();
  const labels: Record<AdvertisingSubtab, string> = {
    add: t("ads.tabs.add"),
    submitted: t("ads.tabs.submitted"),
    accepted: t("ads.tabs.accepted"),
    rejected: t("ads.tabs.rejected"),
  };
  const [sub, setSub] = useState<AdvertisingSubtab>("add");
  const [config, setConfig] = useState<AdvertisingConfig | null>(null);
  const [submissions, setSubmissions] = useState<AdSubmission[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [nextConfig, rows] = await Promise.all([
        fetchAdvertisingConfig(),
        fetchMyAdSubmissions(),
      ]);
      setConfig(nextConfig);
      setSubmissions(rows);
      setError(null);
    } catch (caught: unknown) {
      setError(apiErrorMessage(caught, i18n.t("ads.loadFailed")));
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const count = (status: SubmissionStatus) =>
    submissions.filter((row) => row.status === status).length;
  const badge: Partial<Record<AdvertisingSubtab, number>> = {
    submitted: count("SUBMITTED"),
    accepted: count("ACCEPTED"),
    rejected: count("REJECTED"),
  };

  return (
    <section className="adTab" aria-label={t("ads.sectionLabel")}>
      <p className="adIntro">
        {t("ads.intro", {
          maxPhotos: config?.maxPhotos ?? 3,
          fee: config?.feeUsdc ?? 5,
        })}
      </p>
      <Tabs
        value={sub}
        onChange={(_, value) => setSub(value)}
        variant="scrollable"
        scrollButtons={false}
        className="adSubtabs"
        aria-label={t("ads.sectionsLabel")}
      >
        {SUBTABS.map((value) => (
          <Tab
            key={value}
            value={value}
            label={
              badge[value]
                ? t("ads.tabWithCount", {
                    label: labels[value],
                    count: badge[value],
                  })
                : labels[value]
            }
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
        <SubmissionList
          kind={sub}
          submissions={submissions}
          onChanged={() => void load()}
        />
      )}
    </section>
  );
}
