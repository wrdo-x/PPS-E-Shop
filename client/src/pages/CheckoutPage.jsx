import React, { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useSearchParams } from "react-router-dom";
import { store } from "../app/store";
import Layout from "../components/layout/Layout";
import { clearCart } from "../features/cart/cartSlice";
import { syncCartStock } from "../features/cart/syncCartStock";
import api from "../services/api";
import styles from "./CheckoutPage.module.css";

const LAST_ORDER_KEY = "lastCheckoutOrderNumber";

function statusUi(status) {
  switch (status) {
    case "paid":
      return { label: "Оплачен", className: styles.pillPaid };
    case "reserved":
      return { label: "Зарезервирован", className: styles.pillReserved };
    case "cancelled":
      return { label: "Отменён", className: styles.pillCancelled };
    case "pending_payment":
      return { label: "Ожидает оплаты", className: styles.pillPending };
    default:
      return { label: status || "—", className: styles.pillPending };
  }
}

const CheckoutPage = () => {
  const dispatch = useDispatch();
  const [searchParams] = useSearchParams();
  const { items, totalAmount } = useSelector((s) => s.cart);
  const [stockMessage, setStockMessage] = useState(null);
  const [checking, setChecking] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState("card_online");
  const [pickupMethod] = useState("pickup");
  const [success, setSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [activeOrderNumber, setActiveOrderNumber] = useState(() => {
    return searchParams.get("order") || localStorage.getItem(LAST_ORDER_KEY) || "";
  });
  const [activeOrderStatus, setActiveOrderStatus] = useState("");
  const [statusLoading, setStatusLoading] = useState(false);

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
            "Наличие изменилось: количество в заказе приведено к доступному на складе.",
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

  const fetchStatus = async (orderNumber, { silent } = {}) => {
    if (!orderNumber) return;
    if (!silent) setStatusLoading(true);
    try {
      const data = await api.getOrderPaymentStatus(orderNumber);
      const status = data?.order?.status || "";
      setActiveOrderStatus(status);

      if (status === "paid") {
        setSuccess(`Заказ ${orderNumber} оплачен. Спасибо!`);
        setStockMessage(null);
        dispatch(clearCart());
      } else if (status === "reserved") {
        setSuccess(`Заказ ${orderNumber} зарезервирован. Оплата при получении.`);
        setStockMessage(null);
        dispatch(clearCart());
      } else if (status === "cancelled") {
        setStockMessage(`Платеж по заказу ${orderNumber} отменен.`);
      }
    } catch (e) {
      setActiveOrderStatus("");
      setStockMessage(e?.message || "Не удалось получить статус оплаты заказа.");
    } finally {
      if (!silent) setStatusLoading(false);
    }
  };

  useEffect(() => {
    const orderNumber = searchParams.get("order");
    if (!orderNumber) return;
    setActiveOrderNumber(orderNumber);
    localStorage.setItem(LAST_ORDER_KEY, orderNumber);
    (async () => {
      await fetchStatus(orderNumber);
    })();
  }, [dispatch, searchParams]);

  useEffect(() => {
    if (!activeOrderNumber) return;
    // Можно вручную обновлять статус кнопкой; автополлинг убрали, т.к. онлайн-оплата по ТЗ всегда успешна.
  }, [activeOrderNumber, activeOrderStatus]);

  const canSubmit = items.length > 0 && !checking && !submitting;
  const formattedTotal = useMemo(
    () => new Intl.NumberFormat("ru-RU").format(totalAmount || 0),
    [totalAmount],
  );

  const submitOrder = async (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setSuccess("");
    try {
      const response = await api.createYooPayment({
        paymentMethod,
        items: items.map((item) => ({ id: item.id, quantity: item.quantity })),
      });
      const orderNumber = response?.order?.order_number || "";
      if (orderNumber) {
        setActiveOrderNumber(orderNumber);
        localStorage.setItem(LAST_ORDER_KEY, orderNumber);
      }

      if (paymentMethod === "card_online" && response?.confirmationUrl) {
        window.location.assign(response.confirmationUrl);
        return;
      }
      if (paymentMethod === "card_online") {
        throw new Error("Не удалось получить ссылку на оплату");
      }

      setActiveOrderStatus(response?.order?.status || "");
      if ((response?.order?.status || "") === "reserved") {
        setSuccess(
          `Заказ ${response?.order?.order_number || ""} зарезервирован. Оплата при получении. Способ получения: Самовывоз.`,
        );
      } else {
        setSuccess(
          `Заказ ${response?.order?.order_number || ""} оформлен. Способ получения: Самовывоз.`,
        );
      }
      dispatch(clearCart());
    } catch (error) {
      setStockMessage(
        error?.message || "Не удалось создать платеж. Попробуйте еще раз.",
      );
    } finally {
      setSubmitting(false);
    }
  };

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

          {success && (
            <div className={styles.success} role="status">
              {success}
            </div>
          )}

          {activeOrderNumber && (
            <section className={styles.block}>
              <h2 className={styles.blockTitle}>Заказ</h2>
              <div className={styles.orderBox}>
                <div className={styles.orderRow}>
                  <div className={styles.orderMeta}>
                    <div className={styles.muted}>Номер заказа</div>
                    <div className={styles.orderNumber}>{activeOrderNumber}</div>
                  </div>
                  <div className={styles.orderActions}>
                    {(() => {
                      const ui = statusUi(activeOrderStatus);
                      return (
                    <span
                      className={[styles.pill, ui.className].join(" ")}
                      title="Статус заказа из БД"
                    >
                      Статус: <strong>{ui.label}</strong>
                    </span>
                      );
                    })()}
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => fetchStatus(activeOrderNumber)}
                      disabled={statusLoading}
                    >
                      {statusLoading ? "Проверяем..." : "Проверить статус"}
                    </button>
                  </div>
                </div>
              </div>
            </section>
          )}

          {!items.length ? (
            <p className={styles.muted}>
              Корзина пуста. Добавьте товары и вернитесь к оплате.
            </p>
          ) : (
            <form className={styles.form} onSubmit={submitOrder}>
              <section className={styles.block}>
                <h2 className={styles.blockTitle}>Способ получения</h2>
                <label className={styles.option}>
                  <input
                    type="radio"
                    name="pickup"
                    value="pickup"
                    checked={pickupMethod === "pickup"}
                    readOnly
                  />
                  <span>Самовывоз (единственный доступный способ)</span>
                </label>
              </section>

              <section className={styles.block}>
                <h2 className={styles.blockTitle}>Способ оплаты</h2>
                {[
                  { value: "card_online", label: "Карта (онлайн)" },
                  { value: "on_delivery", label: "Оплата при получении" },
                ].map((m) => (
                  <label key={m.value} className={styles.option}>
                    <input
                      type="radio"
                      name="payment_method"
                      value={m.value}
                      checked={paymentMethod === m.value}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                    />
                    <span>{m.label}</span>
                  </label>
                ))}
              </section>

              <section className={styles.block}>
                <h2 className={styles.blockTitle}>Итог</h2>
                <div className={styles.totalRow}>
                  <span>К оплате</span>
                  <strong>{formattedTotal} ₽</strong>
                </div>
              </section>

              <button className="btn btn-primary" type="submit" disabled={!canSubmit}>
                {submitting ? "Оформляем заказ..." : "Подтвердить заказ"}
              </button>
            </form>
          )}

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

function paymentMethodLabel(value) {
  switch (value) {
    case "card_online":
      return "Карта (онлайн)";
    case "on_delivery":
      return "Оплата при получении";
    default:
      return "Не выбран";
  }
}

export default CheckoutPage;
