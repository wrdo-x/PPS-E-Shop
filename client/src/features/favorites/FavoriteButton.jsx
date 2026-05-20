import React, { useState } from "react";
import toast from "../../features/toast/toast";
import { useDispatch, useSelector } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";
import api from "../../services/api";
import { getAccessToken } from "../../utils/authStorage";
import { addFavoriteId, removeFavoriteId } from "./favoritesSlice";
import styles from "./FavoriteButton.module.css";

function HeartIcon({ filled }) {
  return (
    <svg
      className={styles.icon}
      viewBox="0 0 24 24"
      width="22"
      height="22"
      aria-hidden="true"
    >
      <path
        d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const FavoriteButton = ({ productId, className = "", size = "md" }) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [busy, setBusy] = useState(false);

  const id = Number(productId);
  const isFavorite = useSelector((s) =>
    Number.isFinite(id) && id > 0 ? s.favorites.ids.includes(id) : false,
  );

  const toggle = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!Number.isFinite(id) || id <= 0 || busy) return;

    if (!getAccessToken()) {
      navigate("/login", {
        state: { from: location.pathname, message: "Войдите, чтобы добавить в избранное" },
      });
      return;
    }

    setBusy(true);
    const wasFavorite = isFavorite;
    if (wasFavorite) dispatch(removeFavoriteId(id));
    else dispatch(addFavoriteId(id));

    try {
      const data = await api.toggleFavorite(id);
      if (data?.favorited) dispatch(addFavoriteId(id));
      else dispatch(removeFavoriteId(id));
    } catch {
      if (wasFavorite) dispatch(addFavoriteId(id));
      else dispatch(removeFavoriteId(id));
    } finally {
      setBusy(false);
    }
  };

  if (!Number.isFinite(id) || id <= 0) return null;

  const sizeClass = size === "sm" ? styles.btnSm : styles.btnMd;

  return (
    <button
      type="button"
      className={`${styles.btn} ${sizeClass} ${isFavorite ? styles.active : ""} ${className}`.trim()}
      onClick={toggle}
      disabled={busy}
      aria-pressed={isFavorite}
      aria-label={isFavorite ? "Убрать из избранного" : "Добавить в избранное"}
      title={isFavorite ? "В избранном" : "В избранное"}
    >
      <HeartIcon filled={isFavorite} />
    </button>
  );
};

export default FavoriteButton;
