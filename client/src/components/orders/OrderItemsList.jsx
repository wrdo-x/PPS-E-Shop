import React from "react";
import ProductLineItem from "../products/ProductLineItem";
import styles from "./OrderItemsList.module.css";

const OrderItemsList = ({ items = [] }) => {
  if (!Array.isArray(items) || items.length === 0) return null;
  return (
    <div className={styles.list}>
      {items.map((item, idx) => (
        <ProductLineItem
          key={item?.id || `${item?.product_id}-${idx}`}
          item={item}
          mode="readonly"
        />
      ))}
    </div>
  );
};

export default OrderItemsList;
