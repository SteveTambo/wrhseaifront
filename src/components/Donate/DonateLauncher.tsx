import { useState } from "react";
import type { ComponentType } from "react";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import { useTranslation } from "../../i18n";
import "./DonateTrigger.scss";

type DonateProps = {
  store: { id: string | number; name: string };
  autoOpen?: boolean;
};

const loadDonate = () => import("./Donate");

// The Donate button on a store page. The checkout behind it (payment hooks,
// wallet and scan steps, the form's selects) is about as large as the store
// page itself, and most visitors never tap the button, so it loads on the
// first tap (or when the pointer or focus arrives, to hide the wait). The
// button here and the one inside Donate share their markup, so nothing moves
// when one replaces the other.
const DonateLauncher = ({ store }: Pick<DonateProps, "store">) => {
  const { t } = useTranslation();
  const [Donate, setDonate] = useState<ComponentType<DonateProps> | null>(null);
  const [loading, setLoading] = useState(false);

  const open = () => {
    setLoading(true);
    loadDonate()
      .then((module) => setDonate(() => module.default))
      .catch(() => setLoading(false));
  };

  if (Donate) return <Donate store={store} autoOpen />;
  return (
    <button
      type="button"
      className="donateTrigger"
      onClick={open}
      onPointerEnter={loadDonate}
      onFocus={loadDonate}
      aria-busy={loading || undefined}
    >
      <FavoriteBorderIcon fontSize="inherit" /> {t("donate.button")}
    </button>
  );
};

export default DonateLauncher;
