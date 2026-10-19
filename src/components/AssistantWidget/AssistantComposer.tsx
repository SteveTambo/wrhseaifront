import type {
  Dispatch,
  FormEvent,
  KeyboardEvent,
  RefObject,
  SetStateAction,
} from "react";
import { useTranslation } from "../../i18n";
import QrCodeScannerIcon from "@mui/icons-material/QrCodeScanner";
import SendIcon from "@mui/icons-material/Send";
import AssistantScanner from "./AssistantScanner";

interface AssistantComposerProps {
  inSupport: boolean;
  merchantMode: boolean;
  scanSupported: boolean;
  isSending: boolean;
  inputRef: RefObject<HTMLInputElement>;
  scannerOpen: boolean;
  setScannerOpen: Dispatch<SetStateAction<boolean>>;
  draft: string;
  setDraft: Dispatch<SetStateAction<string>>;
  handleKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
  placeholder: string;
  handleSend: (event: FormEvent<HTMLFormElement>) => void;
  handleScanned: (value: string) => void;
}

export default function AssistantComposer({
  inSupport,
  merchantMode,
  scanSupported,
  isSending,
  inputRef,
  scannerOpen,
  setScannerOpen,
  draft,
  setDraft,
  handleKeyDown,
  placeholder,
  handleSend,
  handleScanned,
}: AssistantComposerProps) {
  const { t } = useTranslation();
  return (
    <>
      <form className="assistantInputRow" onSubmit={handleSend}>
        {!inSupport && merchantMode && scanSupported && (
          <button
            type="button"
            className="assistantScanBtn"
            onClick={() => setScannerOpen(true)}
            disabled={isSending}
            aria-label={t("ui.assistantComposer.scanATicket")}
          >
            <QrCodeScannerIcon fontSize="small" />
          </button>
        )}
        <input
          ref={inputRef}
          type="text"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={isSending}
          aria-label={
            inSupport
              ? t("ui.assistantComposer.yourMessage")
              : t("ui.assistantComposer.yourQuestion")
          }
          maxLength={inSupport ? 2000 : 500}
        />
        <button
          type="submit"
          disabled={isSending || !draft.trim()}
          aria-label={t("ui.assistantComposer.send")}
        >
          <SendIcon fontSize="small" />
        </button>
      </form>
      <AssistantScanner
        open={scannerOpen}
        onDetected={handleScanned}
        onClose={() => setScannerOpen(false)}
      />
    </>
  );
}
