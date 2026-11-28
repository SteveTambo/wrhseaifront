import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import FavoriteBorderRoundedIcon from "@mui/icons-material/FavoriteBorderRounded";
import FavoriteRoundedIcon from "@mui/icons-material/FavoriteRounded";
import { useLocation, useNavigate } from "react-router-dom";
import {
  addWishlistItem,
  fetchWishlist,
  removeWishlistItem,
  WISHLIST_QUERY_KEY,
  type WishlistFavorite,
} from "../../api/wishlistApi";
import useHydratedAuth from "../../hooks/useHydratedAuth";
import { showToast } from "../../lib/toastStore";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import "./WishlistFavoriteButton.scss";

interface WishlistFavoriteButtonProps {
  item: WishlistFavorite;
  className?: string;
}

export default function WishlistFavoriteButton({
  item,
  className = "",
}: WishlistFavoriteButtonProps) {
  const { t } = useTranslation();
  const { hydrated, isAuthenticated } = useHydratedAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const canAccessWishlist = import.meta.env.DEV || isAuthenticated;
  const wishlistQuery = useQuery({
    queryKey: WISHLIST_QUERY_KEY,
    queryFn: fetchWishlist,
    enabled: canAccessWishlist,
    staleTime: 30_000,
    retry: false,
  });
  const isSaved = wishlistQuery.data?.some(
    (saved) => saved.type === item.type && saved.id === item.id,
  );
  const actionKey = isSaved
    ? item.type === "product"
      ? "removeProduct"
      : "removeStore"
    : item.type === "product"
      ? "saveProduct"
      : "saveStore";
  const controlClass = className.includes("--card")
    ? "wishlistFavoriteControl wishlistFavoriteControl--card"
    : "wishlistFavoriteControl";

  const handleClick = async () => {
    if (!import.meta.env.DEV && (!hydrated || !isAuthenticated)) {
      navigate("/login", { state: { from: location } });
      return;
    }

    setBusy(true);
    setFailed(false);
    try {
      if (isSaved) {
        await removeWishlistItem(item.type, item.id);
      } else {
        await addWishlistItem({ type: item.type, id: item.id });
      }
      await queryClient.invalidateQueries({ queryKey: WISHLIST_QUERY_KEY });
      showToast(
        t(
          isSaved
            ? "pagesText.wishlist.favoriteRemoved"
            : "pagesText.wishlist.favoriteSaved",
          { name: item.type === "product" ? item.title : item.name },
        ),
        isSaved ? "info" : "success",
      );
    } catch {
      setFailed(true);
      showToast(t("pagesText.wishlist.favoriteError"), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <span className={controlClass}>
      <button
        type="button"
        className={`wishlistFavoriteToggle ${className}${isSaved ? " wishlistFavoriteToggle--isSaved" : ""}`}
        aria-label={
          busy
            ? t("pagesText.wishlist.favoriteSaving")
            : t(`pagesText.wishlist.${actionKey}`, {
                name: item.type === "product" ? item.title : item.name,
              })
        }
        aria-pressed={Boolean(isSaved)}
        aria-busy={busy}
        disabled={busy || (!import.meta.env.DEV && !hydrated)}
        onClick={() => void handleClick()}
      >
        {busy ? (
          <span className="wishlistFavoriteSpinner" aria-hidden="true" />
        ) : isSaved ? (
          <FavoriteRoundedIcon aria-hidden="true" />
        ) : (
          <FavoriteBorderRoundedIcon aria-hidden="true" />
        )}
      </button>
      {failed && (
        <span className="wishlistFavoriteError" role="alert">
          {t("pagesText.wishlist.favoriteError")}
        </span>
      )}
    </span>
  );
}
