import React, { useState } from "react";
import { Link } from "react-router-dom";
import { FaShoppingCart, FaUser, FaBars, FaTimes } from "react-icons/fa";
import SearchBar from "../search/SearchBar";
import styles from "./Header.module.css";

const Header = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const cartItemCount = 3; // В будущем будет из Redux

  return (
    <header className={styles.header}>
      <div className="container">
        <div className={styles.headerContent}>
          {/* Логотип */}
          <Link to="/" className={styles.logo}>
            <span className={styles.logoIcon}>🛍️</span>
            <span className={styles.logoText}>TechMarket</span>
          </Link>

          {/* Поиск (скрывается на мобильных) */}
          <div className={styles.searchContainer}>
            <SearchBar />
          </div>

          {/* Навигация */}
          <nav className={`${styles.nav} ${isMenuOpen ? styles.navOpen : ""}`}>
            <Link to="/catalog" className={styles.navLink}>
              Каталог
            </Link>
            <Link to="/about" className={styles.navLink}>
              О нас
            </Link>
            <Link to="/contacts" className={styles.navLink}>
              Контакты
            </Link>

            {/* Иконки */}
            <div className={styles.navIcons}>
              <Link to="/cart" className={styles.cartIcon}>
                <FaShoppingCart />
                {cartItemCount > 0 && (
                  <span className={styles.cartBadge}>{cartItemCount}</span>
                )}
              </Link>

              <Link to="/profile" className={styles.userIcon}>
                <FaUser />
              </Link>
            </div>
          </nav>

          {/* Кнопка мобильного меню */}
          <button
            className={styles.mobileMenuBtn}
            onClick={() => setIsMenuOpen(!isMenuOpen)}
          >
            {isMenuOpen ? <FaTimes /> : <FaBars />}
          </button>
        </div>
      </div>

      {/* Мобильный поиск (показывается только на мобильных) */}
      <div className={styles.mobileSearch}>
        <SearchBar />
      </div>
    </header>
  );
};

export default Header;
