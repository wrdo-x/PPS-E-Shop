import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { store } from "../app/store";
import Layout from "../components/layout/Layout";
import { syncCartStock } from "../features/cart/syncCartStock";
import styles from "./CheckoutPage.module.css";

const CheckoutPage = () => {
  const dispatch = useDispatch();
  const items = useSelector((s) => s.cart.items);
  const [stockMessage, setStockMessage] = useState(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const cartItems = store.getState().cart.items;
      if (!cartItems.length) {
        setChecking(false);
        return;
      }
      setChecking(true);
      try {
        const r = await syncCartStock(dispatch, cartItems);
        if (cancelled) return;
        if (!r.allOk) {
          setStockMessage(
            "Наличие изменилось: количество в заказе приведено к доступному на складе. Оформление будет возможно после реализации оплаты и резерва на сервере.",
          );
        } else {
          setStockMessage(null);
        }
      } catch {
        if (!cancelled) {
          setStockMessage(
            "Не удалось проверить остатки. Повторите попытку или вернитесь в корзину.",
          );
        }
      } finally {
        if (!cancelled) setChecking(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [dispatch]);

  return (
    <Layout>
      <div className="container">
        <div className={styles.page}>
          <h1 className={styles.title}>Оформление заказа</h1>

          {checking && (
            <p className={styles.muted}>Проверка наличия на складе…</p>
          )}

          {stockMessage && (
            <div className={styles.alert} role="status">
              {stockMessage}
            </div>
          )}

          <p className={styles.muted}>
            Страница в разработке. Итоговая покупка должна проходить на сервере
            в одной транзакции: блокировка строки товара (
            <code>SELECT … FOR UPDATE</code>
            ), проверка <code>quantity</code>, списание и создание заказа — тогда
            при одновременной покупке последней единицы выиграет тот запрос, что
            первым закоммитит транзакцию; остальные получат отказ или уменьшение
            количества.
          </p>

          <div className={styles.actions}>
            <Link className="btn btn-outline" to="/cart">
              Вернуться в корзину
            </Link>
            {!items.length && (
              <span className={styles.hint}>Корзина пуста — добавьте товары.</span>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default CheckoutPage;
