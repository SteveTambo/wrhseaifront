import MarkChatUnreadOutlinedIcon from "@mui/icons-material/MarkChatUnreadOutlined";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { cloudinaryUrl } from "../../lib/cloudinaryImage";

const TIME_FORMAT = new Intl.DateTimeFormat(undefined, {
  hour: "numeric",
  minute: "2-digit",
});

/** @param {string|number|Date|null|undefined} value */
export function formatMessageTimestamp(
  value: string | number | Date | null | undefined,
) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return TIME_FORMAT.format(date);
}

interface StoreAvatarProps {
  store?: { logoUrl?: string | null; name?: string | null } | null;
  size?: number;
  className?: string;
}

export function StoreAvatar(props: StoreAvatarProps) {
  const { t } = useTranslation();
  const { store, size = 40, className = "" } = props;
  const imageUrl = store?.logoUrl ? cloudinaryUrl(store.logoUrl, size * 2) : "";
  if (imageUrl) {
    return (
      <img
        className={`merchantStoreAvatar ${className}`.trim()}
        src={imageUrl}
        alt={store?.name || t("merchant.messagePrimitives.store")}
        width={size}
        height={size}
        loading="lazy"
      />
    );
  }
  const fallback = (store?.name || "S").trim().charAt(0).toUpperCase() || "S";
  const avatarSizeClass = [36, 38].includes(size)
    ? `merchantStoreAvatar--size-${size}`
    : "";
  return (
    <span
      className={`merchantStoreAvatar merchantStoreAvatar--fallback ${avatarSizeClass} ${className}`.trim()}
      aria-label={store?.name || t("merchant.messagePrimitives.store")}
      title={store?.name || t("merchant.messagePrimitives.store")}
    >
      {fallback}
    </span>
  );
}

export function MessageGraphic() {
  return (
    <div className="merchantMessagesGraphic" aria-hidden="true">
      <span className="merchantMessagesGraphicBack" />
      <MarkChatUnreadOutlinedIcon />
    </div>
  );
}

export function MessagesSkeleton({ page = false }: { page?: boolean }) {
  const { t } = useTranslation();
  return (
    <section
      className={`merchantMessages merchantMessages--inbox${page ? " merchantMessages--page" : ""}`}
      aria-label={t("merchant.messagePrimitives.loadingMessages")}
    >
      <div className="merchantMessagesHeader">
        <div>
          <span className="merchantSkeletonLine merchantSkeletonLine--kicker" />
          <span className="merchantSkeletonLine merchantSkeletonLine--title" />
        </div>
        <span className="merchantSkeletonIcon" />
      </div>
      <div className="merchantMessagesLayout merchantMessagesLayout--skeleton">
        <div className="merchantConversationList">
          {[1, 2, 3].map((item) => (
            <div className="merchantConversationSkeleton" key={item}>
              <span />
              <span />
            </div>
          ))}
        </div>
        <div className="merchantConversationPanel merchantConversationPanel--skeleton">
          <span className="merchantSkeletonLine merchantSkeletonLine--conversationTitle" />
          <div className="merchantSkeletonBubbles">
            <span />
            <span />
            <span />
          </div>
          <span className="merchantSkeletonComposer" />
        </div>
      </div>
    </section>
  );
}
