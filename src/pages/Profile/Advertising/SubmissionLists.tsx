import type { ComponentType, ReactNode } from "react";
import { useTranslation } from "../../../i18n";
import { cloudinaryUrl } from "../../../lib/cloudinaryImage";
import { buildSolscanTxUrl } from "../../../lib/solanaCluster";
import type { AdPhoto, AdSubmission } from "../../../api/advertisingApi";
import AdPhotoLinkEditor from "./AdPhotoLinkEditor";
import {
  DISPLAY_LABEL,
  PHOTO_LABEL,
  monthLabel,
  nairobiDate,
} from "../../../lib/adMonths";

type SubmissionListKind = "submitted" | "accepted" | "rejected";
type BadgeTone = "pending" | "ok" | "live" | "no";

function Badge({ tone, children }: { tone: BadgeTone; children: ReactNode }) {
  return <span className={`adBadge adBadge--${tone}`}>{children}</span>;
}

function PhotoCard({
  photo,
  submissionId,
  onChanged,
  children,
}: {
  photo: AdPhoto;
  submissionId: string;
  onChanged: () => void;
  children?: ReactNode;
}) {
  return (
    <figure className="adPhotoCard">
      <img src={cloudinaryUrl(photo.url, 400)} alt="" loading="lazy" />
      <figcaption>
        {children}
        <AdPhotoLinkEditor
          submissionId={submissionId}
          photoId={photo.id}
          photoPosition={photo.position}
          link={photo.link ?? null}
          onSaved={onChanged}
        />
      </figcaption>
    </figure>
  );
}

function Receipt({
  payment,
}: {
  payment: NonNullable<AdSubmission["payment"]> | null | undefined;
}) {
  const { t } = useTranslation();
  if (!payment) return null;
  return (
    <p className="adReceipt">
      {t("ads.paidOn", {
        amount: payment.amountUsdc,
        date: nairobiDate(payment.paidAt),
      })}
      {payment.txSignature && (
        <>
          {" "}
          ·{" "}
          <a
            href={buildSolscanTxUrl(payment.txSignature)}
            target="_blank"
            rel="noopener noreferrer"
          >
            {t("ads.receipt", { id: payment.txSignature.slice(0, 8) })}
          </a>
        </>
      )}
    </p>
  );
}

function SubmittedCard({
  submission,
  onChanged,
}: {
  submission: AdSubmission;
  onChanged: () => void;
}) {
  const { t } = useTranslation();
  return (
    <article className="adSubmission">
      <header>
        <h3>{monthLabel(submission.month)}</h3>
        <Badge tone="pending">{t("ads.inReview")}</Badge>
      </header>
      <p className="adMeta">Submitted {nairobiDate(submission.submittedAt)}</p>
      <div className="adPhotoGrid">
        {submission.photos.map((photo) => (
          <PhotoCard
            key={photo.id}
            photo={photo}
            submissionId={submission.id}
            onChanged={onChanged}
          />
        ))}
      </div>
      <Receipt payment={submission.payment} />
    </article>
  );
}

function AcceptedCard({
  submission,
  onChanged,
}: {
  submission: AdSubmission;
  onChanged: () => void;
}) {
  const { t } = useTranslation();
  return (
    <article className="adSubmission">
      <header>
        <h3>{monthLabel(submission.month)}</h3>
        <Badge tone="ok">{t("ads.accepted")}</Badge>
      </header>
      <p className="adMeta">Added {nairobiDate(submission.reviewedAt)}</p>
      <div className="adPhotoGrid">
        {submission.photos.map((photo) => (
          <PhotoCard
            key={photo.id}
            photo={photo}
            submissionId={submission.id}
            onChanged={onChanged}
          >
            {photo.status === "ACCEPTED" && photo.placement ? (
              <>
                <Badge
                  tone={
                    photo.placement.displayStatus === "LIVE" ? "live" : "ok"
                  }
                >
                  {(photo.placement.displayStatus &&
                    DISPLAY_LABEL[photo.placement.displayStatus]) ??
                    t("ads.accepted")}
                </Badge>
                <span className="adDates">
                  {photo.placement.endedAt
                    ? t("ads.placementRange", {
                        from: nairobiDate(photo.placement.startsAt),
                        to: nairobiDate(photo.placement.endedAt),
                      })
                    : t("ads.placementOpen", {
                        from: nairobiDate(photo.placement.startsAt),
                      })}
                </span>
              </>
            ) : (
              <>
                <Badge tone="no">{PHOTO_LABEL[photo.status]}</Badge>
                {photo.reviewNote && (
                  <span className="adReason">{photo.reviewNote}</span>
                )}
              </>
            )}
          </PhotoCard>
        ))}
      </div>
      <Receipt payment={submission.payment} />
    </article>
  );
}

function RejectedCard({
  submission,
  onChanged,
}: {
  submission: AdSubmission;
  onChanged: () => void;
}) {
  const { t } = useTranslation();
  return (
    <article className="adSubmission">
      <header>
        <h3>{monthLabel(submission.month)}</h3>
        <Badge tone="no">{t("ads.rejected")}</Badge>
      </header>
      <p className="adMeta">
        {t("ads.rejectedOn", { date: nairobiDate(submission.reviewedAt) })}
      </p>
      <div className="adPhotoGrid">
        {submission.photos.map((photo) => (
          <PhotoCard
            key={photo.id}
            photo={photo}
            submissionId={submission.id}
            onChanged={onChanged}
          >
            {photo.reviewNote && (
              <span className="adReason">{photo.reviewNote}</span>
            )}
          </PhotoCard>
        ))}
      </div>
      {submission.reviewNote && (
        <p className="adReason">{submission.reviewNote}</p>
      )}
      <p className="adMeta">{t("ads.nonRefundable")}</p>
    </article>
  );
}

const CARD: Record<
  SubmissionListKind,
  ComponentType<{ submission: AdSubmission; onChanged: () => void }>
> = {
  submitted: SubmittedCard,
  accepted: AcceptedCard,
  rejected: RejectedCard,
};
const STATUS: Record<
  SubmissionListKind,
  Extract<AdSubmission["status"], "SUBMITTED" | "ACCEPTED" | "REJECTED">
> = {
  submitted: "SUBMITTED",
  accepted: "ACCEPTED",
  rejected: "REJECTED",
};

// One of the three history lists, newest first.
export default function SubmissionList({
  kind,
  submissions,
  onChanged,
}: {
  kind: SubmissionListKind;
  submissions: AdSubmission[];
  onChanged: () => void;
}) {
  const { t } = useTranslation();
  const empty = {
    submitted: t("ads.emptySubmitted"),
    accepted: t("ads.emptyAccepted"),
    rejected: t("ads.emptyRejected"),
  };
  const rows = submissions.filter((row) => row.status === STATUS[kind]);
  const Card = CARD[kind];
  if (!rows.length) return <p className="adEmpty">{empty[kind]}</p>;
  return (
    <div className="adList">
      {rows.map((row) => (
        <Card key={row.id} submission={row} onChanged={onChanged} />
      ))}
    </div>
  );
}
