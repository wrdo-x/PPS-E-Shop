import React, { useCallback, useEffect, useMemo, useState } from "react";
import toast from "../../features/toast/toast";
import { useNavigate } from "react-router-dom";
import AdminLayout from "../../components/admin/AdminLayout";
import ProductSearchModal from "../../components/products/ProductSearchModal";
import api from "../../services/api";
import styles from "./Admin.module.css";

const DURATION_PRESETS = [
  { key: "1d", label: "1 день", days: 1 },
  { key: "2d", label: "2 дня", days: 2 },
  { key: "7d", label: "Неделя", days: 7 },
  { key: "30d", label: "Месяц", days: 30 },
];

function toLocalInputValue(date) {
  const d = new Date(date);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatDateTime(value) {
  if (!value) return "—";
  return new Date(value).toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function statusLabel(status) {
  if (status === "active") return "Активна";
  if (status === "scheduled") return "Запланирована";
  return status;
}

const DiscountsAdminPage = () => {
  const navigate = useNavigate();
  const [promotions, setPromotions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [productPickerOpen, setProductPickerOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);

  const [discountType, setDiscountType] = useState("percent");
  const [discountValue, setDiscountValue] = useState("10");
  const [durationPreset, setDurationPreset] = useState("7d");
  const [startsAt, setStartsAt] = useState(() => toLocalInputValue(new Date()));
  const [endsAt, setEndsAt] = useState(() => {
    const end = new Date();
    end.setDate(end.getDate() + 7);
    return toLocalInputValue(end);
  });

  const loadPromotions = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.getAdminPromotions();
      setPromotions(Array.isArray(data?.promotions) ? data.promotions : []);
    } catch (e) {
      toast.error(e.message || "Не удалось загрузить акции");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const user = JSON.parse(localStorage.getItem("user") || "{}");
    if (user?.role !== "admin") {
      navigate("/");
      return;
    }
    loadPromotions();
  }, [navigate, loadPromotions]);

  const applyDurationPreset = useCallback(
    (presetKey, startValue = startsAt) => {
      const preset = DURATION_PRESETS.find((p) => p.key === presetKey);
      if (!preset) return;
      const start = startValue ? new Date(startValue) : new Date();
      const end = new Date(start);
      end.setDate(end.getDate() + preset.days);
      setDurationPreset(presetKey);
      setEndsAt(toLocalInputValue(end));
    },
    [startsAt],
  );

  useEffect(() => {
    if (!durationPreset) return;
    applyDurationPreset(durationPreset, startsAt);
  }, [startsAt, durationPreset, applyDurationPreset]);

  const previewPrice = useMemo(() => {
    if (!selectedProduct) return null;
    const base = Number(selectedProduct.price);
    const value = Number(discountValue);
    if (!Number.isFinite(base) || !Number.isFinite(value) || value <= 0) return null;
    if (discountType === "percent") {
      const pct = Math.min(99, Math.max(1, value));
      return Math.max(0, Math.round(base * (1 - pct / 100)));
    }
    return Math.max(0, Math.round(base - value));
  }, [selectedProduct, discountType, discountValue]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedProduct) {
      toast.error("Выберите товар");
      return;
    }
    setSaving(true);
    try {
      await api.createAdminPromotion({
        productId: selectedProduct.id,
        discountType,
        discountValue: Number(discountValue),
        startsAt: new Date(startsAt).toISOString(),
        endsAt: new Date(endsAt).toISOString(),
      });
      toast.success("Скидка создана");
      setSelectedProduct(null);
      await loadPromotions();
    } catch (e2) {
      toast.error(e2.message || "Не удалось создать скидку");
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = async (id) => {
    if (!window.confirm("Снять скидку досрочно и вернуть обычную цену?")) return;
    try {
      await api.cancelAdminPromotion(id);
      toast.success("Скидка снята");
      await loadPromotions();
    } catch (e) {
      toast.error(e.message || "Не удалось снять скидку");
    }
  };

  return (
    <AdminLayout>
      <h1 className={styles.adminTitle}>Временные скидки</h1>
      <p className={styles.promoHint}>
        Скидка действует в выбранный период и снимается автоматически по окончании.
        При необходимости можно завершить акцию вручную.
      </p>

            
      <div className={styles.adminSection}>
        <h2 className={styles.sectionTitle}>Новая акция</h2>
        <form className={styles.heroForm} onSubmit={handleSubmit}>
          <label className={styles.promoLabel}>Товар</label>
          {selectedProduct ? (
            <div className={styles.promoSelected}>
              <strong>{selectedProduct.name}</strong> —{" "}
              {Number(selectedProduct.price).toLocaleString("ru-RU")} ₽
              {previewPrice != null && (
                <span>
                  {" "}
                  → после скидки:{" "}
                  <strong>{previewPrice.toLocaleString("ru-RU")} ₽</strong>
                </span>
              )}
            </div>
          ) : (
            <p className={styles.promoHint}>Товар не выбран</p>
          )}
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => setProductPickerOpen(true)}
          >
            {selectedProduct ? "Изменить товар" : "Выбрать товар"}
          </button>

          <label className={styles.promoLabel}>Тип скидки</label>
          <select
            value={discountType}
            onChange={(e) => setDiscountType(e.target.value)}
          >
            <option value="percent">Процент (%)</option>
            <option value="fixed">Фиксированная сумма (₽)</option>
          </select>

          <label className={styles.promoLabel}>
            {discountType === "percent" ? "Процент скидки" : "Сумма скидки (₽)"}
          </label>
          <input
            type="number"
            min="1"
            max={discountType === "percent" ? "99" : undefined}
            value={discountValue}
            onChange={(e) => setDiscountValue(e.target.value)}
            required
          />

          <label className={styles.promoLabel}>Длительность</label>
          <div className={styles.promoPresetRow}>
            {DURATION_PRESETS.map((p) => (
              <button
                key={p.key}
                type="button"
                className={
                  durationPreset === p.key
                    ? styles.promoPresetBtnActive
                    : styles.promoPresetBtn
                }
                onClick={() => applyDurationPreset(p.key)}
              >
                {p.label}
              </button>
            ))}
          </div>

          <label className={styles.promoLabel}>Начало</label>
          <input
            type="datetime-local"
            value={startsAt}
            onChange={(e) => setStartsAt(e.target.value)}
            required
          />

          <label className={styles.promoLabel}>Окончание</label>
          <input
            type="datetime-local"
            value={endsAt}
            onChange={(e) => {
              setDurationPreset("");
              setEndsAt(e.target.value);
            }}
            required
          />

          <button type="submit" className={styles.actionButton} disabled={saving}>
            {saving ? "Сохранение..." : "Запустить скидку"}
          </button>
        </form>
      </div>

      <div className={styles.adminSection}>
        <h2 className={styles.sectionTitle}>Активные и запланированные</h2>
        {loading && <div className={styles.loading}>Загрузка...</div>}
        {!loading && promotions.length === 0 && (
          <p className={styles.promoHint}>Нет акций</p>
        )}
        {!loading && promotions.length > 0 && (
          <div className={styles.tableScroll}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Товар</th>
                  <th>Скидка</th>
                  <th>Цена до / сейчас</th>
                  <th>Период</th>
                  <th>Статус</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {promotions.map((row) => (
                  <tr key={row.id}>
                    <td>{row.product_name}</td>
                    <td>
                      {row.discount_type === "percent"
                        ? `-${Number(row.discount_value)}%`
                        : `-${Number(row.discount_value).toLocaleString("ru-RU")} ₽`}
                    </td>
                    <td>
                      {Number(row.price_before).toLocaleString("ru-RU")} ₽ →{" "}
                      {Number(row.current_price).toLocaleString("ru-RU")} ₽
                    </td>
                    <td>
                      {formatDateTime(row.starts_at)} — {formatDateTime(row.ends_at)}
                    </td>
                    <td>{statusLabel(row.status)}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-outline"
                        onClick={() => handleCancel(row.id)}
                      >
                        Снять
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ProductSearchModal
        isOpen={productPickerOpen}
        onClose={() => setProductPickerOpen(false)}
        title="Выбор товара для скидки"
        onSelect={(p) => {
          setSelectedProduct(p);
          setProductPickerOpen(false);
        }}
      />
    </AdminLayout>
  );
};

export default DiscountsAdminPage;
