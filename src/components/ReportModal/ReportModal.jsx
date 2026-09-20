import React from "react";
import FlagOutlinedIcon from "@mui/icons-material/FlagOutlined";
import { showToast } from "../../lib/toastStore";
import { reportTarget } from "../../api/reportApi";
import useBackButton from "../../hooks/useBackButton";
import useFocusTrap from "../../hooks/useFocusTrap";
import "./ReportModal.scss";

const REASON_MAX_LENGTH = 300;

// Shared report dialog for both Product and Store pages (see Product.jsx /
// Store.jsx) — same "quick-select chips fill a required textarea" pattern
// as cradleaifront's singlePage.jsx report modal, adapted to WRHSE's two
// target types. Deliberately no block/hide counterpart: a Store isn't a
// person a buyer can mutually block, and hiding it from just this browser
// isn't a feature that's been asked for — this is purely "flag it, for the
// record," matching what a report is on Cradle too.
const ReportModal = ({
  open,
  onClose,
  targetType,
  targetId,
  title,
  reasons,
}) => {
  const [reason, setReason] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const dialogRef = React.useRef(null);
  const previousFocusRef = React.useRef(null);

  // Android's back gesture dismisses the modal instead of navigating away
  // from the product/store page behind it. Declared before the early
  // return below so the hook order stays stable across renders -- passing
  // `open` is what makes it inactive while the modal is closed.
  useBackButton(open && !submitting, onClose);
  useFocusTrap(dialogRef, open);

  React.useEffect(() => {
    if (!open) return undefined;
    previousFocusRef.current = document.activeElement;
    dialogRef.current?.focus();
    const onKeyDown = (event) => {
      if (event.key === "Escape" && !submitting) onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      previousFocusRef.current?.focus?.();
    };
  }, [open, onClose, submitting]);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!reason.trim()) {
      showToast("Please enter a reason for the report.", "error");
      return;
    }
    setSubmitting(true);
    try {
      // The server responds 200 (not 201) with this exact message for a
      // genuine no-op — a still-open report this same account already
      // filed against this target. Axios treats any 2xx as success, and
      // the response body was never inspected here before, so this case
      // used to show the same "Report submitted successfully!" toast as
      // a real new submission, telling the buyer their report was
      // recorded when nothing new actually happened.
      const response = await reportTarget({ targetType, targetId, reason });
      const alreadyReported =
        response?.message === "You've already reported this.";
      showToast(
        alreadyReported
          ? "You've already reported this."
          : "Report submitted successfully!",
        alreadyReported ? "info" : "success",
      );
      setReason("");
      onClose();
    } catch (err) {
      showToast(
        err.response?.data?.message || "Failed to submit report.",
        "error",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="reportModalOverlay" onClick={onClose}>
      <div
        ref={dialogRef}
        className="reportModal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="reportModalTitle"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="reportModalHeader">
          <div className="reportModalTitle">
            <span className="reportModalIcon">
              <FlagOutlinedIcon fontSize="small" />
            </span>
            <h3 id="reportModalTitle">{title}</h3>
          </div>
          <button type="button" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        <p>
          Help us understand what's wrong. Pick a reason below or describe it in
          your own words.
        </p>
        <form onSubmit={handleSubmit}>
          <div className="reasonChips" role="group" aria-label="Common reasons">
            {reasons.map((r) => (
              <button
                key={r}
                type="button"
                className={`reasonChip${reason === r ? " reasonChip--active" : ""}`}
                onClick={() => setReason(r)}
                disabled={submitting}
              >
                {r}
              </button>
            ))}
          </div>
          <label className="reportTextareaLabel" htmlFor="reportReasonInput">
            Reason
            <textarea
              id="reportReasonInput"
              value={reason}
              onChange={(e) =>
                setReason(e.target.value.slice(0, REASON_MAX_LENGTH))
              }
              placeholder="Tell us what's wrong..."
              disabled={submitting}
              maxLength={REASON_MAX_LENGTH}
              required
            />
            <span className="reportCharCount">
              {reason.length}/{REASON_MAX_LENGTH}
            </span>
          </label>
          <div className="reportModalButtons">
            <button
              type="button"
              className="reportCancelBtn"
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="reportSubmitBtn"
              disabled={submitting || !reason.trim()}
            >
              {submitting ? "Submitting..." : "Submit Report"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ReportModal;
