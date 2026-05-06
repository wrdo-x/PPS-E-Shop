import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import AdminLayout from "../../components/admin/AdminLayout";
import ProductSearchModal from "../../components/products/ProductSearchModal";
import api from "../../services/api";
import { getImageUrl, handleImageError } from "../../utils/imageHelper";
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
  const [orderEditItems, setOrderEditItems] = useState([]);
  const [orderEditMarkPaid, setOrderEditMarkPaid] = useState(false);
  const [orderEditSaving, setOrderEditSaving] = useState(false);
  const [productPickerOpen, setProductPickerOpen] = useState(false);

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

  const openOrderModal = (order) => {
    setOrderModal(order);
    const baseItems = Array.isArray(order?.items) ? order.items : [];
    const normalized = baseItems
      .map((it) => ({
        id: Number(it.product_id || it.id),
        name: it.product_name || it.name || "",
        quantity: Math.max(1, Math.floor(Number(it.quantity) || 1)),
        image_url: it.image_url || "",
      }))
      .filter((x) => Number.isFinite(x.id) && x.id > 0);
    setOrderEditItems(normalized);
    setOrderEditMarkPaid(String(order?.status || "") === "paid");
  };

  const closeOrderModal = () => {
    setOrderModal(null);
    setOrderEditItems([]);
    setOrderEditMarkPaid(false);
    setOrderEditSaving(false);
    setProductPickerOpen(false);
  };

  const applyStatus = async (status) => {
    if (!orderModal?.id) return;
    await setStatus(orderModal.id, status);
    closeOrderModal();
  };

  const setOrderItemQuantity = (p, qtyRaw) => {
    if (!p?.id) return;
    const qty = Math.max(0, Math.floor(Number(qtyRaw) || 0));
    setOrderEditItems((prev) => {
      const idx = prev.findIndex((x) => Number(x.id) === Number(p.id));
      if (qty <= 0) {
        return prev.filter((x) => Number(x.id) !== Number(p.id));
      }
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: qty };
        return next;
      }
      return [
        ...prev,
        {
          id: Number(p.id),
          name: p.name || "",
          quantity: qty,
          image_url: p.image || "",
        },
      ];
    });
  };

  const saveOrderEdit = async () => {
    if (!orderModal?.id) return;
    const items = orderEditItems
      .map((x) => ({
        id: Number(x.id),
        quantity: Math.max(1, Math.floor(Number(x.quantity) || 1)),
      }))
      .filter((x) => Number.isFinite(x.id) && x.id > 0 && x.quantity > 0);
    if (!items.length) {
      setError("Заказ не может быть пустым");
      return;
    }
    setOrderEditSaving(true);
    setError("");
    try {
      const r = await api.editAdminOrder(orderModal.id, {
        paymentMethod:
          String(orderModal?.payment_method || "") === "on_delivery"
            ? "on_delivery"
            : "card_online",
        markAsPaid: orderEditMarkPaid,
        items,
      });
      const extra = Number(r?.extraCharge || 0);
      const refund = Number(r?.refundAmount || 0);
      if (extra > 0) {
        setError(
          `Заказ обновлён, нужна доплата ${new Intl.NumberFormat("ru-RU").format(extra)} ₽. Статус переведён в "Зарезервирован".`,
        );
      } else if (refund > 0) {
        setError(
          `Заказ обновлён. Возврат клиенту: ${new Intl.NumberFormat("ru-RU").format(refund)} ₽.`,
        );
      }
      await load();
      closeOrderModal();
    } catch (e) {
      if (e?.status === 404) {
        setError(
          "Маршрут редактирования заказа не найден. Перезапустите backend, чтобы подхватился новый endpoint /api/admin/orders/:id/edit.",
        );
      } else {
        setError(e.message || "Не удалось изменить заказ");
      }
    } finally {
      setOrderEditSaving(false);
    }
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
                  onClick={() => openOrderModal(o)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      openOrderModal(o);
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
              {orderEditItems.length > 0 ? (
                <div className={styles.entityEditItems}>
                  {orderEditItems.map((item) => (
                    <div key={item.id} className={styles.entityEditItemRow}>
                      <img
                        className={styles.entityOrderItemImage}
                        src={getImageUrl(item.image_url)}
                        alt={item.name || `Товар #${item.id}`}
                        onError={handleImageError}
                      />
                      <div className={styles.entityEditItemName} title={item.name || String(item.id)}>
                        {item.name || `Товар #${item.id}`}
                      </div>
                      <input
                        className={styles.entityQtyInput}
                        type="number"
                        min={1}
                        value={item.quantity}
                        onChange={(e) => {
                          const q = Math.max(1, Math.floor(Number(e.target.value) || 1));
                          setOrderEditItems((prev) =>
                            prev.map((x) => (x.id === item.id ? { ...x, quantity: q } : x)),
                          );
                        }}
                      />
                      <button
                        type="button"
                        className="btn btn-outline"
                        onClick={() => setOrderEditItems((prev) => prev.filter((x) => x.id !== item.id))}
                      >
                        Удалить
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className={styles.mutedText}>Заказ пуст.</div>
              )}
            </div>
            <div className={styles.entityOrderEditMeta}>
              <div className={styles.entityOrderControl}>
                <span>Способ оплаты</span>
                <strong>
                  {String(orderModal?.payment_method || "") === "on_delivery"
                    ? "При получении"
                    : "Онлайн"}
                </strong>
              </div>
              <label className={styles.entityOrderCheckbox}>
                <input
                  type="checkbox"
                  checked={orderEditMarkPaid}
                  onChange={(e) => setOrderEditMarkPaid(e.target.checked)}
                />
                Отметить как оплаченный
              </label>
            </div>
            <div className={styles.entityModalActions}>
              <button type="button" className="btn btn-outline" onClick={() => setProductPickerOpen(true)}>
                + Добавить товар
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={saveOrderEdit}
                disabled={orderEditSaving}
              >
                {orderEditSaving ? "Сохранение..." : "Сохранить изменения"}
              </button>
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
      <ProductSearchModal
        isOpen={productPickerOpen}
        onClose={() => setProductPickerOpen(false)}
        title="Добавить товар в заказ"
        getSelectedQuantity={(p) =>
          orderEditItems.find((x) => Number(x.id) === Number(p?.id))?.quantity || 0
        }
        onSetQuantity={setOrderItemQuantity}
      />
    </AdminLayout>
  );
};

export default OrdersPage;
