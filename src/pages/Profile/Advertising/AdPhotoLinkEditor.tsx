import { useEffect, useState, type FormEvent } from "react";
import { Alert, Button, TextField } from "@mui/material";
import { updateAdPhotoLink } from "../../../api/advertisingApi";
import { useTranslation } from "../../../i18n";
import { apiErrorMessage } from "../../../lib/apiErrorMessage";
import { isSafeAdLink } from "../../../lib/adLink";

interface Props {
  submissionId: string;
  photoId: string;
  photoPosition: number;
  link: string | null;
  onSaved: () => void;
}

export default function AdPhotoLinkEditor({
  submissionId,
  photoId,
  photoPosition,
  link,
  onSaved,
}: Props) {
  const { t } = useTranslation();
  const [value, setValue] = useState(link ?? "");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setValue(link ?? "");
  }, [link]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalized = value.trim();
    if (normalized && !isSafeAdLink(normalized)) {
      setError(t("ads.invalidLink"));
      return;
    }

    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      await updateAdPhotoLink(submissionId, photoId, normalized || null);
      setValue(normalized);
      setSaved(true);
      onSaved();
    } catch (caught) {
      setError(apiErrorMessage(caught, t("ads.linkSaveFailed")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className="adPhotoLinkEditor"
      onSubmit={(event) => void submit(event)}
    >
      <TextField
        size="small"
        type="url"
        label={t("ads.linkForPhoto", { index: photoPosition })}
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          setSaved(false);
          setError(null);
        }}
        slotProps={{ htmlInput: { maxLength: 2048 } }}
        helperText={t("ads.linkHelp")}
        error={Boolean(error)}
      />
      <Button
        type="submit"
        size="small"
        disabled={busy || value.trim() === (link ?? "")}
      >
        {t("ads.saveLink")}
      </Button>
      {saved && <span role="status">{t("ads.linkSaved")}</span>}
      {error && <Alert severity="error">{error}</Alert>}
    </form>
  );
}
