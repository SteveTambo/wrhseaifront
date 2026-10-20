import { useEffect, useRef } from "react";
import { useTranslation } from "../../i18n";
import type {
  Dispatch,
  FormEvent,
  KeyboardEvent as ReactKeyboardEvent,
  RefObject,
  SetStateAction,
} from "react";
import CloseIcon from "@mui/icons-material/Close";
import SupportAgentOutlinedIcon from "@mui/icons-material/SupportAgentOutlined";
import AssistantComposer from "./AssistantComposer";
import AssistantProductResults from "./AssistantProductResults";
import type {
  AssistantMessage,
  SupportChatState,
} from "./assistantSupportSession";

const SUPPORT_BUBBLE: Record<"USER" | "ADMIN" | "SYSTEM", string> = {
  USER: "buyer",
  ADMIN: "assistant",
  SYSTEM: "system",
};

interface AssistantPanelProps {
  support: SupportChatState | null;
  inSupport: boolean;
  confirmingEnd: boolean;
  handleEndChat: () => Promise<void>;
  isSending: boolean;
  composingSupport: boolean;
  setComposingSupport: Dispatch<SetStateAction<boolean>>;
  setError: Dispatch<SetStateAction<string | null>>;
  setOpen: Dispatch<SetStateAction<boolean>>;
  error: string | null;
  messages: AssistantMessage[];
  messageEndRef: RefObject<HTMLDivElement>;
  supportAvailable: boolean;
  merchantMode: boolean;
  scanSupported: boolean;
  setScannerOpen: Dispatch<SetStateAction<boolean>>;
  draft: string;
  setDraft: Dispatch<SetStateAction<string>>;
  handleKeyDown: (event: ReactKeyboardEvent<HTMLInputElement>) => void;
  placeholder: string;
  handleSend: (event: FormEvent<HTMLFormElement>) => void;
  scannerOpen: boolean;
  handleScanned: (value: string) => void;
}

function AssistantMessages({
  support,
  messages,
  composingSupport,
  isSending,
  error,
  messageEndRef,
  onClose,
}: Pick<
  AssistantPanelProps,
  | "support"
  | "messages"
  | "composingSupport"
  | "isSending"
  | "error"
  | "messageEndRef"
> & { onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <div
      className="assistantMessages"
      role="log"
      aria-live="polite"
      aria-label={t("ui.assistantPanel.conversation")}
    >
      {support ? (
        support.messages.map((message) => (
          <div
            className={`assistantBubble ${SUPPORT_BUBBLE[message.sender]}`}
            key={message.id}
          >
            {message.body}
          </div>
        ))
      ) : (
        <>
          {messages.map((message) => (
            <div className={`assistantBubble ${message.role}`} key={message.id}>
              {message.text}
              {message.products && (
                <AssistantProductResults
                  products={message.products}
                  onSelect={onClose}
                />
              )}
            </div>
          ))}
          {composingSupport && (
            <div className="assistantBubble assistant">
              {t("ui.assistantPanel.tellUsWhatYouNeed")}
            </div>
          )}
        </>
      )}
      {isSending && <div className="assistantBubble assistant typing">…</div>}
      {error && <div className="assistantBubble error">{error}</div>}
      <div ref={messageEndRef} />
    </div>
  );
}

export default function AssistantPanel(props: AssistantPanelProps) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const { scannerOpen, setOpen } = props;
  useEffect(() => {
    if (window.matchMedia?.("(pointer: fine)").matches)
      inputRef.current?.focus();
  }, []);
  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape" && !scannerOpen) {
        event.preventDefault();
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [scannerOpen, setOpen]);

  return (
    <div
      className="assistantPanel"
      role="dialog"
      aria-modal="false"
      aria-label={
        props.inSupport
          ? t("ui.assistantPanel.wrhseSupportChat")
          : t("ui.assistantPanel.wrhseAssistant")
      }
    >
      <div className="assistantHeader">
        <span>
          {props.inSupport
            ? t("ui.assistantPanel.wrhseSupport")
            : t("ui.assistantPanel.wrhseAssistant2")}
        </span>
        <div className="assistantHeaderActions">
          {props.support && (
            <button
              type="button"
              className={`assistantEndBtn${props.confirmingEnd ? " confirming" : ""}`}
              onClick={props.handleEndChat}
              disabled={props.isSending}
            >
              {props.confirmingEnd
                ? t("ui.assistantPanel.endDelete")
                : t("ui.assistantPanel.endChat")}
            </button>
          )}
          {props.composingSupport && !props.support && (
            <button
              type="button"
              className="assistantEndBtn"
              onClick={() => {
                props.setComposingSupport(false);
                props.setError(null);
              }}
            >
              {t("ui.assistantPanel.back")}
            </button>
          )}
          <button
            type="button"
            className="assistantClose"
            onClick={() => props.setOpen(false)}
            aria-label={t("ui.assistantPanel.closeAssistant")}
          >
            <CloseIcon fontSize="small" />
          </button>
        </div>
      </div>

      {props.support && (
        <div className="assistantSupportStatus" role="status">
          {props.support.status === "ACTIVE"
            ? t("ui.assistantPanel.youReChattingWithWrhse")
            : t("ui.assistantPanel.waitingForASupportAgent")}
        </div>
      )}
      <AssistantMessages
        support={props.support}
        messages={props.messages}
        composingSupport={props.composingSupport}
        isSending={props.isSending}
        error={props.error}
        messageEndRef={props.messageEndRef}
        onClose={() => props.setOpen(false)}
      />

      {!props.inSupport && props.supportAvailable && (
        <button
          type="button"
          className="assistantSupportEntry"
          onClick={() => {
            props.setComposingSupport(true);
            props.setError(null);
          }}
        >
          <SupportAgentOutlinedIcon fontSize="small" />{" "}
          {t("ui.assistantPanel.talkToAPerson")}
        </button>
      )}
      <AssistantComposer
        inSupport={props.inSupport}
        merchantMode={props.merchantMode}
        scanSupported={props.scanSupported}
        isSending={props.isSending}
        inputRef={inputRef}
        scannerOpen={props.scannerOpen}
        setScannerOpen={props.setScannerOpen}
        draft={props.draft}
        setDraft={props.setDraft}
        handleKeyDown={props.handleKeyDown}
        placeholder={props.placeholder}
        handleSend={props.handleSend}
        handleScanned={props.handleScanned}
      />
    </div>
  );
}
