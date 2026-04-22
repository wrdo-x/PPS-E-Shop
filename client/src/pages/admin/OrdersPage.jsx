import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import AdminLayout from "../../components/admin/AdminLayout";
import api from "../../services/api";
import styles from "./Admin.module.css";

function statusLabel(status) {
  switch (status) {
    case "reserved":
      return "Зарезервирован";
    case "paid":
      return "Оплачен";
    case "shipped":
      return "Отправлен";
    case "delivered":
      return "Доставлен";
    case "received":
      return "Получен";
    case "cancelled":
      return "Отменён";
    default:
      return status || "—";
  }
}

const OrdersPage = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [orders, setOrders] = useState([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [orderModal, setOrderModal] = useState(null);

  const load = useCallback(async () => {
    setError("");
    setLoading(true);
    try {
      const data = await api.getAdminOrders({
        status: statusFilter || undefined,
        limit: 100,
      });
      setOrders(Array.isArray(data?.orders) ? data.orders : []);
    } catch (e) {
      setError(e.message || "Не удалось загрузить заказы");
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    const user = JSON.parse(localStorage.getItem("user") || "{}");
    if (user?.role !== "admin") {
      navigate("/");
      return;
    }
    load();
  }, [navigate, load]);

  const activeStatuses = useMemo(
    () => ["reserved", "paid", "shipped", "delivered", "received", "cancelled"],
    [],
  );

  const filteredOrders = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter((order) => {
      const orderNumber = String(order?.order_number || "").toLowerCase();
      const email = String(order?.user_email || "").toLowerCase();
      return orderNumber.includes(q) || email.includes(q);
    });
  }, [orders, searchTerm]);

  const setStatus = async (id, status) => {
    setError("");
    try {
      await api.updateAdminOrderStatus(id, status);
      await load();
    } catch (e) {
      setError(e.message || "Не удалось изменить статус");
    }
  };

  const closeOrderModal = () => setOrderModal(null);

  const applyStatus = async (status) => {
    if (!orderModal?.id) return;
    await setStatus(orderModal.id, status);
    closeOrderModal();
  };

  return (
    <AdminLayout>
      <h1 className={styles.adminTitle}>Управление заказами пользователей</h1>
      {error && <div className={styles.error}>{error}</div>}

      <div className={styles.adminSection}>
        <div className={styles.ordersToolbar}>
          <input
            type="text"
            className={styles.searchInput}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Поиск по email или номеру заказа"
          />
          <select
            className={styles.cellSelect}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">Все статусы</option>
            {activeStatuses.map((s) => (
              <option key={s} value={s}>
                {statusLabel(s)}
              </option>
            ))}
          </select>
          <button className={styles.actionButton} type="button" onClick={load} disabled={loading}>
            {loading ? "Загрузка..." : "Обновить"}
          </button>
        </div>

        <div className={styles.tableScroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Номер</th>
                <th>Пользователь</th>
                <th>Сумма</th>
                <th>Статус</th>
                <th>Дата</th>
                <th aria-label="Подробнее"></th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.map((o) => (
                <tr
                  key={o.id}
                  className={styles.clickableRow}
                  onClick={() => setOrderModal(o)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setOrderModal(o);
                    }
                  }}
                >
                  <td>{o.order_number}</td>
                  <td>{o.user_email || "—"}</td>
                  <td>
                    {new Intl.NumberFormat("ru-RU").format(Number(o.total_amount || 0))} ₽
                  </td>
                  <td>{statusLabel(o.status)}</td>
                  <td>{o.created_at ? new Date(o.created_at).toLocaleString("ru-RU") : "—"}</td>
                  <td className={styles.actionsCell}></td>
                </tr>
              ))}
              {filteredOrders.length === 0 && !loading && (
                <tr>
                  <td colSpan={6}>Заказов нет</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      {orderModal && (
        <div className={styles.entityModalOverlay} onClick={closeOrderModal}>
          <div
            className={styles.entityModal}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className={styles.entityModalHeader}>
              <h3 className={styles.entityModalTitle}>Заказ {orderModal.order_number}</h3>
              <button type="button" className={styles.closeBtn} onClick={closeOrderModal}>
                Закрыть
              </button>
            </div>
            <div className={styles.entityDetails}>
              <div><strong>Номер:</strong> {orderModal.order_number || "—"}</div>
              <div><strong>Получатель:</strong> {orderModal.user_email || "—"}</div>
              <div><strong>Статус:</strong> {statusLabel(orderModal.status)}</div>
              <div><strong>Сумма:</strong> {new Intl.NumberFormat("ru-RU").format(Number(orderModal.total_amount || 0))} ₽</div>
            </div>
            <div className={styles.entityOrderItems}>
              <h4 className={styles.entityOrderTitle}>Состав заказа</h4>
              {Array.isArray(orderModal.items) && orderModal.items.length > 0 ? (
                <ul className={styles.entityOrderList}>
                  {orderModal.items.map((item, idx) => (
                    <li key={`${item.product_id || item.id || "i"}_${idx}`}>
                      {(item.product_name || item.name || "Товар")} — {item.quantity || 1} шт.
                    </li>
                  ))}
                </ul>
              ) : (
                <div className={styles.mutedText}>Состав заказа недоступен в этом ответе API.</div>
              )}
            </div>
            <div className={styles.entityModalActions}>
              {orderModal.status !== "cancelled" && (
                <button type="button" className="btn btn-outline" onClick={() => applyStatus("cancelled")}>
                  Отменить
                </button>
              )}
              {!["received", "cancelled"].includes(String(orderModal.status || "")) && (
                <button type="button" className="btn btn-primary" onClick={() => applyStatus("received")}>
                  Отметить получение
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};

export default OrdersPage;
