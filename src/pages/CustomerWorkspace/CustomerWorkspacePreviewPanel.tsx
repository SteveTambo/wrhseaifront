import CheckCircleOutlineRounded from "@mui/icons-material/CheckCircleOutlineRounded";
import KeyOutlined from "@mui/icons-material/KeyOutlined";
import ScheduleOutlined from "@mui/icons-material/ScheduleOutlined";
import SmartToyOutlined from "@mui/icons-material/SmartToyOutlined";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";

type PreviewSection = "agents" | "messages";

const mockAgents = [
  {
    name: "Everyday shopping assistant",
    detail: "Created 12 Nov 2026",
    key: "wrhse_••••••••••8f2d",
    scopes: ["checkout:purchase", "wishlist:read"],
    lastUsed: "2 minutes ago",
  },
  {
    name: "Price watch",
    detail: "Created 03 Nov 2026",
    key: "wrhse_••••••••••4c91",
    scopes: ["wishlist:read", "wishlist:track"],
    lastUsed: "Yesterday",
  },
];

const mockActivity = [
  {
    title: "Price history checked",
    detail: "Everyday shopping assistant · 3 saved items",
    time: "2 minutes ago",
  },
  {
    title: "Price alert updated",
    detail: "Price watch · Coastline Woven Tote",
    time: "Yesterday",
  },
  {
    title: "Checkout prepared",
    detail: "Everyday shopping assistant · 2 items",
    time: "Yesterday",
  },
];

const mockMessages = [
  {
    store: "Nia Studio",
    subject: "A question about your saved item",
    preview: "The Reverence tee is available in all sizes again.",
    time: "12 minutes ago",
  },
  {
    store: "Moyo Atelier",
    subject: "Your order update",
    preview: "Your parcel is ready for collection.",
    time: "Yesterday",
  },
];

function WorkspacePreviewHeader({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <header className="merchantDocsHeader">
      <div>
        <span className="merchantDocsEyebrow">CUSTOMER WORKSPACE</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      <div className="merchantDocsHeaderArt" aria-hidden="true">
        <span className="merchantDocsHeaderPlanet" />
        <span className="merchantDocsHeaderOrbit" />
        <span className="merchantDocsHeaderMark">
          <SmartToyOutlined />
        </span>
        <span className="merchantDocsHeaderSpark merchantDocsHeaderSpark--one">
          ✦
        </span>
        <span className="merchantDocsHeaderSpark merchantDocsHeaderSpark--two">
          ✦
        </span>
      </div>
    </header>
  );
}

export default function CustomerWorkspacePreviewPanel({
  section = "agents",
}: {
  section?: PreviewSection;
}) {
  const { t } = useTranslation();
  const isMessages = section === "messages";

  return (
    <main className="merchantDocs customerWorkspaceMockPanel">
      <WorkspacePreviewHeader
        title={isMessages ? "Messages" : "AI agent access"}
        description={
          isMessages
            ? "Keep up with the stores you follow and the people behind your orders."
            : "Your connected shopping assistants, access scopes, and recent activity."
        }
      />
      {isMessages ? (
        <section
          className="customerWorkspaceMockSection"
          aria-labelledby="previewMessagesHeading"
        >
          <div className="customerWorkspaceMockSectionHeading">
            <div>
              <span className="customerWorkspaceMockEyebrow">INBOX</span>
              <h2 id="previewMessagesHeading">Recent conversations</h2>
            </div>
            <span className="customerWorkspaceMockCount">2</span>
          </div>
          <ul className="customerWorkspaceMockMessages">
            {mockMessages.map((message) => (
              <li key={message.store}>
                <span className="customerWorkspaceMockMessageAvatar">
                  {message.store.slice(0, 1)}
                </span>
                <span className="customerWorkspaceMockMessageBody">
                  <span className="customerWorkspaceMockMessageMeta">
                    <strong>{message.store}</strong>
                    <time>{message.time}</time>
                  </span>
                  <strong>{message.subject}</strong>
                  <span>{message.preview}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <>
          <section
            className="customerWorkspaceMockStats"
            aria-label="Workspace overview"
          >
            <article>
              <span className="customerWorkspaceMockStatIcon">
                <SmartToyOutlined aria-hidden="true" />
              </span>
              <span className="customerWorkspaceMockStatLabel">
                Active integrations
              </span>
              <strong>2</strong>
              <span className="customerWorkspaceMockStatNote">
                Both connected
              </span>
            </article>
            <article>
              <span className="customerWorkspaceMockStatIcon">
                <KeyOutlined aria-hidden="true" />
              </span>
              <span className="customerWorkspaceMockStatLabel">
                Requests this month
              </span>
              <strong>248</strong>
              <span className="customerWorkspaceMockStatNote">
                Across your agents
              </span>
            </article>
            <article>
              <span className="customerWorkspaceMockStatIcon">
                <ScheduleOutlined aria-hidden="true" />
              </span>
              <span className="customerWorkspaceMockStatLabel">
                Last activity
              </span>
              <strong className="customerWorkspaceMockStatTime">2 min</strong>
              <span className="customerWorkspaceMockStatNote">Just now</span>
            </article>
          </section>
          <section
            className="customerWorkspaceMockSection"
            aria-labelledby="previewAgentsHeading"
          >
            <div className="customerWorkspaceMockSectionHeading">
              <div>
                <span className="customerWorkspaceMockEyebrow">
                  YOUR CONNECTIONS
                </span>
                <h2 id="previewAgentsHeading">Connected agents</h2>
              </div>
              <span className="customerWorkspaceMockCount">2</span>
            </div>
            <ul className="customerWorkspaceMockAgents">
              {mockAgents.map((agent) => (
                <li key={agent.name}>
                  <div className="customerWorkspaceMockAgentTop">
                    <div className="customerWorkspaceMockAgentIdentity">
                      <span className="customerWorkspaceMockAgentIcon">
                        <SmartToyOutlined aria-hidden="true" />
                      </span>
                      <span>
                        <strong>{agent.name}</strong>
                        <small>{agent.detail}</small>
                      </span>
                    </div>
                    <span className="customerWorkspaceMockStatus">
                      <CheckCircleOutlineRounded aria-hidden="true" />
                      Connected
                    </span>
                  </div>
                  <div className="customerWorkspaceMockAgentDetails">
                    <span className="customerWorkspaceMockKey">
                      <KeyOutlined aria-hidden="true" />
                      {agent.key}
                    </span>
                    <span className="customerWorkspaceMockScopes">
                      {agent.scopes.map((scope) => (
                        <span key={scope}>{scope}</span>
                      ))}
                    </span>
                    <span className="customerWorkspaceMockLastUsed">
                      <ScheduleOutlined aria-hidden="true" />
                      Used {agent.lastUsed}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </section>
          <section
            className="customerWorkspaceMockSection customerWorkspaceMockActivity"
            aria-labelledby="previewActivityHeading"
          >
            <div className="customerWorkspaceMockSectionHeading">
              <div>
                <span className="customerWorkspaceMockEyebrow">
                  LAST 30 DAYS
                </span>
                <h2 id="previewActivityHeading">Recent activity</h2>
              </div>
              <span className="customerWorkspaceMockActivityTotal">
                248 requests
              </span>
            </div>
            <ul>
              {mockActivity.map((item) => (
                <li key={item.title}>
                  <span className="customerWorkspaceMockActivityMark">
                    <CheckCircleOutlineRounded aria-hidden="true" />
                  </span>
                  <span>
                    <strong>{item.title}</strong>
                    <small>{item.detail}</small>
                  </span>
                  <time>{item.time}</time>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
      <p className="customerWorkspaceMockNotice">
        {t("pagesText.merchantSidebar.workspace")} · Preview data only
      </p>
    </main>
  );
}
