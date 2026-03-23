import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { FaShoppingCart, FaUser, FaBars, FaTimes } from "react-icons/fa";
import { useDispatch, useSelector } from "react-redux";
import SearchBar from "../search/SearchBar";
import QuantityStepper from "../../features/cart/QuantityStepper";
import { clearCart } from "../../features/cart/cartSlice";
import styles from "./Header.module.css";

const Header = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isMiniCartOpen, setIsMiniCartOpen] = useState(false);
  const miniCartRef = useRef(null);
  const dispatch = useDispatch();
  const cartItemCount = useSelector((state) => state.cart.totalQuantity || 0);
  const cartItems = useSelector((state) => state.cart.items || []);
  const cartTotal = useSelector((state) => state.cart.totalAmount || 0);

  useEffect(() => {
    const onClick = (e) => {
      if (!isMiniCartOpen) return;
      if (miniCartRef.current && !miniCartRef.current.contains(e.target)) {
        setIsMiniCartOpen(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [isMiniCartOpen]);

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

            {/* Иконки */}
            <div className={styles.navIcons}>
              <div className={styles.cartWrap} ref={miniCartRef}>
                <button
                  type="button"
                  className={styles.cartIcon}
                  onClick={() => setIsMiniCartOpen((v) => !v)}
                  aria-label="Корзина"
                >
                  <FaShoppingCart />
                  {cartItemCount > 0 && (
                    <span className={styles.cartBadge}>{cartItemCount}</span>
                  )}
                </button>

                {isMiniCartOpen && (
                  <div className={styles.miniCart}>
                    <div className={styles.miniCartTitle}>Корзина</div>

                    {cartItems.length === 0 ? (
                      <div className={styles.miniCartEmpty}>
                        Корзина пуста
                      </div>
                    ) : (
                      <>
                        <div className={styles.miniCartList}>
                          {cartItems.map((item) => (
                            <div key={item.id} className={styles.miniCartItem}>
                              <div>
                                <div className={styles.miniCartName}>
                                  {item.name}
                                </div>
                                <div className={styles.miniCartMeta}>
                                  {new Intl.NumberFormat("ru-RU").format(
                                    item.price || 0,
                                  )}{" "}
                                  ₽
                                </div>
                              </div>
                              <QuantityStepper
                                productId={item.id}
                                quantity={item.quantity}
                                maxQuantity={
                                  typeof item.availableQuantity === "number"
                                    ? item.availableQuantity
                                    : undefined
                                }
                                size="sm"
                              />
                            </div>
                          ))}
                        </div>

                        <div className={styles.miniCartFooter}>
                          <div>
                            <strong>
                              {new Intl.NumberFormat("ru-RU").format(cartTotal)}{" "}
                              ₽
                            </strong>
                          </div>
                          <div className={styles.miniCartActions}>
                            <button
                              type="button"
                              className="btn btn-outline"
                              onClick={() => dispatch(clearCart())}
                              title="Очистить корзину"
                            >
                              Очистить
                            </button>
                            <Link
                              to="/cart"
                              className="btn btn-primary"
                              onClick={() => setIsMiniCartOpen(false)}
                            >
                              Оформить заказ
                            </Link>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>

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
