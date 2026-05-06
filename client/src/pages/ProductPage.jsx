import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Layout from "../components/layout/Layout";
import api from "../services/api";
import { getImageUrl, handleImageError } from "../utils/imageHelper";
import ProductCartActions from "../features/cart/ProductCartActions";
import { getAccessToken } from "../utils/authStorage";
import {
  buildSpecKeyLabelMap,
  isCategorySchemaSectionTitle,
} from "../utils/categorySpecSchema";
import {
  DEFAULT_FLAT_SECTION_TITLE,
  parseSpecificationsToSections,
} from "../utils/productSpecifications";
import styles from "./ProductPage.module.css";

function formatSpecLabel(key) {
  if (typeof key !== "string") return String(key);
  return key.replace(/_/g, " ");
}

function buildReviewAvatarUrl(review) {
  if (review?.avatar_url) return review.avatar_url;
  const seed = `${review?.first_name || ""}-${review?.last_name || ""}-${review?.user_id || "user"}`;
  return `https://api.dicebear.com/9.x/avataaars/svg?seed=${encodeURIComponent(
    seed,
  )}&backgroundColor=b6e3f4,c0aede,d1d4f9,ffd5dc,fde68a&radius=50`;
}

const USAGE_PERIOD_OPTIONS = [
  "менее месяца",
  "~3 месяца",
  "полгода",
  "год",
  "более года",
];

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
  const [reviews, setReviews] = useState([]);
  const [reviewStats, setReviewStats] = useState({ avg_rating: 0, total_reviews: 0 });
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [activeBottomTab, setActiveBottomTab] = useState("reviews");
  const [reviewForm, setReviewForm] = useState({
    rating: 5,
    usage_period: "",
    pros: "",
    cons: "",
    comment: "",
  });
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState("");
  const [reviewSuccess, setReviewSuccess] = useState("");
  const [reviewEditModalOpen, setReviewEditModalOpen] = useState(false);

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

  const currentUser = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
      return {};
    }
  }, []);

  const myReview = useMemo(
    () => reviews.find((r) => Number(r.user_id) === Number(currentUser?.id)),
    [reviews, currentUser?.id],
  );

  useEffect(() => {
    if (!myReview) return;
    setReviewForm({
      rating: Number(myReview.rating || 5),
      usage_period: String(myReview.usage_period || ""),
      pros: String(myReview.pros || ""),
      cons: String(myReview.cons || ""),
      comment: String(myReview.comment || ""),
    });
  }, [myReview]);

  const reloadReviews = useCallback(async () => {
    if (!id) return;
    const data = await api.getProductReviews(id);
    setReviews(Array.isArray(data?.reviews) ? data.reviews : []);
    setReviewStats({
      avg_rating: Number(data?.stats?.avg_rating || 0),
      total_reviews: Number(data?.stats?.total_reviews || 0),
    });
  }, [id]);

  const saveReview = async () => {
    setReviewError("");
    setReviewSuccess("");
    if (!getAccessToken()) {
      setReviewError("Требуется авторизация, чтобы оставить отзыв.");
      return false;
    }
    const rating = Number(reviewForm.rating);
    const usage_period = String(reviewForm.usage_period || "").trim();
    const pros = String(reviewForm.pros || "").trim();
    const cons = String(reviewForm.cons || "").trim();
    const comment = String(reviewForm.comment || "").trim();
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      setReviewError("Оценка должна быть от 1 до 5.");
      return false;
    }
    if (!comment) {
      setReviewError("Введите текст отзыва.");
      return false;
    }
    setReviewSubmitting(true);
    try {
      if (myReview?.id) {
        await api.updateProductReview(id, myReview.id, {
          rating,
          usage_period,
          pros,
          cons,
          comment,
        });
        setReviewSuccess("Отзыв обновлен.");
      } else {
        await api.addProductReview(id, { rating, usage_period, pros, cons, comment });
        setReviewSuccess("Отзыв добавлен.");
      }
      await reloadReviews();
      return true;
    } catch (err) {
      setReviewError(err.message || "Не удалось сохранить отзыв.");
      return false;
    } finally {
      setReviewSubmitting(false);
    }
  };

  const submitReview = async (e) => {
    e.preventDefault();
    await saveReview();
  };

  const deleteMyReview = async () => {
    if (!myReview?.id) return;
    const ok = window.confirm("Удалить ваш отзыв? Это действие нельзя отменить.");
    if (!ok) return;
    setReviewError("");
    setReviewSuccess("");
    setReviewSubmitting(true);
    try {
      await api.deleteProductReview(id, myReview.id);
      setReviewForm({ rating: 5, usage_period: "", pros: "", cons: "", comment: "" });
      setReviewSuccess("Отзыв удалён.");
      await reloadReviews();
      return true;
    } catch (err) {
      setReviewError(err.message || "Не удалось удалить отзыв.");
      return false;
    } finally {
      setReviewSubmitting(false);
    }
  };

  const setReaction = async (reviewId, nextReaction) => {
    if (!getAccessToken()) {
      setReviewError("Требуется авторизация, чтобы оценивать отзывы.");
      return;
    }
    try {
      await api.setProductReviewReaction(id, reviewId, nextReaction);
      await reloadReviews();
    } catch (err) {
      setReviewError(err.message || "Не удалось обновить реакцию.");
    }
  };

  useEffect(() => {
    let cancelled = false;
    const loadReviews = async () => {
      if (!id) return;
      setReviewsLoading(true);
      try {
        const data = await api.getProductReviews(id);
        if (!cancelled) {
          setReviews(Array.isArray(data?.reviews) ? data.reviews : []);
          setReviewStats({
            avg_rating: Number(data?.stats?.avg_rating || 0),
            total_reviews: Number(data?.stats?.total_reviews || 0),
          });
        }
      } catch {
        if (!cancelled) {
          setReviews([]);
          setReviewStats({ avg_rating: 0, total_reviews: 0 });
        }
      } finally {
        if (!cancelled) setReviewsLoading(false);
      }
    };
    loadReviews();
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

  const specKeyLabels = useMemo(
    () => buildSpecKeyLabelMap(product?.category_spec_schema),
    [product?.category_spec_schema],
  );

  const displaySpecKey = useCallback(
    (key) => {
      const k = typeof key === "string" ? key.trim() : String(key || "").trim();
      if (!k) return "—";
      return specKeyLabels[k] || formatSpecLabel(k);
    },
    [specKeyLabels],
  );

  const cartProduct = useMemo(
    () => buildCartProduct(product, cartImageUrl),
    [product, cartImageUrl],
  );

  const specRowsTotal = useMemo(() => {
    let n = 0;
    for (const section of specSections) {
      for (const row of section.rows || []) {
        if (String(row?.name || "").trim()) n += 1;
      }
    }
    return n;
  }, [specSections]);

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

  const otherReviews = reviews.filter((r) => Number(r.user_id) !== Number(currentUser?.id));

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
                {specRowsTotal === 0 ? (
                  <p className={styles.emptySpecs}>
                    Дополнительные характеристики не указаны.
                  </p>
                ) : (
                  <div className={styles.specBlocks}>
                    {specSections.map((section) => {
                      const rows = (section.rows || []).filter((row) =>
                        String(row?.name || "").trim(),
                      );
                      if (!rows.length) return null;
                      const st = String(section.title || "").trim();
                      const hideBlockTitle =
                        !st ||
                        isCategorySchemaSectionTitle(section.title) ||
                        (specSections.length === 1 &&
                          st === DEFAULT_FLAT_SECTION_TITLE);
                      return (
                        <div
                          key={section.id}
                          className={styles.specBlock}
                        >
                          {!hideBlockTitle && (
                            <h3 className={styles.specBlockTitle}>
                              {section.title}
                            </h3>
                          )}
                          <table className={styles.specsTable}>
                            <tbody>
                              {rows.map((row, idx) => (
                                <tr key={row.id || `spec-${section.id}-${idx}`}>
                                  <td className={styles.specKey}>
                                    {displaySpecKey(row.name)}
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

          <div className={styles.sectionDivider} />
          <section className={styles.section}>
            <div className={styles.bottomTabs}>
              <button
                type="button"
                className={`${styles.bottomTabBtn} ${activeBottomTab === "reviews" ? styles.bottomTabBtnActive : ""}`}
                onClick={() => setActiveBottomTab("reviews")}
              >
                Отзывы
              </button>
            </div>
            {activeBottomTab === "reviews" && (
              <div className={styles.reviewsBlock}>
                <div className={styles.reviewsLayout}>
                <aside className={styles.reviewsStatsPanel}>
                  <div className={styles.reviewsStatsValue}>
                    {Number(reviewStats.avg_rating || 0).toFixed(1)}
                  </div>
                  <div className={styles.reviewsStatsLabel}>Средняя оценка</div>
                  <div className={styles.reviewsStatsCount}>
                    {Number(reviewStats.total_reviews || 0)} отзывов
                  </div>
                  <div className={styles.ratingScale}>
                    {[5, 4, 3, 2, 1].map((star) => {
                      const count = reviews.filter(
                        (x) => Math.round(Number(x.rating || 0)) === star,
                      ).length;
                      const total = Math.max(1, reviews.length);
                      const percent = Math.round((count / total) * 100);
                      return (
                        <div key={star} className={styles.ratingRow}>
                          <span className={styles.ratingStar}>{star}★</span>
                          <div className={styles.ratingBarTrack}>
                            <div
                              className={styles.ratingBarFill}
                              style={{ width: `${percent}%` }}
                            />
                          </div>
                          <span className={styles.ratingCount}>{count}</span>
                        </div>
                      );
                    })}
                  </div>
                </aside>
                <div className={styles.reviewsMain}>
                <div className={styles.myReviewPanel}>
                  <div className={styles.myReviewPanelHead}>
                    <h3 className={styles.reviewFormTitle}>Ваш отзыв</h3>
                    {myReview?.id ? (
                      <button
                        type="button"
                        className="btn btn-outline"
                        onClick={() => setReviewEditModalOpen(true)}
                      >
                        Редактировать
                      </button>
                    ) : null}
                  </div>
                  {myReview?.id ? (
                    <article className={styles.reviewCard}>
                      <div className={styles.reviewHead}>
                        <div className={styles.reviewUser}>
                          <img
                            className={styles.reviewAvatar}
                            src={
                              currentUser?.avatar_url ||
                              `https://api.dicebear.com/9.x/avataaars/svg?seed=${encodeURIComponent(
                                currentUser?.email || String(currentUser?.id || "me"),
                              )}&backgroundColor=b6e3f4,c0aede,d1d4f9,ffd5dc,fde68a&radius=50`
                            }
                            alt=""
                          />
                          <strong>Вы</strong>
                        </div>
                        <span>★ {Number(myReview.rating || 0).toFixed(1)}</span>
                      </div>
                      <div className={styles.reviewDate}>
                        {myReview.created_at
                          ? new Date(myReview.created_at).toLocaleString("ru-RU")
                          : ""}
                      </div>
                      {myReview.usage_period ? (
                        <p className={styles.reviewText}>
                          <strong>Срок использования:</strong> {myReview.usage_period}
                        </p>
                      ) : null}
                      {myReview.pros ? (
                        <p className={styles.reviewText}>
                          <strong>Преимущества:</strong> {myReview.pros}
                        </p>
                      ) : null}
                      {myReview.cons ? (
                        <p className={styles.reviewText}>
                          <strong>Недостатки:</strong> {myReview.cons}
                        </p>
                      ) : null}
                      <p className={styles.reviewText}>{myReview.comment || "—"}</p>
                    </article>
                  ) : (
                    <form className={styles.reviewForm} onSubmit={submitReview}>
                      <h4 className={styles.reviewFormTitle}>Оставить отзыв</h4>
                      <div className={styles.reviewRow}>
                        <label htmlFor="review-rating">Оценка</label>
                        <select
                          id="review-rating"
                          value={reviewForm.rating}
                          onChange={(e) =>
                            setReviewForm((p) => ({ ...p, rating: Number(e.target.value) }))
                          }
                        >
                          {[5, 4, 3, 2, 1].map((n) => (
                            <option key={n} value={n}>
                              {n}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className={styles.reviewRow}>
                        <label htmlFor="review-usage">Срок использования</label>
                        <select
                          id="review-usage"
                          value={reviewForm.usage_period}
                          onChange={(e) =>
                            setReviewForm((p) => ({ ...p, usage_period: e.target.value }))
                          }
                        >
                          <option value="">Выберите срок</option>
                          {USAGE_PERIOD_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className={styles.reviewRow}>
                        <label htmlFor="review-pros">Преимущества</label>
                        <textarea
                          id="review-pros"
                          value={reviewForm.pros}
                          onChange={(e) =>
                            setReviewForm((p) => ({ ...p, pros: e.target.value }))
                          }
                          rows={2}
                        />
                      </div>
                      <div className={styles.reviewRow}>
                        <label htmlFor="review-cons">Недостатки</label>
                        <textarea
                          id="review-cons"
                          value={reviewForm.cons}
                          onChange={(e) =>
                            setReviewForm((p) => ({ ...p, cons: e.target.value }))
                          }
                          rows={2}
                        />
                      </div>
                      <div className={styles.reviewRow}>
                        <label htmlFor="review-comment">Текст</label>
                        <textarea
                          id="review-comment"
                          value={reviewForm.comment}
                          onChange={(e) =>
                            setReviewForm((p) => ({ ...p, comment: e.target.value }))
                          }
                          rows={4}
                          maxLength={1200}
                          placeholder="Поделитесь впечатлениями о товаре"
                        />
                      </div>
                      <button type="submit" className="btn btn-primary" disabled={reviewSubmitting}>
                        {reviewSubmitting ? "Сохранение..." : "Отправить отзыв"}
                      </button>
                    </form>
                  )}
                </div>
                {reviewError && <div className={styles.reviewError}>{reviewError}</div>}
                {reviewSuccess && <div className={styles.reviewSuccess}>{reviewSuccess}</div>}
                {reviewsLoading ? (
                  <p className={styles.emptySpecs}>Загрузка отзывов...</p>
                ) : otherReviews.length === 0 ? (
                  <p className={styles.emptySpecs}>Пока нет отзывов по этому товару.</p>
                ) : (
                  <div className={styles.reviewsList}>
                    {otherReviews.map((r) => (
                      <article key={r.id} className={styles.reviewCard}>
                        <div className={styles.reviewHead}>
                          <div className={styles.reviewUser}>
                            <img
                              className={styles.reviewAvatar}
                              src={buildReviewAvatarUrl(r)}
                              alt=""
                            />
                            <strong>
                              {[r.first_name, r.last_name].filter(Boolean).join(" ") || `Пользователь #${r.user_id}`}
                            </strong>
                          </div>
                          <span>★ {Number(r.rating || 0).toFixed(1)}</span>
                        </div>
                        <div className={styles.reviewDate}>
                          {r.created_at ? new Date(r.created_at).toLocaleString("ru-RU") : ""}
                        </div>
                        {r.usage_period ? (
                          <p className={styles.reviewText}><strong>Срок использования:</strong> {r.usage_period}</p>
                        ) : null}
                        {r.pros ? (
                          <p className={styles.reviewText}><strong>Преимущества:</strong> {r.pros}</p>
                        ) : null}
                        {r.cons ? (
                          <p className={styles.reviewText}><strong>Недостатки:</strong> {r.cons}</p>
                        ) : null}
                        <p className={styles.reviewText}>{r.comment || "—"}</p>
                        <div className={styles.reviewReactions}>
                          <button
                            type="button"
                            className={`${styles.reactionBtn} ${r.my_reaction === "like" ? styles.reactionBtnActive : ""}`}
                            onClick={() => setReaction(r.id, r.my_reaction === "like" ? null : "like")}
                          >
                            👍 {Number(r.likes_count || 0)}
                          </button>
                          <button
                            type="button"
                            className={`${styles.reactionBtn} ${r.my_reaction === "dislike" ? styles.reactionBtnActive : ""}`}
                            onClick={() => setReaction(r.id, r.my_reaction === "dislike" ? null : "dislike")}
                          >
                            👎 {Number(r.dislikes_count || 0)}
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
              </div>
              </div>
            )}
          </section>
        </div>
      </div>
      {reviewEditModalOpen && myReview?.id && (
        <div
          className={styles.reviewModalOverlay}
          onMouseDown={(e) => e.target === e.currentTarget && setReviewEditModalOpen(false)}
        >
          <div className={styles.reviewModal} role="dialog" aria-modal="true">
            <div className={styles.reviewModalHead}>
              <h3 className={styles.reviewFormTitle}>Редактирование отзыва</h3>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setReviewEditModalOpen(false)}
              >
                Закрыть
              </button>
            </div>
            <form
              className={styles.reviewForm}
              onSubmit={async (e) => {
                e.preventDefault();
                const ok = await saveReview();
                if (ok) setReviewEditModalOpen(false);
              }}
            >
              <div className={styles.reviewRow}>
                <label htmlFor="review-rating-modal">Оценка</label>
                <select
                  id="review-rating-modal"
                  value={reviewForm.rating}
                  onChange={(e) =>
                    setReviewForm((p) => ({ ...p, rating: Number(e.target.value) }))
                  }
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
              <div className={styles.reviewRow}>
                <label htmlFor="review-comment-modal">Текст</label>
                <textarea
                  id="review-comment-modal"
                  value={reviewForm.comment}
                  onChange={(e) =>
                    setReviewForm((p) => ({ ...p, comment: e.target.value }))
                  }
                  rows={5}
                  maxLength={1200}
                />
              </div>
              <div className={styles.reviewRow}>
                <label htmlFor="review-usage-modal">Срок использования</label>
                <select
                  id="review-usage-modal"
                  value={reviewForm.usage_period}
                  onChange={(e) =>
                    setReviewForm((p) => ({ ...p, usage_period: e.target.value }))
                  }
                >
                  <option value="">Выберите срок</option>
                  {USAGE_PERIOD_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
              <div className={styles.reviewRow}>
                <label htmlFor="review-pros-modal">Преимущества</label>
                <textarea
                  id="review-pros-modal"
                  value={reviewForm.pros}
                  onChange={(e) =>
                    setReviewForm((p) => ({ ...p, pros: e.target.value }))
                  }
                  rows={2}
                />
              </div>
              <div className={styles.reviewRow}>
                <label htmlFor="review-cons-modal">Недостатки</label>
                <textarea
                  id="review-cons-modal"
                  value={reviewForm.cons}
                  onChange={(e) =>
                    setReviewForm((p) => ({ ...p, cons: e.target.value }))
                  }
                  rows={2}
                />
              </div>
              <div className={styles.reviewModalActions}>
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={reviewSubmitting}
                  onClick={async () => {
                    const ok = await deleteMyReview();
                    if (ok) setReviewEditModalOpen(false);
                  }}
                >
                  Удалить
                </button>
                <button type="submit" className="btn btn-primary" disabled={reviewSubmitting}>
                  {reviewSubmitting ? "Сохранение..." : "Сохранить"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
};

export default ProductPage;
