import React from "react";
import styles from "./ConfirmDialog.module.css";

const ConfirmDialog = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  danger = false,
}) => {
  if (!isOpen) return null;

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.dialog} onClick={(e) => e.stopPropagation()}>
        <h3 className={styles.title}>{title}</h3>
        <p className={styles.message}>{message}</p>

        <div className={styles.actions}>
          <button className={styles.cancelButton} onClick={onClose}>
            Отмена
          </button>
          <button
            className={danger ? styles.dangerButton : styles.confirmButton}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {danger ? "Удалить" : "Подтвердить"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmDialog;
