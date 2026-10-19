import SharedDialog from "../../components/SharedDialog/SharedDialog";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { MessageGraphic } from "./MessagePrimitives";
import type { FormEventHandler, Ref, RefObject } from "react";

interface ComposeBuyerDialogProps {
  open: boolean;
  composing: boolean;
  onClose: () => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
  usernameRef: RefObject<HTMLInputElement | null>;
  username: string;
  setUsername: (value: string) => void;
  error: string | null;
}

export default function ComposeBuyerDialog({
  open,
  composing,
  onClose,
  onSubmit,
  usernameRef,
  username,
  setUsername,
  error,
}: ComposeBuyerDialogProps) {
  const { t } = useTranslation();
  return (
    <SharedDialog
      open={open}
      busy={composing}
      onClose={onClose}
      aria-label={t("merchant.composeBuyerDialog.messageABuyer")}
      slotProps={{ paper: { className: "merchantComposeDialog" } }}
    >
      <form className="merchantComposeForm" onSubmit={onSubmit}>
        <div className="merchantComposeIntro">
          <div className="merchantComposeGraphic" aria-hidden="true">
            <MessageGraphic />
            <span className="merchantComposePulse merchantComposePulse--one" />
            <span className="merchantComposePulse merchantComposePulse--two" />
            <span className="merchantComposePulse merchantComposePulse--three" />
          </div>
          <div>
            <h3>{t("merchant.composeBuyerDialog.messageABuyer")}</h3>
            <p>{t("merchant.composeBuyerDialog.enterTheirUsernameToStart")}</p>
          </div>
        </div>
        <div className="merchantComposeField">
          <label htmlFor="merchant-compose-username">
            {t("merchant.composeBuyerDialog.buyerUsername")}
          </label>
          <input
            id="merchant-compose-username"
            ref={usernameRef as Ref<HTMLInputElement>}
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            placeholder={t("merchant.composeBuyerDialog.eGAlexMorgan")}
            maxLength={100}
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-describedby="merchant-compose-hint"
            disabled={composing}
          />
          <span id="merchant-compose-hint">
            {t("merchant.composeBuyerDialog.useTheUsernameShownOn")}
          </span>
        </div>
        {error && (
          <div className="merchantComposeError" role="alert">
            {error}
          </div>
        )}
        <div className="merchantComposeButtons">
          <button
            type="button"
            className="merchantComposeCancelBtn"
            onClick={onClose}
            disabled={composing}
          >
            {t("merchant.composeBuyerDialog.cancel")}
          </button>
          <button
            type="submit"
            className="merchantComposeSubmitBtn"
            disabled={composing || !username.trim()}
          >
            {composing ? (
              <>
                <span className="merchantSpinner" />
                <span>{t("merchant.composeBuyerDialog.starting")}</span>
              </>
            ) : (
              "Start conversation"
            )}
          </button>
        </div>
      </form>
    </SharedDialog>
  );
}
