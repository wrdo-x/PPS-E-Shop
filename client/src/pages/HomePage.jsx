import React, { useEffect, useState } from "react";
import toast from "../features/toast/toast";
import Layout from "../components/layout/Layout";
import HeroBanner from "../components/home/HeroBanner";
import ProductGrid from "../components/products/ProductGrid";
import api from "../services/api";
import ProductCardActions from "../components/products/ProductCardActions";
import styles from "./HomePage.module.css";

const HomePage = () => {
  const [products, setProducts] = useState([]);
  const [featuredProducts, setFeaturedProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [featuredLoading, setFeaturedLoading] = useState(true);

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
              } catch (err) {
        console.error("Ошибка загрузки товаров:", err);
        toast.error("Не удалось загрузить товары");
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
            error=""
            renderActions={(p) => <ProductCardActions product={p} />}
          />
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Рекомендуем для вас</h2>
          <ProductGrid
            products={featuredProducts}
            loading={featuredLoading}
            renderActions={(p) => <ProductCardActions product={p} />}
          />
        </section>
      </div>
    </Layout>
  );
};

export default HomePage;
