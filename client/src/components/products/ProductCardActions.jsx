import React from "react";
import FavoriteButton from "../../features/favorites/FavoriteButton";
import ProductCartActions from "../../features/cart/ProductCartActions";
import styles from "./ProductCardActions.module.css";

const ProductCardActions = ({ product, addToCartLabel }) => {
  if (!product) return null;

  return (
    <div className={`${styles.row} ${styles.compact}`}>
      <FavoriteButton productId={product.id} size="sm" className={styles.heart} />
      <div className={styles.cart}>
        <ProductCartActions
          product={product}
          addToCartLabel={addToCartLabel}
          compact
        />
      </div>
    </div>
  );
};

export default ProductCardActions;
