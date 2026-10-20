import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { saveNewsletterState } from "../../api/newsletterApi";
import { useTranslation } from "../../i18n";
import { useNewsletterInvitation } from "./useNewsletterInvitation";
import { useNewsletterSubmit } from "./useNewsletterSubmit";
import NewsletterDialogContent from "./NewsletterDialogContent";
import "./NewsletterDialog.scss";

export default function NewsletterDialog() {
  const { t } = useTranslation();
  const interestLabels: Record<string, string> = {
    Mens: t("newsletter.interests.Mens"),
    Womens: t("newsletter.interests.Womens"),
    Kids: t("newsletter.interests.Kids"),
  };
  const { pathname } = useLocation();
  const eligible =
    pathname === "/" || /^\/(area|store|product)\//.test(pathname);
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [interests, setInterests] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  useNewsletterInvitation(eligible, setOpen);

  const close = () => {
    if (!sent) saveNewsletterState({ dismissedAt: Date.now() });
    setOpen(false);
  };

  // Leaving with Back while it is open counts as a dismissal, so it can't
  // reappear when the buyer returns to a shopping page.
  useEffect(() => {
    if (open && !eligible) close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eligible]);

  const submit = useNewsletterSubmit({
    email,
    interests,
    sending,
    setSending,
    setSent,
    setError,
  });

  if (!open) return null;

  return (
    <NewsletterDialogContent
      sent={sent}
      close={close}
      email={email}
      setEmail={setEmail}
      interests={interests}
      setInterests={setInterests}
      sending={sending}
      error={error}
      submit={submit}
      interestLabels={interestLabels}
    />
  );
}
