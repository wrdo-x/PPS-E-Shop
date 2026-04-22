import React from "react";
import { Link } from "react-router-dom";
import QuantityStepper from "../../features/cart/QuantityStepper";
import { getImageUrl, handleImageError } from "../../utils/imageHelper";
import styles from "./ProductLineItem.module.css";

const nf = new Intl.NumberFormat("ru-RU");

const ProductLineItem = ({ item, mode = "readonly", onRemove }) => {
  const id = Number(item?.id ?? item?.product_id);
  const name = String(item?.name || item?.product_name || "").trim() || "Товар";
  const qty = Number(item?.quantity || 0);
  const price = Number(item?.price || 0);
  const lineTotal = Number(item?.total || price * qty || 0);
  const maxQ = item?.availableQuantity;

  return (
    <article className={`${styles.card} ${mode === "mini" ? styles.cardMini : ""}`}>
      <Link to={id > 0 ? `/product/${id}` : "#"}>
        <img
          src={getImageUrl(item?.image)}
          alt={name}
          className={styles.thumb}
          onError={handleImageError}
        />
      </Link>
      <div className={styles.body}>
        <h3 className={styles.name}>
          <Link to={id > 0 ? `/product/${id}` : "#"}>{name}</Link>
        </h3>
        <p className={styles.meta}>{nf.format(price)} ₽ за шт.</p>
        {typeof maxQ === "number" && mode === "cart" && (
          <p className={styles.stockHint}>Доступно на складе: {maxQ} шт.</p>
        )}
        <p className={styles.lineTotal}>Сумма: {nf.format(lineTotal)} ₽</p>
      </div>
      <div className={styles.rowActions}>
        {mode === "cart" || mode === "mini" ? (
          <>
            <QuantityStepper
              productId={id}
              quantity={qty}
              maxQuantity={typeof maxQ === "number" ? maxQ : undefined}
              size={mode === "mini" ? "sm" : "md"}
            />
            {mode === "cart" && typeof onRemove === "function" && (
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => onRemove(id)}
                style={{ borderColor: "var(--danger-color)", color: "var(--danger-color)" }}
                title="Удалить товар"
              >
                Удалить
              </button>
            )}
          </>
        ) : (
          <div className={styles.readonlyQty}>{qty} шт.</div>
        )}
      </div>
    </article>
  );
};

export default ProductLineItem;
