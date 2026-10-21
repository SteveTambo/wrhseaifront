import React, { useEffect, type KeyboardEvent } from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import {
  Link,
  useSearchParams,
  type SetURLSearchParams,
} from "react-router-dom";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import ShoppingBagOutlinedIcon from "@mui/icons-material/ShoppingBagOutlined";
import ConfirmationNumberOutlinedIcon from "@mui/icons-material/ConfirmationNumberOutlined";
import CategoryOutlinedIcon from "@mui/icons-material/CategoryOutlined";
import StorefrontOutlinedIcon from "@mui/icons-material/StorefrontOutlined";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import QueryStatsOutlinedIcon from "@mui/icons-material/QueryStatsOutlined";
import ForumOutlinedIcon from "@mui/icons-material/ForumOutlined";
import ManageAccountsOutlinedIcon from "@mui/icons-material/ManageAccountsOutlined";
import AccountBalanceWalletOutlinedIcon from "@mui/icons-material/AccountBalanceWalletOutlined";
import CampaignOutlinedIcon from "@mui/icons-material/CampaignOutlined";
import SmartToyOutlinedIcon from "@mui/icons-material/SmartToyOutlined";
import { useReveal } from "../WhatIsWrhse/Reveal";
import MerchantDocsShell from "./MerchantDocsShell";
import MerchantAgentDocsGuide from "./MerchantAgentDocsGuide";
import { merchantDocs } from "./MerchantDocsContent";
import type { MerchantDocsStep, MerchantDocsTopic } from "./MerchantDocsTypes";
import "./MerchantDocs.scss";

const AREA_ICONS: Record<string, React.ElementType> = {
  products: Inventory2OutlinedIcon,
  orders: ShoppingBagOutlinedIcon,
  tickets: ConfirmationNumberOutlinedIcon,
  categories: CategoryOutlinedIcon,
  "store-profile": StorefrontOutlinedIcon,
  team: GroupsOutlinedIcon,
  analytics: QueryStatsOutlinedIcon,
  messages: ForumOutlinedIcon,
  account: ManageAccountsOutlinedIcon,
  wallet: AccountBalanceWalletOutlinedIcon,
  advertising: CampaignOutlinedIcon,
  agents: SmartToyOutlinedIcon,
};

function updateDocsLocation(
  setSearchParams: SetURLSearchParams,
  areaId: string,
  topicId: string,
) {
  setSearchParams((current) => {
    const next = new URLSearchParams(current);
    next.set("area", areaId);
    next.set("topic", topicId);
    next.delete("tab");
    return next;
  });
}

function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
  const keyOffsets: Record<string, number> = {
    ArrowRight: 1,
    ArrowDown: 1,
    ArrowLeft: -1,
    ArrowUp: -1,
  };
  const parent = event.currentTarget.parentElement;
  if (!parent) return;
  if (event.key === "Home" || event.key === "End") {
    event.preventDefault();
    const tabs = Array.from(
      parent.querySelectorAll<HTMLButtonElement>('[role="tab"]'),
    );
    tabs[event.key === "Home" ? 0 : tabs.length - 1]?.click();
    tabs[event.key === "Home" ? 0 : tabs.length - 1]?.focus();
    return;
  }
  const offset = keyOffsets[event.key];
  if (!offset) return;
  event.preventDefault();
  const tabs = Array.from(
    parent.querySelectorAll<HTMLButtonElement>('[role="tab"]'),
  );
  const current = tabs.indexOf(event.currentTarget);
  const next = tabs[(current + offset + tabs.length) % tabs.length];
  next?.click();
  next?.focus();
}

function WorkflowStep({
  step,
  index,
}: {
  step: MerchantDocsStep;
  index: number;
}) {
  const [ref, shown] = useReveal({ threshold: 0.08 }) as [
    React.RefObject<HTMLLIElement>,
    boolean,
  ];
  return (
    <li ref={ref} className={`merchantDocsStep${shown ? " isVisible" : ""}`}>
      <span className="merchantDocsStepNumber" aria-hidden="true">
        {String(index + 1).padStart(2, "0")}
      </span>
      <div className="merchantDocsStepBody">
        <h3>{step.title}</h3>
        <p>{step.body}</p>
      </div>
      {index < 3 && (
        <span className="merchantDocsStepOrbit" aria-hidden="true">
          <i />
        </span>
      )}
    </li>
  );
}

function MerchantDocsWorkflow({
  activeTopic,
}: {
  activeTopic: MerchantDocsTopic;
}) {
  const { t } = useTranslation();
  return (
    <>
      <div className="merchantDocsFlowHeading">
        <div>
          <span className="merchantDocsEyebrow">
            {t("merchant.merchantDocs.theWorkflow")}
          </span>
          <h2>{t("merchant.merchantDocs.howItWorks")}</h2>
        </div>
        <div className="merchantDocsFlowDecoration" aria-hidden="true">
          <span />
          <i />
          <span />
        </div>
      </div>

      <ol className="merchantDocsSteps">
        {activeTopic.steps.map((step, index) => (
          <WorkflowStep
            key={`${activeTopic.id}-${step.title}`}
            step={step}
            index={index}
          />
        ))}
      </ol>

      {activeTopic.note && (
        <aside className="merchantDocsNote" role="note">
          <span aria-hidden="true">i</span>
          <p>{activeTopic.note}</p>
        </aside>
      )}
    </>
  );
}

export function MerchantDocsContent() {
  const { t } = useTranslation();
  // Built per render, not once: the catalogue holds translated text, and this
  // component re-renders when the language changes.
  const docs = merchantDocs();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedArea = searchParams.get("area");
  const area = docs.find((item) => item.id === requestedArea) ?? docs[0];
  const requestedTopic = searchParams.get("topic");
  const activeTopic =
    area.topics.find((item) => item.id === requestedTopic) ?? area.topics[0];
  const AreaIcon = AREA_ICONS[area.id];

  useEffect(() => {
    if (
      searchParams.get("area") === area.id &&
      searchParams.get("topic") === activeTopic.id &&
      !searchParams.has("tab")
    ) {
      return;
    }
    updateDocsLocation(setSearchParams, area.id, activeTopic.id);
  }, [activeTopic.id, area.id, searchParams, setSearchParams]);

  return (
    <main className="merchantDocs" aria-labelledby="merchant-docs-title">
      <header className="merchantDocsHeader">
        <div>
          <span className="merchantDocsEyebrow">
            {t("merchant.merchantDocs.merchantWorkspace")}
          </span>
          <h1 id="merchant-docs-title">
            {t("merchant.merchantDocs.documents")}
          </h1>
          <p>{t("merchant.merchantDocs.clearVisualGuidesForRunning")}</p>
        </div>
        <div className="merchantDocsHeaderArt" aria-hidden="true">
          <span className="merchantDocsHeaderPlanet" />
          <span className="merchantDocsHeaderOrbit" />
          <span className="merchantDocsHeaderSpark merchantDocsHeaderSpark--one">
            ✦
          </span>
          <span className="merchantDocsHeaderSpark merchantDocsHeaderSpark--two">
            ✦
          </span>
          <span className="merchantDocsHeaderMark">W</span>
        </div>
      </header>

      <div
        className="merchantDocsAreaTabs"
        role="tablist"
        aria-label={t("merchant.merchantDocs.documentationAreas")}
      >
        {docs.map((item) => {
          const Icon = AREA_ICONS[item.id];
          const selected = item.id === area.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`merchant-docs-area-${item.id}`}
              aria-selected={selected}
              aria-controls="merchant-docs-area-panel"
              tabIndex={selected ? 0 : -1}
              onKeyDown={handleTabKeyDown}
              onClick={() =>
                updateDocsLocation(setSearchParams, item.id, item.topics[0].id)
              }
            >
              <Icon aria-hidden="true" />
              {item.label}
            </button>
          );
        })}
      </div>

      <div
        id="merchant-docs-area-panel"
        role="tabpanel"
        aria-labelledby={`merchant-docs-area-${area.id}`}
      >
        <div
          className="merchantDocsTopicTabs"
          role="tablist"
          aria-label={t("merchant.merchantDocs.topicsLabel", {
            area: area.label,
          })}
        >
          {area.topics.map((item) => {
            const selected = item.id === activeTopic.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                id={`merchant-docs-topic-${item.id}`}
                aria-selected={selected}
                aria-controls="merchant-docs-topic-panel"
                tabIndex={selected ? 0 : -1}
                onKeyDown={handleTabKeyDown}
                onClick={() =>
                  updateDocsLocation(setSearchParams, area.id, item.id)
                }
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <section
          id="merchant-docs-topic-panel"
          className="merchantDocsPanel"
          role="tabpanel"
          tabIndex={0}
          aria-labelledby={`merchant-docs-topic-${activeTopic.id}`}
        >
          <div className="merchantDocsGuideHero">
            <div className="merchantDocsGuideIcon" aria-hidden="true">
              <AreaIcon />
            </div>
            <div className="merchantDocsGuideIntro">
              <span>
                {t("merchant.merchantDocs.areaGuide", { area: area.label })}
              </span>
              <h2>{activeTopic.title}</h2>
              <p>{activeTopic.intro}</p>
            </div>
            <Link className="merchantDocsOpenLink" to={area.href}>
              {t("merchant.merchantDocs.open")} {area.label}
              <span aria-hidden="true">↗</span>
            </Link>
          </div>

          {area.id === "agents" ? (
            <MerchantAgentDocsGuide
              platform={
                activeTopic.id === "claude-code"
                  ? "claude-code"
                  : activeTopic.id === "github-copilot"
                    ? "github-copilot"
                    : activeTopic.id === "opencode"
                      ? "opencode"
                      : "codex"
              }
            />
          ) : (
            <MerchantDocsWorkflow activeTopic={activeTopic} />
          )}
        </section>
      </div>
    </main>
  );
}

function MerchantDocs() {
  return (
    <MerchantDocsShell>
      <MerchantDocsContent />
    </MerchantDocsShell>
  );
}

export default MerchantDocs;
