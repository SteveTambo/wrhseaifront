import type { ComponentType, ReactNode } from "react";
import { cloudinaryUrl } from "../../../lib/cloudinaryImage";
import { buildSolscanTxUrl } from "../../../lib/solanaCluster";
import type { AdPhoto, AdSubmission } from "../../../api/advertisingApi";
import {
  DISPLAY_LABEL,
  PHOTO_LABEL,
  monthLabel,
  nairobiDate,
} from "../../../lib/adMonths";

type SubmissionListKind = "submitted" | "accepted" | "rejected";
type BadgeTone = "pending" | "ok" | "live" | "no";

const EMPTY: Record<SubmissionListKind, string> = {
  submitted:
    "Nothing is waiting for review. Photos you submit appear here until we have looked at them.",
  accepted: "No accepted photos yet.",
  rejected: "No rejected submissions.",
};

function Badge({ tone, children }: { tone: BadgeTone; children: ReactNode }) {
  return <span className={`adBadge adBadge--${tone}`}>{children}</span>;
}

function PhotoCard({
  photo,
  children,
}: {
  photo: AdPhoto;
  children?: ReactNode;
}) {
  return (
    <figure className="adPhotoCard">
      <img src={cloudinaryUrl(photo.url, 400)} alt="" loading="lazy" />
      <figcaption>{children}</figcaption>
    </figure>
  );
}

function Receipt({
  payment,
}: {
  payment: NonNullable<AdSubmission["payment"]> | null | undefined;
}) {
  if (!payment) return null;
  return (
    <p className="adReceipt">
      Paid {payment.amountUsdc} USDC on {nairobiDate(payment.paidAt)}
      {payment.txSignature && (
        <>
          {" "}
          ·{" "}
          <a
            href={buildSolscanTxUrl(payment.txSignature)}
            target="_blank"
            rel="noopener noreferrer"
          >
            Receipt {payment.txSignature.slice(0, 8)}…
          </a>
        </>
      )}
    </p>
  );
}

function SubmittedCard({ submission }: { submission: AdSubmission }) {
  return (
    <article className="adSubmission">
      <header>
        <h3>{monthLabel(submission.month)}</h3>
        <Badge tone="pending">In review</Badge>
      </header>
      <p className="adMeta">Submitted {nairobiDate(submission.submittedAt)}</p>
      <div className="adPhotoGrid">
        {submission.photos.map((photo) => (
          <PhotoCard key={photo.id} photo={photo} />
        ))}
      </div>
      <Receipt payment={submission.payment} />
    </article>
  );
}

function AcceptedCard({ submission }: { submission: AdSubmission }) {
  return (
    <article className="adSubmission">
      <header>
        <h3>{monthLabel(submission.month)}</h3>
        <Badge tone="ok">Accepted</Badge>
      </header>
      <p className="adMeta">Added {nairobiDate(submission.reviewedAt)}</p>
      <div className="adPhotoGrid">
        {submission.photos.map((photo) => (
          <PhotoCard key={photo.id} photo={photo}>
            {photo.status === "ACCEPTED" && photo.placement ? (
              <>
                <Badge
                  tone={
                    photo.placement.displayStatus === "LIVE" ? "live" : "ok"
                  }
                >
                  {(photo.placement.displayStatus &&
                    DISPLAY_LABEL[photo.placement.displayStatus]) ??
                    "Accepted"}
                </Badge>
                <span className="adDates">
                  {photo.placement.endedAt
                    ? `${nairobiDate(photo.placement.startsAt)} to ${nairobiDate(photo.placement.endedAt)}`
                    : `From ${nairobiDate(photo.placement.startsAt)}, until a new photo takes this slot`}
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

function RejectedCard({ submission }: { submission: AdSubmission }) {
  return (
    <article className="adSubmission">
      <header>
        <h3>{monthLabel(submission.month)}</h3>
        <Badge tone="no">Rejected</Badge>
      </header>
      <p className="adMeta">Rejected {nairobiDate(submission.reviewedAt)}</p>
      <div className="adPhotoGrid">
        {submission.photos.map((photo) => (
          <PhotoCard key={photo.id} photo={photo}>
            {photo.reviewNote && (
              <span className="adReason">{photo.reviewNote}</span>
            )}
          </PhotoCard>
        ))}
      </div>
      {submission.reviewNote && (
        <p className="adReason">{submission.reviewNote}</p>
      )}
      <p className="adMeta">
        The fee is non-refundable. You can submit new photos for any month still
        open.
      </p>
    </article>
  );
}

const CARD: Record<
  SubmissionListKind,
  ComponentType<{ submission: AdSubmission }>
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
}: {
  kind: SubmissionListKind;
  submissions: AdSubmission[];
}) {
  const rows = submissions.filter((row) => row.status === STATUS[kind]);
  const Card = CARD[kind];
  if (!rows.length) return <p className="adEmpty">{EMPTY[kind]}</p>;
  return (
    <div className="adList">
      {rows.map((row) => (
        <Card key={row.id} submission={row} />
      ))}
    </div>
  );
}
