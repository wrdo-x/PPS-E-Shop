import React from "react";
import { Link } from "react-router-dom";
import { FaVk, FaTelegram, FaYoutube, FaInstagram } from "react-icons/fa";
import styles from "./Footer.module.css";

const Footer = () => {
  return (
    <footer className={styles.footer}>
      <div className="container">
        <div className={styles.footerContent}>
          <div className={styles.section}>
            <h3 className={styles.title}>О нас</h3>
            <ul className={styles.links}>
              <li>
                <Link to="/about">О компании</Link>
              </li>
              <li>
                <Link to="/contacts">Контакты</Link>
              </li>
              <li>
                <Link to="/delivery">Доставка</Link>
              </li>
              <li>
                <Link to="/payment">Оплата</Link>
              </li>
              <li>
                <Link to="/returns">Возврат</Link>
              </li>
            </ul>
          </div>

          <div className={styles.section}>
            <h3 className={styles.title}>Каталог</h3>
            <ul className={styles.links}>
              <li>
                <Link to="/category/smartphones">Смартфоны</Link>
              </li>
              <li>
                <Link to="/category/laptops">Ноутбуки</Link>
              </li>
              <li>
                <Link to="/category/headphones">Наушники</Link>
              </li>
              <li>
                <Link to="/category/accessories">Аксессуары</Link>
              </li>
              <li>
                <Link to="/category/sale">Распродажа</Link>
              </li>
            </ul>
          </div>

          <div className={styles.section}>
            <h3 className={styles.title}>Покупателям</h3>
            <ul className={styles.links}>
              <li>
                <Link to="/profile">Личный кабинет</Link>
              </li>
              <li>
                <Link to="/orders">Мои заказы</Link>
              </li>
              <li>
                <Link to="/wishlist">Избранное</Link>
              </li>
              <li>
                <Link to="/cart">Корзина</Link>
              </li>
              <li>
                <Link to="/faq">Вопрос-ответ</Link>
              </li>
            </ul>
          </div>

          <div className={styles.section}>
            <h3 className={styles.title}>Контакты</h3>
            <div className={styles.contacts}>
              <p>8 (800) 123-45-67</p>
              <p>info@techmarket.ru</p>
              <p>г. Москва, ул. Примерная, д. 1</p>
            </div>
            <div className={styles.social}>
              <a
                href="https://vk.com"
                target="_blank"
                rel="noopener noreferrer"
              >
                <FaVk />
              </a>
              <a href="https://t.me" target="_blank" rel="noopener noreferrer">
                <FaTelegram />
              </a>
              <a
                href="https://youtube.com"
                target="_blank"
                rel="noopener noreferrer"
              >
                <FaYoutube />
              </a>
              <a
                href="https://instagram.com"
                target="_blank"
                rel="noopener noreferrer"
              >
                <FaInstagram />
              </a>
            </div>
          </div>
        </div>

        <div className={styles.bottom}>
          <p>&copy; 2024 TechMarket. Все права защищены.</p>
          <p>Интернет-магазин электроники и гаджетов</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
