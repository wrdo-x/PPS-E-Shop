import React from "react";
import styles from "./ProductSkeleton.module.css";

const ProductSkeleton = () => {
  return (
    <div className={styles.skeleton}>
      <div className={styles.image} />
      <div className={styles.content}>
        <div className={styles.title} />
        <div className={styles.rating} />
        <div className={styles.price} />
      </div>
      <div className={styles.button} />
    </div>
  );
};

export default ProductSkeleton;
