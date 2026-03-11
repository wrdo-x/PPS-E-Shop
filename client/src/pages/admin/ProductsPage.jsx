import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import Layout from "../../components/layout/Layout";
import ConfirmDialog from "../../components/admin/ConfirmDialog";
import { getImageUrl, handleImageError } from "../../utils/imageHelper"; // Импортируем хелперы
import styles from "./Admin.module.css";
import useSubmitProtection from "../../hooks/useSubmitProtection";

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
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [deleteType, setDeleteType] = useState("soft");

  const deleteProduct = async (productId, type) => {
    const token = localStorage.getItem("token");
    const endpoint =
      type === "hard"
        ? `http://localhost:5000/api/admin/products/${productId}/hard`
        : `http://localhost:5000/api/admin/products/${productId}`;

    const response = await fetch(endpoint, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Ошибка при удалении");
    }

    setSuccess(`✅ Товар удален`);
    await fetchProducts();
    setDialogOpen(false);
    setTimeout(() => setSuccess(""), 3000);
  };

  const {
    isSubmitting,
    error: submitError,
    execute,
  } = useSubmitProtection(deleteProduct);

  // Загрузка товаров и данных для фильтров
  useEffect(() => {
    fetchProducts();
    fetchCategories();
    fetchBrands();
  }, []);

  // Функция фильтрации и поиска
  const filterProducts = () => {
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
  };

  // Применение фильтров
  useEffect(() => {
    if (products.length > 0) {
      filterProducts();
    }
  }, [products, searchTerm, statusFilter, categoryFilter, brandFilter, sortBy]);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const response = await fetch(
        "http://localhost:5000/api/products?limit=1000&includeInactive=true",
      );
      const data = await response.json();
      setProducts(data.products || []);
    } catch (err) {
      setError("Ошибка при загрузке товаров");
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const response = await fetch("http://localhost:5000/api/categories");
      const data = await response.json();
      setCategories(data || []);
    } catch (err) {
      console.error("Ошибка загрузки категорий:", err);
    }
  };

  const fetchBrands = async () => {
    try {
      const response = await fetch("http://localhost:5000/api/brands");
      const data = await response.json();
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

  const handleDeleteClick = (product, type) => {
    setSelectedProduct(product);
    setDeleteType(type);
    setDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!selectedProduct) return;
    await execute(selectedProduct.id, deleteType);
  };

  const handleRestore = async (id) => {
    try {
      const token = localStorage.getItem("token");
      const response = await fetch(
        `http://localhost:5000/api/admin/products/${id}/restore`,
        {
          method: "PUT",
          headers: { Authorization: `Bearer ${token}` },
        },
      );

      if (!response.ok) throw new Error("Ошибка при восстановлении");

      setSuccess(`✅ Товар восстановлен`);
      await fetchProducts();
      setTimeout(() => setSuccess(""), 3000);
    } catch (err) {
      setError(err.message);
      setTimeout(() => setError(""), 3000);
    }
  };

  const resetFilters = () => {
    setSearchTerm("");
    setStatusFilter("all");
    setCategoryFilter("all");
    setBrandFilter("all");
    setSortBy("id_desc");
  };

  if (loading)
    return (
      <Layout>
        <div className={styles.loading}>Загрузка...</div>
      </Layout>
    );

  return (
    <Layout>
      <div className={styles.adminContainer}>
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
              placeholder="🔍 Поиск по названию, описанию или ID..."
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
              🔄 Сброс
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
                <th>Действия</th>
              </tr>
            </thead>
            <tbody>
              {paginatedProducts.length > 0 ? (
                paginatedProducts.map((product) => (
                  <tr
                    key={product.id}
                    className={!product.is_active ? styles.inactiveRow : ""}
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
                    <td className={styles.productNameCell}>
                      {product.name}
                      {product.name.toLowerCase().includes("ryzen") && (
                        <span className={styles.highlight}>🔥</span>
                      )}
                    </td>
                    <td>{product.category_name || "—"}</td>
                    <td>{product.brand_name || "—"}</td>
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
                    <td className={styles.actionsCell}>
                      <button
                        className={styles.editButton}
                        onClick={() =>
                          navigate(`/admin/products/edit/${product.id}`)
                        }
                        title="Редактировать"
                      >
                        ✏️
                      </button>

                      {product.is_active ? (
                        <>
                          <button
                            className={styles.deleteButton}
                            onClick={() => handleDeleteClick(product, "soft")}
                          >
                            🗑️
                          </button>
                          <button
                            className={styles.hardDeleteButton}
                            onClick={() => handleDeleteClick(product, "hard")}
                            disabled={isSubmitting}
                            title="Полностью удалить"
                          >
                            ⚠️
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            className={styles.restoreButton}
                            onClick={() => handleRestore(product.id)}
                            disabled={isSubmitting}
                            title="Восстановить"
                          >
                            🔄
                          </button>
                          <button
                            className={styles.hardDeleteButton}
                            onClick={() => handleDeleteClick(product, "hard")}
                            disabled={isSubmitting}
                            title="Удалить навсегда"
                          >
                            ⚠️
                          </button>
                        </>
                      )}
                    </td>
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

        <ConfirmDialog
          isOpen={dialogOpen}
          onClose={() => setDialogOpen(false)}
          onConfirm={handleDeleteConfirm}
          title={
            deleteType === "hard" ? "Полное удаление" : "Переместить в корзину"
          }
          message={
            deleteType === "hard"
              ? `Вы уверены, что хотите полностью удалить товар "${selectedProduct?.name}"? Это действие нельзя отменить.`
              : `Переместить товар "${selectedProduct?.name}" в корзину? Его можно будет восстановить позже.`
          }
          danger={deleteType === "hard"}
        />
      </div>
    </Layout>
  );
};

export default ProductsPage;
