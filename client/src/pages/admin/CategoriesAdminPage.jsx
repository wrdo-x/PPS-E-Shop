import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Layout from "../../components/layout/Layout";
import api from "../../services/api";
import styles from "./CategoriesAdminPage.module.css";
import adminStyles from "./Admin.module.css";

const CategoriesAdminPage = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);

  const [catSearch, setCatSearch] = useState("");
  const [brandSearch, setBrandSearch] = useState("");

  const [catName, setCatName] = useState("");
  const [catDesc, setCatDesc] = useState("");
  const [brandName, setBrandName] = useState("");
  const [brandCountry, setBrandCountry] = useState("");
  const [categoriesJson, setCategoriesJson] = useState("");
  const [brandsJson, setBrandsJson] = useState("");
  const [importBusy, setImportBusy] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      const [c, b] = await Promise.all([
        api.get("/categories"),
        api.get("/brands"),
      ]);
      setCategories(Array.isArray(c) ? c : []);
      setBrands(Array.isArray(b) ? b : []);
    } catch (e) {
      setError(e.message || "Не удалось загрузить данные");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const user = JSON.parse(localStorage.getItem("user") || "{}");
    if (user.role !== "admin") {
      navigate("/");
      return;
    }
    load();
  }, [navigate, load]);

  const filteredCategories = useMemo(() => {
    const q = catSearch.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter((c) => {
      const name = (c?.name || "").toLowerCase();
      const slug = (c?.slug || "").toLowerCase();
      return name.includes(q) || slug.includes(q);
    });
  }, [categories, catSearch]);

  const filteredBrands = useMemo(() => {
    const q = brandSearch.trim().toLowerCase();
    if (!q) return brands;
    return brands.filter((b) => {
      const name = (b?.name || "").toLowerCase();
      const country = (b?.country || "").toLowerCase();
      return name.includes(q) || country.includes(q);
    });
  }, [brands, brandSearch]);

  const addCategory = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    try {
      await api.post("/admin/categories", {
        name: catName.trim(),
        description: catDesc.trim() || null,
      });
      setCatName("");
      setCatDesc("");
      setSuccess("Категория добавлена");
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const addBrand = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    try {
      await api.post("/admin/brands", {
        name: brandName.trim(),
        country: brandCountry.trim() || null,
      });
      setBrandName("");
      setBrandCountry("");
      setSuccess("Бренд добавлен");
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const deleteCategory = async (id) => {
    if (!window.confirm("Удалить категорию?")) return;
    setError("");
    setSuccess("");
    try {
      await api.delete(`/admin/categories/${id}`);
      setSuccess("Категория удалена");
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const deleteBrand = async (id) => {
    if (!window.confirm("Удалить бренд?")) return;
    setError("");
    setSuccess("");
    try {
      await api.delete(`/admin/brands/${id}`);
      setSuccess("Бренд удалён");
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const importCategoriesJson = async () => {
    setError("");
    setSuccess("");
    let parsed;
    try {
      parsed = JSON.parse(categoriesJson);
    } catch (e) {
      setError(`Категории JSON: ${e.message}`);
      return;
    }
    setImportBusy(true);
    try {
      const res = await api.post("/admin/categories/import-json", parsed);
      const summary = [
        `Создано: ${res.created?.length ?? 0}`,
        `Пропущено: ${res.skipped?.length ?? 0}`,
        res.errors?.length ? `Ошибок: ${res.errors.length}` : "",
      ]
        .filter(Boolean)
        .join(" · ");
      setSuccess(`Импорт категорий: ${summary}`);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setImportBusy(false);
    }
  };

  const importBrandsJson = async () => {
    setError("");
    setSuccess("");
    let parsed;
    try {
      parsed = JSON.parse(brandsJson);
    } catch (e) {
      setError(`Бренды JSON: ${e.message}`);
      return;
    }
    setImportBusy(true);
    try {
      const res = await api.post("/admin/brands/import-json", parsed);
      const summary = [
        `Создано: ${res.created?.length ?? 0}`,
        `Пропущено: ${res.skipped?.length ?? 0}`,
        res.errors?.length ? `Ошибок: ${res.errors.length}` : "",
      ]
        .filter(Boolean)
        .join(" · ");
      setSuccess(`Импорт брендов: ${summary}`);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setImportBusy(false);
    }
  };

  if (loading) {
    return (
      <Layout>
        <div className={adminStyles.loading}>Загрузка...</div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className={adminStyles.adminContainer}>
        <h1 className={adminStyles.adminTitle}>Категории и бренды</h1>

        <p className={styles.backLink}>
          <button
            type="button"
            className={styles.linkBtn}
            onClick={() => navigate("/admin")}
          >
            ← К панели администратора
          </button>
        </p>

        {error && <div className={adminStyles.error}>{error}</div>}
        {success && <div className={adminStyles.success}>{success}</div>}

        <div className={styles.grid}>
          <section className={styles.card}>
            <h2 className={styles.cardTitle}>Категории</h2>

            <form onSubmit={addCategory} className={styles.inlineForm}>
              <div className={styles.formGroup}>
                <label htmlFor="cat-name">Название *</label>
                <input
                  id="cat-name"
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  required
                  maxLength={120}
                  placeholder="Например: Мониторы"
                />
              </div>
              <div className={styles.formGroup}>
                <label htmlFor="cat-desc">Описание</label>
                <input
                  id="cat-desc"
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  maxLength={500}
                  placeholder="Необязательно"
                />
              </div>
              <button
                type="submit"
                className={styles.primaryBtn}
                disabled={importBusy}
              >
                Добавить категорию
              </button>
            </form>

            <div className={styles.jsonBlock}>
              <label htmlFor="cat-json">Импорт из JSON</label>
              <textarea
                id="cat-json"
                className={styles.jsonTextarea}
                value={categoriesJson}
                onChange={(e) => setCategoriesJson(e.target.value)}
                placeholder={`[\n  { "name": "Категория 1", "description": "..." },\n  "Категория 2"\n]`}
                spellCheck={false}
              />
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={importCategoriesJson}
                disabled={importBusy}
              >
                Импортировать категории
              </button>
            </div>

            <div className={styles.searchBlock}>
              <div className={styles.searchRow}>
                <input
                  type="text"
                  className={styles.searchInput}
                  value={catSearch}
                  onChange={(e) => setCatSearch(e.target.value)}
                  placeholder="Поиск категории по названию/slug..."
                  maxLength={120}
                />
                {catSearch && (
                  <button
                    type="button"
                    className={styles.clearSearchBtn}
                    onClick={() => setCatSearch("")}
                  >
                    Очистить
                  </button>
                )}
              </div>
            </div>

            <ul className={styles.list}>
              {filteredCategories.length === 0 ? (
                <li className={styles.listEmpty}>Ничего не найдено</li>
              ) : (
                filteredCategories.map((c) => (
                <li key={c.id} className={styles.listItem}>
                  <span>
                    <strong>{c.name}</strong>
                    {c.slug && (
                      <span className={styles.muted}> · {c.slug}</span>
                    )}
                  </span>
                  <button
                    type="button"
                    className={styles.dangerBtn}
                    onClick={() => deleteCategory(c.id)}
                    disabled={importBusy}
                  >
                    Удалить
                  </button>
                </li>
              ))
              )}
            </ul>
          </section>

          <section className={styles.card}>
            <h2 className={styles.cardTitle}>Бренды</h2>

            <form onSubmit={addBrand} className={styles.inlineForm}>
              <div className={styles.formGroup}>
                <label htmlFor="brand-name">Название *</label>
                <input
                  id="brand-name"
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  required
                  maxLength={120}
                  placeholder="Например: AMD"
                />
              </div>
              <div className={styles.formGroup}>
                <label htmlFor="brand-country">Страна</label>
                <input
                  id="brand-country"
                  value={brandCountry}
                  onChange={(e) => setBrandCountry(e.target.value)}
                  maxLength={80}
                  placeholder="Необязательно"
                />
              </div>
              <button
                type="submit"
                className={styles.primaryBtn}
                disabled={importBusy}
              >
                Добавить бренд
              </button>
            </form>

            <div className={styles.jsonBlock}>
              <label htmlFor="brand-json">Импорт из JSON</label>
              <textarea
                id="brand-json"
                className={styles.jsonTextarea}
                value={brandsJson}
                onChange={(e) => setBrandsJson(e.target.value)}
                placeholder={`[\n  { "name": "AMD", "country": "США" },\n  "Intel"\n]`}
                spellCheck={false}
              />
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={importBrandsJson}
                disabled={importBusy}
              >
                Импортировать бренды
              </button>
            </div>

            <div className={styles.searchBlock}>
              <div className={styles.searchRow}>
                <input
                  type="text"
                  className={styles.searchInput}
                  value={brandSearch}
                  onChange={(e) => setBrandSearch(e.target.value)}
                  placeholder="Поиск бренда по названию/стране..."
                  maxLength={120}
                />
                {brandSearch && (
                  <button
                    type="button"
                    className={styles.clearSearchBtn}
                    onClick={() => setBrandSearch("")}
                  >
                    Очистить
                  </button>
                )}
              </div>
            </div>

            <ul className={styles.list}>
              {filteredBrands.length === 0 ? (
                <li className={styles.listEmpty}>Ничего не найдено</li>
              ) : (
                filteredBrands.map((b) => (
                  <li key={b.id} className={styles.listItem}>
                    <span>
                      <strong>{b.name}</strong>
                      {b.country && (
                        <span className={styles.muted}> · {b.country}</span>
                      )}
                    </span>
                    <button
                      type="button"
                      className={styles.dangerBtn}
                      onClick={() => deleteBrand(b.id)}
                      disabled={importBusy}
                    >
                      Удалить
                    </button>
                  </li>
                ))
              )}
            </ul>
          </section>
        </div>
      </div>
    </Layout>
  );
};

export default CategoriesAdminPage;
