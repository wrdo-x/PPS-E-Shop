import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import Layout from "../../components/layout/Layout";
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
    // Проверяем, админ ли пользователь
    const user = JSON.parse(localStorage.getItem("user") || "{}");
    if (user.role !== "admin") {
      navigate("/");
      return;
    }

    fetchStats();
  }, [navigate, fetchStats]);

  if (loading)
    return (
      <Layout>
        <div className={styles.loading}>Загрузка...</div>
      </Layout>
    );
  if (error)
    return (
      <Layout>
        <div className={styles.error}>{error}</div>
      </Layout>
    );

  return (
    <Layout>
      <div className={styles.adminContainer}>
        <h1 className={styles.adminTitle}>Панель администратора</h1>

        <div className={styles.statsGrid}>
          <div className={styles.statCard}>
            <div className={styles.statValue}>
              {stats?.stats?.total_users || 0}
            </div>
            <div className={styles.statLabel}>Пользователей</div>
          </div>
          <div className={styles.statCard}>
            <div className={styles.statValue}>
              {stats?.stats?.total_products || 0}
            </div>
            <div className={styles.statLabel}>Товаров</div>
          </div>
          <div className={styles.statCard}>
            <div className={styles.statValue}>
              {stats?.stats?.total_orders || 0}
            </div>
            <div className={styles.statLabel}>Заказов</div>
          </div>
          <div className={styles.statCard}>
            <div className={styles.statValue}>
              {stats?.stats?.pending_orders || 0}
            </div>
            <div className={styles.statLabel}>Ожидают</div>
          </div>
          <div className={styles.statCard}>
            <div className={styles.statValue}>
              {new Intl.NumberFormat("ru-RU").format(
                stats?.stats?.total_revenue || 0,
              )}{" "}
              ₽
            </div>
            <div className={styles.statLabel}>Выручка</div>
          </div>
          <div className={styles.statCard}>
            <div className={styles.statValue}>
              {new Intl.NumberFormat("ru-RU").format(
                stats?.stats?.avg_order_value || 0,
              )}{" "}
              ₽
            </div>
            <div className={styles.statLabel}>Средний чек</div>
          </div>
        </div>

        <div className={styles.adminSection}>
          <h2 className={styles.sectionTitle}>Популярные товары</h2>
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

        <div className={styles.adminActions}>
          <button
            className={styles.actionButton}
            onClick={() => navigate("/admin/products")}
          >
            Управление товарами
          </button>
          <button
            className={styles.actionButton}
            onClick={() => navigate("/admin/categories")}
          >
            Категории и бренды
          </button>
          <button
            className={styles.actionButton}
            onClick={() => navigate("/admin/orders")}
          >
            Управление заказами
          </button>
        </div>
      </div>
    </Layout>
  );
};

export default AdminDashboard;
