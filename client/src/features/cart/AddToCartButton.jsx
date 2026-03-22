import React from "react";
import { useDispatch } from "react-redux";
import { addToCart } from "./cartSlice";

const AddToCartButton = ({ product, className = "", label }) => {
  const labelText = label ?? "В корзину";
  const dispatch = useDispatch();

  const add = () => {
    if (!product) return;
    dispatch(
      addToCart({
        id: product.id,
        name: product.name,
        price: product.price,
        image: product.image,
        availableQuantity:
          typeof product.quantity === "number" ? product.quantity : undefined,
      }),
    );
  };

  return (
    <button
      type="button"
      className={`btn btn-primary ${className}`}
      onClick={add}
      disabled={typeof product?.quantity === "number" && product.quantity <= 0}
      title={
        typeof product?.quantity === "number" && product.quantity <= 0
          ? "Нет в наличии"
          : undefined
      }
    >
      {labelText}
    </button>
  );
};

export default AddToCartButton;

