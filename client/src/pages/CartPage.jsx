import React, { useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import Layout from "../components/layout/Layout";
import {
  clearCart,
  removeFromCart,
} from "../features/cart/cartSlice";
import QuantityStepper from "../features/cart/QuantityStepper";

const CartPage = () => {
  const dispatch = useDispatch();
  const { items, totalQuantity, totalAmount } = useSelector(
    (state) => state.cart,
  );

  const formattedTotal = useMemo(() => {
    return new Intl.NumberFormat("ru-RU").format(totalAmount || 0);
  }, [totalAmount]);

  return (
    <Layout>
      <div className="container" style={{ padding: "24px 0" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <h1 style={{ margin: 0 }}>Корзина</h1>
          <div style={{ marginLeft: "auto" }}>
            <button
              className="btn btn-outline"
              onClick={() => dispatch(clearCart())}
              disabled={!items?.length}
            >
              Очистить
            </button>
          </div>
        </div>

        {!items?.length ? (
          <div style={{ marginTop: 16 }}>
            <p>Корзина пуста.</p>
            <Link to="/">Перейти к покупкам</Link>
          </div>
        ) : (
          <>
            <div style={{ marginTop: 16 }}>
              <p style={{ margin: 0 }}>
                <strong>Товаров:</strong> {totalQuantity}
              </p>
              <p style={{ margin: 0 }}>
                <strong>Итого:</strong> {formattedTotal} ₽
              </p>
            </div>

            <div style={{ marginTop: 16, display: "grid", gap: 12 }}>
              {items.map((item) => (
                <div
                  key={item.id}
                  style={{
                    border: "1px solid #e5e7eb",
                    borderRadius: 8,
                    padding: 12,
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                  }}
                >
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600 }}>{item.name}</div>
                    <div style={{ opacity: 0.8 }}>
                      {new Intl.NumberFormat("ru-RU").format(item.price || 0)} ₽
                      {" · "}
                      {item.quantity} шт.
                    </div>
                  </div>

                  <QuantityStepper
                    productId={item.id}
                    quantity={item.quantity}
                    maxQuantity={
                      typeof item.availableQuantity === "number"
                        ? item.availableQuantity
                        : undefined
                    }
                    size="sm"
                  />

                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => dispatch(removeFromCart(item.id))}
                    style={{
                      borderColor: "var(--danger-color)",
                      color: "var(--danger-color)",
                    }}
                    title="Удалить товар из корзины"
                  >
                    Удалить
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </Layout>
  );
};

export default CartPage;

