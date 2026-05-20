import React from "react";
import { createPortal } from "react-dom";
import { useDispatch, useSelector } from "react-redux";
import { removeToast } from "../../features/toast/toastSlice";
import styles from "./ToastContainer.module.css";

const icons = {
  success: "✓",
  error: "✕",
  info: "ℹ",
};

const ToastContainer = () => {
  const dispatch = useDispatch();
  const items = useSelector((s) => s.toast.items);

  if (!items.length) return null;

  return createPortal(
    <div className={styles.viewport} aria-live="polite" aria-relevant="additions">
      {items.map((t) => (
        <div
          key={t.id}
          className={`${styles.toast} ${styles[t.type] || styles.info}`}
          role="status"
        >
          <span className={styles.icon} aria-hidden="true">
            {icons[t.type] || icons.info}
          </span>
          <span className={styles.message}>{t.message}</span>
          <button
            type="button"
            className={styles.close}
            onClick={() => dispatch(removeToast(t.id))}
            aria-label="Закрыть"
          >
            ×
          </button>
        </div>
      ))}
    </div>,
    document.body,
  );
};

export default ToastContainer;
