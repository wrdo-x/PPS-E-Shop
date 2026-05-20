import React from "react";
import ProductCard from "./ProductCard";
import ProductSkeleton from "./ProductSkeleton";
import styles from "./ProductGrid.module.css";

const ProductGrid = ({
  products,
  loading,
  error,
  renderActions,
  emptyLabel = "Товары не найдены",
  openCardsInNewTab = false,
}) => {
  if (loading) {
    return (
      <div className={styles.grid}>
        {[...Array(8)].map((_, index) => (
          <ProductSkeleton key={index} />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.error}>
        <p>Произошла ошибка при загрузке товаров</p>
        <button
          onClick={() => window.location.reload()}
          className={styles.retryBtn}
        >
          Попробовать снова
        </button>
      </div>
    );
  }

  if (!products || products.length === 0) {
    return (
      <div className={styles.empty}>
        <p>😕 {emptyLabel}</p>
      </div>
    );
  }

  return (
    <div className={styles.grid}>
      {products.map((product) => (
        <ProductCard
          key={product.id}
          product={product}
          actions={renderActions ? renderActions(product) : null}
          openInNewTab={openCardsInNewTab}
        />
      ))}
    </div>
  );
};

export default ProductGrid;
