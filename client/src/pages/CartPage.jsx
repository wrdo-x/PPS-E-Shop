import React, { useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import Layout from "../components/layout/Layout";
import { clearCart, removeFromCart } from "../features/cart/cartSlice";
import ProductLineItem from "../components/products/ProductLineItem";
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
                {items.map((item) => (
                  <ProductLineItem
                    key={item.id}
                    item={item}
                    mode="cart"
                    onRemove={(id) => dispatch(removeFromCart(id))}
                  />
                ))}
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
