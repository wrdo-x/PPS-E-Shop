import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import AdminLayout from "../../components/admin/AdminLayout";
import { getImageUrl, handleImageError } from "../../utils/imageHelper"; // Импортируем хелперы
import styles from "./Admin.module.css";
import useSubmitProtection from "../../hooks/useSubmitProtection";
import api from "../../services/api";

const ProductsPage = () => {
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [filteredProducts, setFilteredProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Состояние для поиска и фильтрации
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [brandFilter, setBrandFilter] = useState("all");
  const [sortBy, setSortBy] = useState("id_desc");

  // Для пагинации
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(20);

  // Данные для фильтров
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);

  // Для диалога удаления
  const [productModal, setProductModal] = useState(null);

  const deleteProduct = async (productId, type) => {
    const endpoint =
      type === "hard"
        ? `/admin/products/${productId}/hard`
        : `/admin/products/${productId}`;
    await api.delete(endpoint);

    setSuccess(`Товар удален`);
    await fetchProducts();
    setTimeout(() => setSuccess(""), 3000);
  };

  const {
    isSubmitting,
    execute,
  } = useSubmitProtection(deleteProduct);

  // Загрузка товаров и данных для фильтров
  useEffect(() => {
    fetchProducts();
    fetchCategories();
    fetchBrands();
  }, []);

  // Функция фильтрации и поиска
  const filterProducts = useCallback(() => {
    let filtered = [...products];

    // Поиск по названию, описанию, ID
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(
        (p) =>
          p.name.toLowerCase().includes(term) ||
          (p.description && p.description.toLowerCase().includes(term)) ||
          p.id.toString().includes(term),
      );
    }

    // Фильтр по статусу
    if (statusFilter !== "all") {
      filtered = filtered.filter((p) =>
        statusFilter === "active" ? p.is_active : !p.is_active,
      );
    }

    // Фильтр по категории
    if (categoryFilter !== "all") {
      filtered = filtered.filter(
        (p) => p.category_id === parseInt(categoryFilter),
      );
    }

    // Фильтр по бренду
    if (brandFilter !== "all") {
      filtered = filtered.filter((p) => p.brand_id === parseInt(brandFilter));
    }

    // Сортировка
    filtered.sort((a, b) => {
      switch (sortBy) {
        case "id_asc":
          return a.id - b.id;
        case "id_desc":
          return b.id - a.id;
        case "name_asc":
          return a.name.localeCompare(b.name);
        case "name_desc":
          return b.name.localeCompare(a.name);
        case "price_asc":
          return (a.price || 0) - (b.price || 0);
        case "price_desc":
          return (b.price || 0) - (a.price || 0);
        default:
          return b.id - a.id;
      }
    });

    setFilteredProducts(filtered);
    setCurrentPage(1);
  }, [products, searchTerm, statusFilter, categoryFilter, brandFilter, sortBy]);

  // Применение фильтров
  useEffect(() => {
    if (products.length > 0) {
      filterProducts();
    }
  }, [products, filterProducts]);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const data = await api.getProducts({ limit: 1000, includeInactive: true });
      setProducts(data.products || []);
    } catch (err) {
      setError("Ошибка при загрузке товаров");
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const data = await api.get("/categories");
      setCategories(data || []);
    } catch (err) {
      console.error("Ошибка загрузки категорий:", err);
    }
  };

  const fetchBrands = async () => {
    try {
      const data = await api.get("/brands");
      setBrands(data || []);
    } catch (err) {
      console.error("Ошибка загрузки брендов:", err);
    }
  };

  // Пагинация
  const paginatedProducts = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    const end = start + itemsPerPage;
    return filteredProducts.slice(start, end);
  }, [filteredProducts, currentPage, itemsPerPage]);

  const totalPages = Math.ceil(filteredProducts.length / itemsPerPage);

  const handleRestore = async (id) => {
    try {
      await api.put(`/admin/products/${id}/restore`);

      setSuccess(`Товар восстановлен`);
      await fetchProducts();
      setTimeout(() => setSuccess(""), 3000);
    } catch (err) {
      setError(err.message);
      setTimeout(() => setError(""), 3000);
    }
  };

  const brandsById = useMemo(() => {
    const map = new Map();
    brands.forEach((b) => {
      map.set(Number(b.id), b.name);
    });
    return map;
  }, [brands]);

  const categoriesById = useMemo(() => {
    const map = new Map();
    categories.forEach((c) => {
      map.set(Number(c.id), c.name);
    });
    return map;
  }, [categories]);

  const resolveBrandName = useCallback(
    (product) =>
      product?.brand_name ||
      product?.brand?.name ||
      product?.brand?.title ||
      brandsById.get(Number(product?.brand_id)) ||
      "—",
    [brandsById],
  );

  const resolveCategoryName = useCallback(
    (product) =>
      product?.category_name ||
      product?.category?.name ||
      categoriesById.get(Number(product?.category_id)) ||
      "—",
    [categoriesById],
  );

  const openProductModal = (product) => setProductModal(product);
  const closeProductModal = () => setProductModal(null);

  const handleProductAction = async (product, action) => {
    if (!product?.id) return;
    if (action === "edit") {
      navigate(`/admin/products/edit/${product.id}`);
      return;
    }
    if (action === "restore") {
      await handleRestore(product.id);
      closeProductModal();
      return;
    }
    if (action === "soft-delete") {
      const ok = window.confirm(`Переместить товар "${product.name}" в корзину?`);
      if (!ok) return;
      await execute(product.id, "soft");
      closeProductModal();
      return;
    }
    if (action === "hard-delete") {
      const ok = window.confirm(
        `Полностью удалить товар "${product.name}"? Это действие нельзя отменить.`,
      );
      if (!ok) return;
      await execute(product.id, "hard");
      closeProductModal();
    }
  };

  const resetFilters = () => {
    setSearchTerm("");
    setStatusFilter("all");
    setCategoryFilter("all");
    setBrandFilter("all");
    setSortBy("id_desc");
  };

  if (loading) {
    return (
      <AdminLayout>
        <div className={styles.loading}>Загрузка...</div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
        <div className={styles.header}>
          <h1 className={styles.adminTitle}>Управление товарами</h1>
          <button
            className={styles.addButton}
            onClick={() => navigate("/admin/products/add")}
          >
            + Добавить товар
          </button>
        </div>

        {error && <div className={styles.error}>{error}</div>}
        {success && <div className={styles.success}>{success}</div>}

        {/* Панель поиска и фильтров */}
        <div className={styles.filtersPanel}>
          <div className={styles.searchBox}>
            <input
              type="text"
              placeholder="Поиск по названию, описанию или ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className={styles.searchInput}
            />
            {searchTerm && (
              <span className={styles.searchResultsCount}>
                Найдено: {filteredProducts.length}
              </span>
            )}
          </div>

          <div className={styles.filtersRow}>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={styles.filterSelect}
            >
              <option value="all">Все статусы</option>
              <option value="active">Активные</option>
              <option value="inactive">В корзине</option>
            </select>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className={styles.filterSelect}
            >
              <option value="all">Все категории</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>

            <select
              value={brandFilter}
              onChange={(e) => setBrandFilter(e.target.value)}
              className={styles.filterSelect}
            >
              <option value="all">Все бренды</option>
              {brands.map((brand) => (
                <option key={brand.id} value={brand.id}>
                  {brand.name}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className={styles.filterSelect}
            >
              <option value="id_desc">Сначала новые (ID ↓)</option>
              <option value="id_asc">Сначала старые (ID ↑)</option>
              <option value="name_asc">Название (А-Я)</option>
              <option value="name_desc">Название (Я-А)</option>
              <option value="price_asc">Цена (по возрастанию)</option>
              <option value="price_desc">Цена (по убыванию)</option>
            </select>

            <button
              onClick={resetFilters}
              className={styles.resetButton}
              title="Сбросить фильтры"
            >
              Сброс
            </button>
          </div>

          <div className={styles.statsBar}>
            <span>
              Всего товаров: <strong>{products.length}</strong>
            </span>
            <span>
              Активных:{" "}
              <strong className={styles.activeCount}>
                {products.filter((p) => p.is_active).length}
              </strong>
            </span>
            <span>
              В корзине:{" "}
              <strong className={styles.inactiveCount}>
                {products.filter((p) => !p.is_active).length}
              </strong>
            </span>
            {filteredProducts.length !== products.length && (
              <span className={styles.filteredCount}>
                Показано: {filteredProducts.length}
              </span>
            )}
          </div>
        </div>

        {/* Таблица товаров */}
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>ID</th>
                <th>Фото</th>
                <th>Название</th>
                <th>Категория</th>
                <th>Бренд</th>
                <th>Цена</th>
                <th>Наличие</th>
                <th>Статус</th>
                <th aria-label="Подробнее"></th>
              </tr>
            </thead>
            <tbody>
              {paginatedProducts.length > 0 ? (
                paginatedProducts.map((product) => (
                  <tr
                    key={product.id}
                    className={`${!product.is_active ? styles.inactiveRow : ""} ${styles.clickableRow}`}
                    onClick={() => openProductModal(product)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        openProductModal(product);
                      }
                    }}
                  >
                    <td>{product.id}</td>
                    <td>
                      <img
                        src={getImageUrl(product.image)}
                        alt={product.name}
                        className={styles.productImage}
                        onError={handleImageError}
                        loading="lazy"
                      />
                    </td>
                    <td className={styles.productNameCell} title={product.name}>
                      {product.name}
                    </td>
                    <td title={resolveCategoryName(product)}>
                      <span className={styles.truncateCell}>{resolveCategoryName(product)}</span>
                    </td>
                    <td title={resolveBrandName(product)}>
                      <span className={styles.truncateCell}>{resolveBrandName(product)}</span>
                    </td>
                    <td className={styles.priceCell}>
                      {product.price?.toLocaleString()} ₽
                      {product.old_price && (
                        <span className={styles.oldPrice}>
                          {product.old_price.toLocaleString()} ₽
                        </span>
                      )}
                    </td>
                    <td>
                      <span
                        className={
                          product.quantity > 0
                            ? styles.inStock
                            : styles.outOfStock
                        }
                      >
                        {product.quantity || 0} шт.
                      </span>
                    </td>
                    <td>
                      <span
                        className={
                          product.is_active ? styles.active : styles.inactive
                        }
                      >
                        {product.is_active ? "Активен" : "В корзине"}
                      </span>
                    </td>
                    <td className={styles.actionsCell}></td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="9" className={styles.noResults}>
                    {searchTerm
                      ? "Ничего не найдено по вашему запросу"
                      : "Товары не найдены"}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Пагинация */}
        {totalPages > 1 && (
          <div className={styles.pagination}>
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className={styles.pageButton}
            >
              ←
            </button>

            {[...Array(totalPages)].map((_, i) => {
              const page = i + 1;
              if (
                page === 1 ||
                page === totalPages ||
                (page >= currentPage - 2 && page <= currentPage + 2)
              ) {
                return (
                  <button
                    key={page}
                    onClick={() => setCurrentPage(page)}
                    className={`${styles.pageButton} ${currentPage === page ? styles.activePage : ""}`}
                  >
                    {page}
                  </button>
                );
              } else if (page === currentPage - 3 || page === currentPage + 3) {
                return (
                  <span key={page} className={styles.pageDots}>
                    ...
                  </span>
                );
              }
              return null;
            })}

            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className={styles.pageButton}
            >
              →
            </button>
          </div>
        )}

        {productModal && (
          <div className={styles.entityModalOverlay} onClick={closeProductModal}>
            <div
              className={styles.entityModal}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
            >
              <div className={styles.entityModalHeader}>
                <h3 className={styles.entityModalTitle}>Товар #{productModal.id}</h3>
                <button type="button" className={styles.closeBtn} onClick={closeProductModal}>
                  Закрыть
                </button>
              </div>
              <div className={styles.entityProductGrid}>
                <img
                  src={getImageUrl(productModal.image)}
                  alt={productModal.name}
                  className={styles.entityProductImage}
                  onError={handleImageError}
                />
                <div className={styles.entityDetails}>
                  <div><strong>Название:</strong> {productModal.name}</div>
                  <div><strong>Категория:</strong> {resolveCategoryName(productModal)}</div>
                  <div><strong>Бренд:</strong> {resolveBrandName(productModal)}</div>
                  <div><strong>Цена:</strong> {Number(productModal.price || 0).toLocaleString("ru-RU")} ₽</div>
                  <div><strong>Наличие:</strong> {productModal.quantity || 0} шт.</div>
                  <div><strong>Статус:</strong> {productModal.is_active ? "Активен" : "В корзине"}</div>
                </div>
              </div>
              <div className={styles.entityModalActions}>
                <button type="button" className="btn btn-outline" onClick={() => handleProductAction(productModal, "edit")}>
                  Редактировать
                </button>
                {productModal.is_active ? (
                  <button
                    type="button"
                    className="btn btn-outline"
                    disabled={isSubmitting}
                    onClick={() => handleProductAction(productModal, "soft-delete")}
                  >
                    Заморозить
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-outline"
                    disabled={isSubmitting}
                    onClick={() => handleProductAction(productModal, "restore")}
                  >
                    Восстановить
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={isSubmitting}
                  onClick={() => handleProductAction(productModal, "hard-delete")}
                >
                  Удалить
                </button>
              </div>
            </div>
          </div>
        )}
    </AdminLayout>
  );
};

export default ProductsPage;
