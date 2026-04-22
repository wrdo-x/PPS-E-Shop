import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import AdminLayout from "../../components/admin/AdminLayout";
import api from "../../services/api";
import styles from "./Admin.module.css";

const AdminDashboard = () => {
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchStats = useCallback(async () => {
    try {
      const data = await api.get("/admin/stats");
      setStats(data);
    } catch (err) {
      if (err?.status === 403) {
        navigate("/");
        return;
      }
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    const user = JSON.parse(localStorage.getItem("user") || "{}");
    if (user.role !== "admin") {
      navigate("/");
      return;
    }
    fetchStats();
  }, [navigate, fetchStats]);

  return (
    <AdminLayout>
      {loading && <div className={styles.loading}>Загрузка...</div>}
      {!loading && error && <div className={styles.error}>{error}</div>}
      {!loading && !error && stats && (
        <>
          <h1 className={styles.adminTitle}>Панель администратора</h1>

          <section className={styles.statsPanel} aria-label="Сводная статистика">
            <h2 className={styles.statsPanelTitle}>Сводка</h2>
            <div className={styles.statsCompactGrid}>
              <div className={styles.statTile}>
                <div className={styles.statTileValue}>{stats?.stats?.total_users || 0}</div>
                <div className={styles.statTileLabel}>Пользователей</div>
              </div>
              <div className={styles.statTile}>
                <div className={styles.statTileValue}>{stats?.stats?.total_products || 0}</div>
                <div className={styles.statTileLabel}>Товаров</div>
              </div>
              <div className={styles.statTile}>
                <div className={styles.statTileValue}>{stats?.stats?.total_orders || 0}</div>
                <div className={styles.statTileLabel}>Заказов</div>
              </div>
              <div className={styles.statTile}>
                <div className={styles.statTileValue}>{stats?.stats?.pending_orders || 0}</div>
                <div className={styles.statTileLabel}>Ожидают</div>
              </div>
              <div className={styles.statTile}>
                <div className={`${styles.statTileValue} ${styles.statTileValueMoney}`}>
                  {new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 }).format(
                    stats?.stats?.total_revenue || 0,
                  )}{" "}
                  ₽
                </div>
                <div className={styles.statTileLabel}>Выручка</div>
              </div>
              <div className={styles.statTile}>
                <div className={`${styles.statTileValue} ${styles.statTileValueMoney}`}>
                  {new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 }).format(
                    stats?.stats?.avg_order_value || 0,
                  )}{" "}
                  ₽
                </div>
                <div className={styles.statTileLabel}>Средний чек</div>
              </div>
            </div>
          </section>

          <div className={styles.adminSection}>
            <h2 className={styles.sectionTitle}>Популярные товары</h2>
            <div className={styles.tableScroll}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Товар</th>
                    <th>Продано</th>
                    <th>Выручка</th>
                    <th>Рейтинг</th>
                  </tr>
                </thead>
                <tbody>
                  {stats?.popularProducts?.map((product) => (
                    <tr key={product.id}>
                      <td>{product.name}</td>
                      <td>{product.total_sold || 0} шт.</td>
                      <td>
                        {new Intl.NumberFormat("ru-RU").format(
                          product.price * (product.total_sold || 0),
                        )}{" "}
                        ₽
                      </td>
                      <td>
                        ★{" "}
                        {product.avg_rating
                          ? Number(product.avg_rating).toFixed(1)
                          : "Нет"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </AdminLayout>
  );
};

export default AdminDashboard;
