import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import styles from "./HeroBanner.module.css";

const banners = [
  {
    id: 1,
    title: "Скидки на смартфоны",
    subtitle: "до 30%",
    description: "На флагманские модели Samsung и iPhone",
    image: "https://via.placeholder.com/1200x400/3498db/ffffff?text=Смартфоны",
    color: "#3498db",
    link: "/category/smartphones",
  },
  {
    id: 2,
    title: "Ноутбуки для работы и учебы",
    subtitle: "Выгода до 25%",
    description: "MacBook, Dell, HP и другие бренды",
    image: "https://via.placeholder.com/1200x400/27ae60/ffffff?text=Ноутбуки",
    color: "#27ae60",
    link: "/category/laptops",
  },
  {
    id: 3,
    title: "Аксессуары в подарок",
    subtitle: "При покупке от 5000₽",
    description: "Наушники, чехлы, зарядные устройства",
    image: "https://via.placeholder.com/1200x400/e74c3c/ffffff?text=Аксессуары",
    color: "#e74c3c",
    link: "/category/accessories",
  },
];

const HeroBanner = () => {
  const [currentSlide, setCurrentSlide] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % banners.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className={styles.hero}>
      <div className={styles.slider}>
        {banners.map((banner, index) => (
          <div
            key={banner.id}
            className={`${styles.slide} ${index === currentSlide ? styles.active : ""}`}
            style={{ backgroundColor: banner.color }}
          >
            <div className="container">
              <div className={styles.slideContent}>
                <div className={styles.slideInfo}>
                  <h2 className={styles.slideTitle}>
                    {banner.title}
                    <span className={styles.slideSubtitle}>
                      {banner.subtitle}
                    </span>
                  </h2>
                  <p className={styles.slideDescription}>
                    {banner.description}
                  </p>
                  <Link to={banner.link} className={styles.slideButton}>
                    Смотреть товары →
                  </Link>
                </div>
                <div className={styles.slideImage}>
                  <img src={banner.image} alt={banner.title} />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Индикаторы слайдов */}
      <div className={styles.indicators}>
        {banners.map((_, index) => (
          <button
            key={index}
            className={`${styles.indicator} ${index === currentSlide ? styles.active : ""}`}
            onClick={() => setCurrentSlide(index)}
          />
        ))}
      </div>
    </div>
  );
};

export default HeroBanner;
