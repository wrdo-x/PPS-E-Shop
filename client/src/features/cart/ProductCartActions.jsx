import React, { useMemo } from "react";
import { useSelector } from "react-redux";
import AddToCartButton from "./AddToCartButton";
import QuantityStepper from "./QuantityStepper";

const ProductCartActions = ({ product, addToCartLabel, compact = false }) => {
  const items = useSelector((s) => s.cart.items);

  const qty = useMemo(() => {
    const found = items.find((i) => i.id === product?.id);
    return found?.quantity || 0;
  }, [items, product?.id]);

  if (!product) return null;

  if (qty > 0) {
    return (
      <QuantityStepper
        productId={product.id}
        quantity={qty}
        size={compact ? "card" : "md"}
        maxQuantity={
          typeof product.quantity === "number" ? product.quantity : undefined
        }
      />
    );
  }

  return (
    <AddToCartButton
      product={product}
      label={addToCartLabel}
    />
  );
};

export default ProductCartActions;

