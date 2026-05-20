import React, { useCallback, useEffect, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { decrementItem, incrementItem, setItemQuantity } from "./cartSlice";
import styles from "./QuantityStepper.module.css";

const MAX_INPUT_LEN = 5;

function normalizeQuantity(raw, maxQuantity) {
  const trimmed = String(raw ?? "").trim();
  if (trimmed === "") return null;
  let n = parseInt(trimmed.replace(/\D/g, ""), 10);
  if (!Number.isFinite(n)) return null;
  n = Math.max(1, Math.floor(n));
  if (
    typeof maxQuantity === "number" &&
    Number.isFinite(maxQuantity)
  ) {
    n = Math.min(n, Math.floor(maxQuantity));
  }
  return n;
}

const QuantityStepper = ({
  productId,
  quantity = 0,
  maxQuantity,
  size = "md",
}) => {
  const dispatch = useDispatch();
  const focusedRef = useRef(false);
  const [text, setText] = useState(String(quantity));

  const padding =
    size === "sm" ? "4px 6px" : size === "card" ? "6px 10px" : "8px 12px";
  const inputClass =
    size === "sm"
      ? `${styles.input} ${styles.inputSm}`
      : size === "card"
        ? `${styles.input} ${styles.inputCard}`
        : `${styles.input} ${styles.inputMd}`;
  const wrapClass =
    size === "card" ? `${styles.wrap} ${styles.wrapCard}` : styles.wrap;

  const isMax =
    typeof maxQuantity === "number" &&
    Number.isFinite(maxQuantity) &&
    quantity >= maxQuantity;

  const commitFromString = useCallback(
    (raw) => {
      const n = normalizeQuantity(raw, maxQuantity);
      if (n === null) {
        setText(String(quantity));
        return;
      }
      if (n !== quantity) {
        dispatch(setItemQuantity({ id: productId, quantity: n }));
      }
      setText(String(n));
    },
    [dispatch, productId, quantity, maxQuantity],
  );

  useEffect(() => {
    if (focusedRef.current) return;
    setText(String(quantity));
  }, [quantity]);

  const handleFocus = () => {
    focusedRef.current = true;
  };

  const handleBlur = (e) => {
    focusedRef.current = false;
    const raw = e?.target?.value ?? text;
    commitFromString(raw);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      commitFromString(e.currentTarget.value);
      e.currentTarget.blur();
    }
  };

  const handleInputChange = (e) => {
    const digits = e.target.value.replace(/\D/g, "").slice(0, MAX_INPUT_LEN);
    setText(digits);
  };

  const maxHint =
    typeof maxQuantity === "number" && Number.isFinite(maxQuantity)
      ? `До ${maxQuantity} шт. (остаток с карточки товара; перед оплатой — проверка на сервере)`
      : "Остаток на карточке неизвестен — лимит при оплате на сервере";

  return (
    <div className={wrapClass}>
      <button
        type="button"
        className={`btn btn-outline ${styles.btn}`}
        style={{ padding, lineHeight: 1 }}
        onClick={() => dispatch(decrementItem(productId))}
        aria-label="Уменьшить количество"
      >
        −
      </button>
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="off"
        className={inputClass}
        value={text}
        onChange={handleInputChange}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        aria-label="Количество"
        title={maxHint}
        maxLength={MAX_INPUT_LEN}
      />
      <button
        type="button"
        className={`btn btn-outline ${styles.btn}`}
        style={{ padding, lineHeight: 1 }}
        onClick={() => dispatch(incrementItem(productId))}
        aria-label="Увеличить количество"
        disabled={isMax}
        title={isMax ? "Достигнут лимит по складу" : maxHint}
      >
        +
      </button>
    </div>
  );
};

export default QuantityStepper;
