import React, { useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import Layout from "../components/layout/Layout";
import { clearCart, removeFromCart } from "../features/cart/cartSlice";
import QuantityStepper from "../features/cart/QuantityStepper";
import { getImageUrl, handleImageError } from "../utils/imageHelper";
import styles from "./CartPage.module.css";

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
      <div className="container">
        <div className={styles.page}>
          <div className={styles.header}>
            <h1 className={styles.title}>Корзина</h1>
            <div className={styles.actions}>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => dispatch(clearCart())}
                disabled={!items?.length}
              >
                Очистить
              </button>
            </div>
          </div>

          {!items?.length ? (
            <div className={styles.empty}>
              <p>В корзине пока ничего нет.</p>
              <Link to="/">Перейти в каталог</Link>
            </div>
          ) : (
            <div className={styles.layout}>
              <div className={styles.list}>
                {items.map((item) => {
                  const lineTotal = (item.price || 0) * (item.quantity || 0);
                  const maxQ = item.availableQuantity;
                  return (
                    <article key={item.id} className={styles.card}>
                      <Link to={`/product/${item.id}`}>
                        <img
                          src={getImageUrl(item.image)}
                          alt=""
                          className={styles.thumb}
                          onError={handleImageError}
                        />
                      </Link>
                      <div className={styles.body}>
                        <h2 className={styles.name}>
                          <Link to={`/product/${item.id}`}>{item.name}</Link>
                        </h2>
                        <p className={styles.meta}>
                          {new Intl.NumberFormat("ru-RU").format(
                            item.price || 0,
                          )}{" "}
                          ₽ за шт.
                        </p>
                        {typeof maxQ === "number" && (
                          <p className={styles.stockHint}>
                            Доступно на складе: {maxQ} шт.
                          </p>
                        )}
                        <p className={styles.lineTotal}>
                          Сумма:{" "}
                          {new Intl.NumberFormat("ru-RU").format(lineTotal)} ₽
                        </p>
                      </div>
                      <div className={styles.rowActions}>
                        <QuantityStepper
                          productId={item.id}
                          quantity={item.quantity}
                          maxQuantity={
                            typeof maxQ === "number" ? maxQ : undefined
                          }
                          size="md"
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
                    </article>
                  );
                })}
              </div>

              <aside className={styles.summary}>
                <h2 className={styles.summaryTitle}>Ваш заказ</h2>
                <div className={styles.summaryRow}>
                  <span>Товаров</span>
                  <span>{totalQuantity} шт.</span>
                </div>
                <div className={styles.summaryTotal}>
                  <span>Итого</span>
                  <span>{formattedTotal} ₽</span>
                </div>
                <Link
                  to="/checkout"
                  className={`btn btn-primary ${styles.checkoutBtn}`}
                >
                  Оформить заказ
                </Link>
                <Link to="/" className={styles.continue}>
                  ← Продолжить покупки
                </Link>
              </aside>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
};

export default CartPage;
