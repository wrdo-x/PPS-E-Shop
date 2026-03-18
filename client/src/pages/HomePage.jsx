import React, { useEffect, useState } from "react";
import Layout from "../components/layout/Layout";
import HeroBanner from "../components/home/HeroBanner";
import ProductGrid from "../components/products/ProductGrid";
import api from "../services/api";
import ProductCartActions from "../features/cart/ProductCartActions";
import styles from "./HomePage.module.css";

const HomePage = () => {
  const [products, setProducts] = useState([]);
  const [featuredProducts, setFeaturedProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [featuredLoading, setFeaturedLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const loadProducts = async () => {
      try {
        setLoading(true);
        // Загружаем товары с пагинацией
        const data = await api.getProducts({
          page: 1,
          limit: 8,
          sort: "popular",
        });
        setProducts(data.products || []);
        setError(null);
      } catch (err) {
        console.error("Ошибка загрузки товаров:", err);
        setError("Не удалось загрузить товары");
      } finally {
        setLoading(false);
      }
    };

    const loadFeatured = async () => {
      try {
        setFeaturedLoading(true);
        const data = await api.getFeaturedProducts();
        setFeaturedProducts(data || []);
      } catch (err) {
        console.error("Ошибка загрузки популярных товаров:", err);
      } finally {
        setFeaturedLoading(false);
      }
    };

    loadProducts();
    loadFeatured();
  }, []);

  return (
    <Layout>
      <HeroBanner />

      <div className="container">
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Популярные товары</h2>
          <ProductGrid
            products={products}
            loading={loading}
            error={error}
            renderActions={(p) => <ProductCartActions product={p} />}
          />
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Рекомендуем для вас</h2>
          <ProductGrid
            products={featuredProducts}
            loading={featuredLoading}
            renderActions={(p) => <ProductCartActions product={p} />}
          />
        </section>

        <section className={styles.benefits}>
          <div className={styles.benefit}>
            <span className={styles.benefitIcon}>🚚</span>
            <h3>Бесплатная доставка</h3>
            <p>При заказе от 5000 ₽</p>
          </div>
          <div className={styles.benefit}>
            <span className={styles.benefitIcon}>💳</span>
            <h3>Удобная оплата</h3>
            <p>Картой, наличными, онлайн</p>
          </div>
          <div className={styles.benefit}>
            <span className={styles.benefitIcon}>🔄</span>
            <h3>Легкий возврат</h3>
            <p>14 дней на возврат</p>
          </div>
          <div className={styles.benefit}>
            <span className={styles.benefitIcon}>🔧</span>
            <h3>Гарантия</h3>
            <p>Официальная гарантия 1 год</p>
          </div>
        </section>
      </div>
    </Layout>
  );
};

export default HomePage;
