import React, { Suspense, lazy } from "react";
import { useTranslation } from "../../i18n";
import ChatBubbleOutlineOutlinedIcon from "@mui/icons-material/ChatBubbleOutlineOutlined";
import CloseIcon from "@mui/icons-material/Close";
import { useAssistantWidget } from "./useAssistantWidget";
import "./assistantWidget.scss";

const AssistantPanel = lazy(() => import("./AssistantPanel"));

const AssistantWidget = () => {
  const { t } = useTranslation();
  const widget = useAssistantWidget();
  const support = widget.support;
  const agent = widget.agent;
  return (
    <div className="assistantWidget">
      {widget.open && (
        <Suspense fallback={null}>
          <AssistantPanel
            support={support.support}
            inSupport={support.inSupport}
            confirmingEnd={support.confirmingEnd}
            handleEndChat={support.handleEndChat}
            isSending={widget.isSending}
            composingSupport={support.composingSupport}
            setComposingSupport={support.setComposingSupport}
            setError={widget.setError}
            setOpen={widget.setOpen}
            error={widget.error}
            messages={widget.messages}
            messageEndRef={widget.messageEndRef}
            supportAvailable={support.supportAvailable}
            merchantMode={widget.merchantMode}
            agentChat={agent.agentChat}
            inAgent={agent.inAgent}
            composingAgent={agent.composingAgent}
            setComposingAgent={agent.setComposingAgent}
            showAgentEntry={agent.showEntry}
            agentOnline={Boolean(agent.presence?.online)}
            handleEndAgentChat={agent.handleEndChat}
            confirmingEndAgent={agent.confirmingEnd}
            scanSupported={widget.scanSupported}
            setScannerOpen={widget.setScannerOpen}
            draft={widget.draft}
            setDraft={widget.setDraft}
            handleKeyDown={widget.handleKeyDown}
            placeholder={widget.placeholder}
            handleSend={widget.handleSend}
            scannerOpen={widget.scannerOpen}
            handleScanned={widget.handleScanned}
          />
        </Suspense>
      )}
      <button
        ref={widget.launcherRef}
        type="button"
        className="assistantLauncher"
        onClick={() => widget.setOpen((previous) => !previous)}
        aria-label={
          widget.open
            ? t("ui.assistantWidget.closeAssistant")
            : support.hasUnread
              ? t("ui.assistantWidget.openAssistantNewMessageFrom")
              : t("ui.assistantWidget.openAssistant")
        }
      >
        {widget.open ? <CloseIcon /> : <ChatBubbleOutlineOutlinedIcon />}
        {support.hasUnread && !widget.open && (
          <span className="assistantUnread" aria-hidden="true" />
        )}
      </button>
    </div>
  );
};

export default AssistantWidget;
