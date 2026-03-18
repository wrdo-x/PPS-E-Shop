import React from "react";
import { useDispatch } from "react-redux";
import { decrementItem, incrementItem } from "./cartSlice";

const QuantityStepper = ({ productId, quantity = 0, maxQuantity, size = "md" }) => {
  const dispatch = useDispatch();

  const padding = size === "sm" ? "6px 10px" : "8px 12px";
  const isMax =
    typeof maxQuantity === "number" &&
    Number.isFinite(maxQuantity) &&
    quantity >= maxQuantity;

  return (
    <div style={{ display: "flex", gap: 8, alignItems: "center", justifyContent: "center" }}>
      <button
        type="button"
        className="btn btn-outline"
        style={{ padding, lineHeight: 1 }}
        onClick={() => dispatch(decrementItem(productId))}
        aria-label="Уменьшить количество"
      >
        −
      </button>
      <span style={{ minWidth: 28, textAlign: "center", fontWeight: 600 }}>
        {quantity}
      </span>
      <button
        type="button"
        className="btn btn-outline"
        style={{ padding, lineHeight: 1 }}
        onClick={() => dispatch(incrementItem(productId))}
        aria-label="Увеличить количество"
        disabled={isMax}
        title={isMax ? "Достигнут лимит по складу" : undefined}
      >
        +
      </button>
    </div>
  );
};

export default QuantityStepper;

