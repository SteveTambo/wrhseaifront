import React from "react";
import FlagOutlinedIcon from "@mui/icons-material/FlagOutlined";
import { toast, ToastContainer } from "react-toastify";
import { reportTarget } from "../../api/reportApi";
import "react-toastify/dist/ReactToastify.css";
import "./ReportModal.scss";

const REASON_MAX_LENGTH = 300;

// Shared report dialog for both Product and Store pages (see Product.jsx /
// Store.jsx) — same "quick-select chips fill a required textarea" pattern
// as cradleaifront's singlePage.jsx report modal, adapted to WRHSE's two
// target types. Deliberately no block/hide counterpart: a Store isn't a
// person a buyer can mutually block, and hiding it from just this browser
// isn't a feature that's been asked for — this is purely "flag it, for the
// record," matching what a report is on Cradle too.
const ReportModal = ({ open, onClose, targetType, targetId, title, reasons }) => {
  const [reason, setReason] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const toastId = `report-toast-${targetType.toLowerCase()}`;

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!reason.trim()) {
      toast.error("Please enter a reason for the report.", { containerId: toastId });
      return;
    }
    setSubmitting(true);
    try {
      await reportTarget({ targetType, targetId, reason });
      toast.success("Report submitted successfully!", { containerId: toastId });
      setReason("");
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to submit report.", {
        containerId: toastId,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="reportModalOverlay" onClick={onClose}>
        <div className="reportModal" onClick={(e) => e.stopPropagation()}>
          <div className="reportModalHeader">
            <div className="reportModalTitle">
              <span className="reportModalIcon">
                <FlagOutlinedIcon fontSize="small" />
              </span>
              <h3>{title}</h3>
            </div>
            <button type="button" onClick={onClose} aria-label="Close">
              ×
            </button>
          </div>
          <p>
            Help us understand what's wrong. Pick a reason below or describe
            it in your own words.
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
                onChange={(e) => setReason(e.target.value.slice(0, REASON_MAX_LENGTH))}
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

      <ToastContainer
        containerId={toastId}
        position="top-right"
        autoClose={3000}
        hideProgressBar={false}
        newestOnTop
        closeOnClick
        pauseOnHover
        draggable
        theme="light"
      />
    </>
  );
};

export default ReportModal;
