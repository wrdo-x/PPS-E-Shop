import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Layout from "../components/layout/Layout";
import api from "../services/api";
import { getImageUrl, handleImageError } from "../utils/imageHelper";
import ProductCartActions from "../features/cart/ProductCartActions";
import {
  DEFAULT_FLAT_SECTION_TITLE,
  parseSpecificationsToSections,
} from "../utils/productSpecifications";
import styles from "./ProductPage.module.css";

function formatSpecLabel(key) {
  if (typeof key !== "string") return String(key);
  return key.replace(/_/g, " ");
}

function buildCartProduct(product, imageUrlStable) {
  if (!product) return null;
  return {
    id: product.id,
    name: product.name,
    price: product.price,
    quantity: product.quantity,
    image: imageUrlStable,
  };
}

const ProductPage = () => {
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (!id) return;
      setLoading(true);
      setError(null);
      try {
        const data = await api.getProductById(id);
        if (!cancelled) {
          setProduct(data);
          setActiveIndex(0);
        }
      } catch (e) {
        if (!cancelled) {
          setError(e.message || "Не удалось загрузить товар");
          setProduct(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const images = useMemo(() => {
    if (!product?.images) return [];
    const arr = Array.isArray(product.images) ? product.images : [];
    return arr.filter(Boolean);
  }, [product]);

  const mainSrc = useMemo(() => {
    if (images.length > 0) {
      return getImageUrl(images[activeIndex] || images[0]);
    }
    return getImageUrl(product?.image);
  }, [images, activeIndex, product?.image]);

  const cartImageUrl = useMemo(() => {
    if (images.length > 0) return getImageUrl(images[0]);
    return getImageUrl(product?.image);
  }, [images, product?.image]);

  const specSections = useMemo(
    () => parseSpecificationsToSections(product?.specifications),
    [product?.specifications],
  );

  const cartProduct = useMemo(
    () => buildCartProduct(product, cartImageUrl),
    [product, cartImageUrl],
  );

  const goPrev = useCallback(() => {
    setActiveIndex((i) => (images.length ? Math.max(0, i - 1) : 0));
  }, [images.length]);

  const goNext = useCallback(() => {
    setActiveIndex((i) =>
      images.length ? Math.min(images.length - 1, i + 1) : 0,
    );
  }, [images.length]);

  const inStock =
    product &&
    (typeof product.quantity === "number" ? product.quantity > 0 : true);

  if (loading) {
    return (
      <Layout>
        <div className="container">
          <div className={styles.page}>
            <p>Загрузка…</p>
          </div>
        </div>
      </Layout>
    );
  }

  if (error || !product) {
    return (
      <Layout>
        <div className="container">
          <div className={styles.page}>
            <div className={styles.errorBox}>
              <p>{error || "Товар не найден"}</p>
              <p>
                <Link to="/">На главную</Link>
              </p>
            </div>
          </div>
        </div>
      </Layout>
    );
  }

  const discount =
    product.old_price && product.old_price > product.price
      ? Math.round(
          ((product.old_price - product.price) / product.old_price) * 100,
        )
      : 0;

  return (
    <Layout>
      <div className="container">
        <div className={styles.page}>
          <nav className={styles.breadcrumb}>
            <Link to="/">Главная</Link>
            {" / "}
            <span>{product.name}</span>
          </nav>

          <div className={styles.grid}>
            <div className={styles.gallery}>
              <div className={styles.mainImageWrap}>
                <img
                  src={mainSrc}
                  alt={product.name}
                  className={styles.mainImage}
                  onError={handleImageError}
                />
                {images.length > 1 && (
                  <>
                    <button
                      type="button"
                      className={`${styles.navBtn} ${styles.navPrev}`}
                      onClick={goPrev}
                      disabled={activeIndex <= 0}
                      aria-label="Предыдущее фото"
                    >
                      ‹
                    </button>
                    <button
                      type="button"
                      className={`${styles.navBtn} ${styles.navNext}`}
                      onClick={goNext}
                      disabled={activeIndex >= images.length - 1}
                      aria-label="Следующее фото"
                    >
                      ›
                    </button>
                    <span className={styles.counter}>
                      {activeIndex + 1} / {images.length}
                    </span>
                  </>
                )}
              </div>
              {images.length > 1 && (
                <div className={styles.thumbs}>
                  {images.map((url, idx) => (
                    <button
                      key={`${url}-${idx}`}
                      type="button"
                      className={`${styles.thumb} ${
                        idx === activeIndex ? styles.thumbActive : ""
                      }`}
                      onClick={() => setActiveIndex(idx)}
                      aria-label={`Фото ${idx + 1}`}
                    >
                      <img
                        src={getImageUrl(url)}
                        alt=""
                        onError={handleImageError}
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className={styles.info}>
              <h1 className={styles.title}>{product.name}</h1>

              <div className={styles.meta}>
                {product.brand_name && (
                  <span>
                    Бренд: <strong>{product.brand_name}</strong>
                  </span>
                )}
                {product.category_name && (
                  <span>
                    Категория: <strong>{product.category_name}</strong>
                  </span>
                )}
              </div>

              <div className={styles.priceRow}>
                <span className={styles.price}>
                  {Number(product.price).toLocaleString("ru-RU")} ₽
                </span>
                {product.old_price != null &&
                  Number(product.old_price) > Number(product.price) && (
                    <span className={styles.oldPrice}>
                      {Number(product.old_price).toLocaleString("ru-RU")} ₽
                    </span>
                  )}
                {discount > 0 && (
                  <span className={styles.discountBadge}>−{discount}%</span>
                )}
              </div>

              <p
                className={`${styles.stock} ${
                  inStock ? styles.inStock : styles.outOfStock
                }`}
              >
                {inStock
                  ? `В наличии: ${product.quantity ?? "—"} шт.`
                  : "Нет в наличии"}
              </p>

              <div className={styles.actions}>
                <ProductCartActions
                  product={cartProduct}
                  addToCartLabel="Добавить в корзину"
                />
              </div>

              {product.description && (
                <section className={styles.section}>
                  <h2 className={styles.sectionTitle}>Описание</h2>
                  <p className={styles.description}>{product.description}</p>
                </section>
              )}

              <section className={styles.section}>
                <h2 className={styles.sectionTitle}>Характеристики</h2>
                {specSections.length === 0 ||
                specSections.every(
                  (s) =>
                    !s.rows?.some((r) => (r.name || "").trim()),
                ) ? (
                  <p className={styles.emptySpecs}>
                    Дополнительные характеристики не указаны.
                  </p>
                ) : (
                  <div className={styles.specBlocks}>
                    {specSections.map((section) => {
                      const rows = (section.rows || []).filter((r) =>
                        (r.name || "").trim(),
                      );
                      if (rows.length === 0) return null;
                      const showBlockTitle =
                        !!(section.title || "").trim() &&
                        !(
                          specSections.length === 1 &&
                          section.title === DEFAULT_FLAT_SECTION_TITLE
                        );
                      return (
                        <div
                          key={section.id}
                          className={styles.specBlock}
                        >
                          {showBlockTitle && (
                            <h3 className={styles.specBlockTitle}>
                              {section.title}
                            </h3>
                          )}
                          <table className={styles.specsTable}>
                            <tbody>
                              {rows.map((row, idx) => (
                                <tr key={row.id || `${section.id}-${idx}`}>
                                  <td className={styles.specKey}>
                                    {formatSpecLabel(row.name)}
                                  </td>
                                  <td className={styles.specVal}>
                                    {row.value || "—"}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default ProductPage;
