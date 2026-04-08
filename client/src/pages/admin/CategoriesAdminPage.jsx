import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Layout from "../../components/layout/Layout";
import api from "../../services/api";
import styles from "./CategoriesAdminPage.module.css";
import adminStyles from "./Admin.module.css";

const makeSchemaFieldRow = (field = {}) => ({
  _id: `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`,
  key: String(field?.key || "").trim(),
  label: String(field?.label || "").trim(),
  type: field?.type === "enum" ? "enum" : "number",
  filter: field?.filter === "multi" ? "multi" : "range",
  required: !!field?.required,
});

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
  const [schemaOpenId, setSchemaOpenId] = useState(null);
  const [schemaText, setSchemaText] = useState("");
  const [schemaError, setSchemaError] = useState("");
  const [schemaSaving, setSchemaSaving] = useState(false);
  const [schemaFields, setSchemaFields] = useState([]);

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

  const emptySchema = useMemo(() => ({ fields: [] }), []);

  const openSchema = (cat) => {
    setSchemaError("");
    setSchemaOpenId(cat.id);
    const base =
      cat?.spec_schema != null && typeof cat.spec_schema === "object"
        ? cat.spec_schema
        : emptySchema;
    setSchemaText(JSON.stringify(base, null, 2));
    const fields = Array.isArray(base?.fields) ? base.fields : [];
    setSchemaFields(fields.map((f) => makeSchemaFieldRow(f)));
  };

  const closeSchema = () => {
    setSchemaOpenId(null);
    setSchemaText("");
    setSchemaError("");
    setSchemaFields([]);
  };

  const saveSchema = async () => {
    if (!schemaOpenId) return;
    setSchemaError("");
    const errors = [];
    const seen = new Set();
    const cleanFields = schemaFields
      .map((f, idx) => {
        const key = String(f.key || "").trim();
        const label = String(f.label || "").trim();
        const type = f.type === "enum" ? "enum" : "number";
        const filter = type === "enum" ? "multi" : "range";
        const required = !!f.required;
        if (!key) {
          errors.push(`Строка ${idx + 1}: ключ обязателен`);
          return null;
        }
        if (!/^[a-zA-Z0-9_]{1,50}$/.test(key)) {
          errors.push(`Строка ${idx + 1}: ключ "${key}" должен быть латиница/цифры/_`);
          return null;
        }
        if (seen.has(key)) {
          errors.push(`Повтор ключа: "${key}"`);
          return null;
        }
        seen.add(key);
        return { key, label: label || key, type, filter, required };
      })
      .filter(Boolean);
    if (errors.length) {
      setSchemaError(errors[0]);
      return;
    }
    const parsed = cleanFields.length ? { fields: cleanFields } : null;
    setSchemaSaving(true);
    try {
      await api.put(`/admin/categories/${schemaOpenId}/spec-schema`, {
        spec_schema: parsed,
      });
      setSuccess("Схема характеристик сохранена");
      await load();
      closeSchema();
    } catch (e) {
      setSchemaError(e.message || "Не удалось сохранить схему");
    } finally {
      setSchemaSaving(false);
    }
  };

  const updateField = (index, patch) => {
    setSchemaFields((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], ...patch };
      // sync JSON preview for advanced users
      const schemaObj = { fields: next.map((f) => ({
        key: String(f.key || "").trim(),
        label: String(f.label || "").trim(),
        type: f.type === "enum" ? "enum" : "number",
        filter: (f.type === "enum" ? "multi" : "range"),
        required: !!f.required,
      })) };
      setSchemaText(JSON.stringify(schemaObj, null, 2));
      return next;
    });
  };

  const addFieldRow = () => {
    setSchemaFields((prev) => {
      const next = [...prev, makeSchemaFieldRow()];
      const schemaObj = { fields: next.map((f) => ({
        key: String(f.key || "").trim(),
        label: String(f.label || "").trim(),
        type: f.type === "enum" ? "enum" : "number",
        filter: (f.type === "enum" ? "multi" : "range"),
        required: !!f.required,
      })) };
      setSchemaText(JSON.stringify(schemaObj, null, 2));
      return next;
    });
  };

  const removeFieldRow = (index) => {
    setSchemaFields((prev) => {
      const next = prev.filter((_, i) => i !== index);
      const schemaObj = { fields: next.map((f) => ({
        key: String(f.key || "").trim(),
        label: String(f.label || "").trim(),
        type: f.type === "enum" ? "enum" : "number",
        filter: (f.type === "enum" ? "multi" : "range"),
        required: !!f.required,
      })) };
      setSchemaText(JSON.stringify(schemaObj, null, 2));
      return next;
    });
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
                  <li key={c.id}>
                    <div className={styles.listItem}>
                      <span>
                        <strong>{c.name}</strong>
                        {c.slug && (
                          <span className={styles.muted}> · {c.slug}</span>
                        )}
                      </span>
                      <span className={styles.categoryActions}>
                        <button
                          type="button"
                          className={styles.schemaBtn}
                          onClick={() =>
                            schemaOpenId === c.id ? closeSchema() : openSchema(c)
                          }
                          disabled={importBusy}
                        >
                          {schemaOpenId === c.id ? "Закрыть схему" : "Схема"}
                        </button>
                        <button
                          type="button"
                          className={styles.dangerBtn}
                          onClick={() => deleteCategory(c.id)}
                          disabled={importBusy}
                        >
                          Удалить
                        </button>
                      </span>
                    </div>

                    {schemaOpenId === c.id && (
                      <div
                        className={styles.modalOverlay}
                        role="dialog"
                        aria-modal="true"
                        onMouseDown={(e) => {
                          if (e.target === e.currentTarget) closeSchema();
                        }}
                      >
                        <div className={styles.modal}>
                          <div className={styles.modalHeader}>
                            <h3 className={styles.modalTitle}>
                              Схема характеристик: {c.name}
                            </h3>
                            <button
                              type="button"
                              className={styles.closeBtn}
                              onClick={closeSchema}
                            >
                              Закрыть
                            </button>
                          </div>

                          <div className={styles.schemaGrid}>
                            <div className={styles.helpText}>
                              Ключ: латиница/цифры/_ (пример: <code>l3_cache</code>).
                              Эти ключи попадут в <code>specifications</code> и будут
                              использоваться в фильтрах каталога.
                            </div>

                            <table className={styles.schemaTable}>
                              <thead>
                                <tr>
                                  <th>Ключ</th>
                                  <th>Название</th>
                                  <th>Тип</th>
                                  <th>Обяз.</th>
                                  <th></th>
                                </tr>
                              </thead>
                              <tbody>
                                {schemaFields.map((f, idx) => (
                                  <tr key={f._id || idx}>
                                    <td>
                                      <input
                                        className={styles.cellInput}
                                        value={f.key}
                                        onChange={(e) =>
                                          updateField(idx, { key: e.target.value })
                                        }
                                        placeholder="weight_kg"
                                      />
                                    </td>
                                    <td>
                                      <input
                                        className={styles.cellInput}
                                        value={f.label}
                                        onChange={(e) =>
                                          updateField(idx, { label: e.target.value })
                                        }
                                        placeholder="Вес, кг"
                                      />
                                    </td>
                                    <td>
                                      <select
                                        className={styles.cellSelect}
                                        value={f.type}
                                        onChange={(e) =>
                                          updateField(idx, { type: e.target.value })
                                        }
                                      >
                                        <option value="number">Число (диапазон)</option>
                                        <option value="enum">Список (enum)</option>
                                      </select>
                                    </td>
                                    <td>
                                      <input
                                        className={styles.cellCheckbox}
                                        type="checkbox"
                                        checked={!!f.required}
                                        onChange={(e) =>
                                          updateField(idx, {
                                            required: e.target.checked,
                                          })
                                        }
                                      />
                                    </td>
                                    <td>
                                      <div className={styles.rowActions}>
                                        <button
                                          type="button"
                                          className={styles.dangerSmallBtn}
                                          onClick={() => removeFieldRow(idx)}
                                          disabled={schemaSaving}
                                        >
                                          Удалить
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>

                            <div className={styles.modalFooter}>
                              <div className={styles.footerLeft}>
                                <button
                                  type="button"
                                  className={styles.smallBtn}
                                  onClick={addFieldRow}
                                  disabled={schemaSaving}
                                >
                                  + Добавить поле
                                </button>
                              </div>
                              <div className={styles.footerRight}>
                                <button
                                  type="button"
                                  className={styles.primaryBtn}
                                  onClick={saveSchema}
                                  disabled={schemaSaving}
                                >
                                  {schemaSaving ? "Сохранение..." : "Сохранить"}
                                </button>
                              </div>
                            </div>

                            {schemaError && (
                              <div className={styles.schemaError}>{schemaError}</div>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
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
