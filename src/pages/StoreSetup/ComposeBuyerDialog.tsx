import SharedDialog from "../../components/SharedDialog/SharedDialog";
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
  return (
    <SharedDialog
      open={open}
      busy={composing}
      onClose={onClose}
      aria-label="Message a buyer"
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
            <h3>Message a buyer</h3>
            <p>Enter their username to start a conversation.</p>
          </div>
        </div>
        <div className="merchantComposeField">
          <label htmlFor="merchant-compose-username">Buyer username</label>
          <input
            id="merchant-compose-username"
            ref={usernameRef as Ref<HTMLInputElement>}
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            placeholder="e.g. alex.morgan"
            maxLength={100}
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-describedby="merchant-compose-hint"
            disabled={composing}
          />
          <span id="merchant-compose-hint">
            Use the username shown on the buyer&apos;s account.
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
            Cancel
          </button>
          <button
            type="submit"
            className="merchantComposeSubmitBtn"
            disabled={composing || !username.trim()}
          >
            {composing ? (
              <>
                <span className="merchantSpinner" />
                <span>Starting...</span>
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
