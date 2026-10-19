import { useState, type FormEvent } from "react";
import { useTranslation } from "../../i18n";
import FlagOutlinedIcon from "@mui/icons-material/FlagOutlined";
import { showToast } from "../../lib/toastStore";
import { reportTarget, type ReportTargetType } from "../../api/reportApi";
import SharedDialog from "../SharedDialog/SharedDialog";
import "./ReportModal.scss";

const REASON_MAX_LENGTH = 300;

interface ReportModalProps {
  open: boolean;
  onClose: () => void;
  targetType: ReportTargetType;
  targetId: string | number;
  title: string;
  reasons: string[];
}

// Report dialog for products and stores: quick-select chips fill a
// required reason. Reporting only; there's no block or hide.
const ReportModal = ({
  open,
  onClose,
  targetType,
  targetId,
  title,
  reasons,
}: ReportModalProps) => {
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { t } = useTranslation();
  if (!open) return null;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!reason.trim()) {
      showToast(t("report.reasonRequired"), "error");
      return;
    }
    setSubmitting(true);
    try {
      // The API returns 200 with a specific message when this account already
      // has an open report on this target, so check for it rather than showing
      // the success toast.
      const response = await reportTarget({ targetType, targetId, reason });
      const alreadyReported =
        response?.message === "You've already reported this.";
      showToast(
        alreadyReported ? t("report.alreadyReported") : t("report.submitted"),
        alreadyReported ? "info" : "success",
      );
      setReason("");
      onClose();
    } catch (err: unknown) {
      const caught = err as {
        response?: { data?: { message?: unknown } };
      };
      const apiMessage = caught?.response?.data?.message;
      showToast(
        typeof apiMessage === "string" && apiMessage.trim()
          ? apiMessage
          : t("report.failed"),
        "error",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SharedDialog
      open={open}
      busy={submitting}
      onClose={onClose}
      aria-labelledby="reportModalTitle"
      slotProps={{ paper: { className: "reportModal" } }}
    >
      <div className="reportModalHeader">
        <div className="reportModalTitle">
          <span className="reportModalIcon">
            <FlagOutlinedIcon fontSize="small" />
          </span>
          <h3 id="reportModalTitle">{title}</h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          aria-label={t("report.close")}
        >
          ×
        </button>
      </div>
      <p>{t("report.intro")}</p>
      <form onSubmit={handleSubmit}>
        <div
          className="reasonChips"
          role="group"
          aria-label={t("report.commonReasons")}
        >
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
          {t("report.reason")}
          <textarea
            id="reportReasonInput"
            value={reason}
            onChange={(event) =>
              setReason(event.target.value.slice(0, REASON_MAX_LENGTH))
            }
            placeholder={t("report.placeholder")}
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
            {t("report.cancel")}
          </button>
          <button
            type="submit"
            className="reportSubmitBtn"
            disabled={submitting || !reason.trim()}
          >
            {submitting ? t("report.submitting") : t("report.submit")}
          </button>
        </div>
      </form>
    </SharedDialog>
  );
};

export default ReportModal;
