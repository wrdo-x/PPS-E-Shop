import React, { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import api from "../../services/api";
import { getImageUrl, handleImageError } from "../../utils/imageHelper";
import styles from "./HeroBanner.module.css";

const HeroBanner = () => {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [banners, setBanners] = useState([]);

  useEffect(() => {
    const load = async () => {
      try {
        const data = await api.getHeroSlides();
        setBanners(Array.isArray(data?.slides) ? data.slides : []);
      } catch {
        setBanners([]);
      }
    };
    load();
  }, []);

  useEffect(() => {
    if (!banners.length) return undefined;
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % banners.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [banners]);

  useEffect(() => {
    setCurrentSlide(0);
  }, [banners.length]);

  const go = useCallback(
    (delta) => {
      if (!banners.length) return;
      setCurrentSlide((prev) => (prev + delta + banners.length) % banners.length);
    },
    [banners.length],
  );

  if (!banners.length) return null;

  return (
    <div className={styles.hero}>
      <div className={styles.slider}>
        {banners.map((banner, index) => (
          <div
            key={banner.id}
            className={`${styles.slide} ${index === currentSlide ? styles.active : ""}`}
            style={{ backgroundColor: banner.color }}
            aria-hidden={index !== currentSlide}
          >
            <div className={styles.slideInner}>
              <div className={styles.slideOverlay} aria-hidden />
              <div className="container">
                <div className={styles.slideContent}>
                  <div className={styles.slideInfo}>
                    <span className={styles.slideEyebrow}>
                      {banner.kind === "popular" ? "Хит продаж" : "Акция"}
                    </span>
                    <h2 className={styles.slideTitle}>
                      {banner.title}
                      {banner.subtitle ? (
                        <span className={styles.slideSubtitle}>{banner.subtitle}</span>
                      ) : null}
                    </h2>
                    {banner.description ? (
                      <p className={styles.slideDescription}>{banner.description}</p>
                    ) : null}
                    <Link to={banner.link || "/catalog"} className={styles.slideButton}>
                      Смотреть →
                    </Link>
                  </div>
                  <div className={styles.slideImage}>
                    <img
                      src={getImageUrl(banner.image)}
                      alt=""
                      onError={handleImageError}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        ))}

        <button
          type="button"
          className={`${styles.navBtn} ${styles.navPrev}`}
          onClick={() => go(-1)}
          aria-label="Предыдущий слайд"
        >
          ‹
        </button>
        <button
          type="button"
          className={`${styles.navBtn} ${styles.navNext}`}
          onClick={() => go(1)}
          aria-label="Следующий слайд"
        >
          ›
        </button>
      </div>

      <div className={styles.indicators}>
        {banners.map((_, index) => (
          <button
            key={index}
            type="button"
            className={`${styles.indicator} ${index === currentSlide ? styles.active : ""}`}
            onClick={() => setCurrentSlide(index)}
            aria-label={`Слайд ${index + 1}`}
            aria-current={index === currentSlide ? "true" : undefined}
          />
        ))}
      </div>
    </div>
  );
};

export default HeroBanner;
