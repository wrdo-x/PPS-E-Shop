import React from "react";
import { Link } from "react-router-dom";
import styles from "./ProductCard.module.css";
import { getImageUrl, handleImageError } from "../../utils/imageHelper";

const API_URL = "http://localhost:5000";

const ProductCard = ({ product }) => {
  const {
    id,
    name,
    price,
    old_price,
    rating = 4.5,
    review_count = 0,
    image,
    in_stock = true,
  } = product;

  const discount = old_price
    ? Math.round(((old_price - price) / old_price) * 100)
    : 0;

  return (
    <div className={styles.card}>
      <Link to={`/product/${id}`} className={styles.link}>
        <div className={styles.imageContainer}>
          <img
            src={getImageUrl(product.image)}
            alt={product.name}
            className={styles.productImage}
            onError={handleImageError}
            loading="lazy"
          />
          {discount > 0 && (
            <span className={styles.discountBadge}>-{discount}%</span>
          )}
          {!in_stock && (
            <span className={styles.stockBadge}>Нет в наличии</span>
          )}
        </div>

        <div className={styles.content}>
          <h3 className={styles.title}>{name}</h3>

          <div className={styles.rating}>{/* звезды рейтинга */}</div>

          <div className={styles.prices}>
            <span className={styles.currentPrice}>
              {price?.toLocaleString()} ₽
            </span>
            {old_price && (
              <span className={styles.oldPrice}>
                {old_price.toLocaleString()} ₽
              </span>
            )}
          </div>
        </div>
      </Link>
    </div>
  );
};

export default ProductCard;
