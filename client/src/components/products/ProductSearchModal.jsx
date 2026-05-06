import React, { useEffect, useMemo, useRef, useState } from "react";
import ProductGrid from "../products/ProductGrid";
import api from "../../services/api";
import ProductCartActions from "../../features/cart/ProductCartActions";
import styles from "./ProductSearchModal.module.css";

function isSafeKey(key) {
  return /^[a-zA-Z0-9_]{1,50}$/.test(key);
}

function parseCsv(str) {
  if (typeof str !== "string") return [];
  return str
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function normalizeSchema(schema) {
  if (!schema || typeof schema !== "object" || Array.isArray(schema)) return null;
  const fields = Array.isArray(schema.fields) ? schema.fields : [];
  return { ...schema, fields };
}

const ProductSearchModal = ({
  isOpen,
  onClose,
  onSelect,
  initialCategoryId = "",
  initialBrandId = "",
  initialSearchQuery = "",
  title = "Подбор товаров",
  getSelectedQuantity,
  onSetQuantity,
}) => {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [, setBrands] = useState([]);
  const [category, setCategory] = useState(initialCategoryId ? String(initialCategoryId) : "");
  const [brand, setBrand] = useState(initialBrandId ? String(initialBrandId) : "");
  const [filtersData, setFiltersData] = useState(null);
  const [specFilters, setSpecFilters] = useState({});
  const [sort, setSort] = useState("popular");
  const [searchQuery, setSearchQuery] = useState(initialSearchQuery || "");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const prevCategoryRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const loadRefs = async () => {
      try {
        const [cats, brs] = await Promise.all([api.get("/categories"), api.get("/brands")]);
        setCategories(Array.isArray(cats) ? cats : []);
        setBrands(Array.isArray(brs) ? brs : []);
      } catch {
        setCategories([]);
        setBrands([]);
      }
    };
    loadRefs();
  }, [isOpen]);

  useEffect(() => {
    const prev = prevCategoryRef.current;
    if (prev !== null && prev !== category) {
      setSpecFilters({});
      setSort("popular");
    }
    prevCategoryRef.current = category;
  }, [category]);

  useEffect(() => {
    if (!isOpen) return;
    const loadFacets = async () => {
      if (!category) {
        setFiltersData(null);
        return;
      }
      try {
        const data = await api.get("/catalog/filters", { params: { category } });
        setFiltersData(data || null);
      } catch {
        setFiltersData(null);
      }
    };
    loadFacets();
  }, [isOpen, category]);

  useEffect(() => {
    if (!isOpen) return;
    setSearchQuery(initialSearchQuery || "");
  }, [isOpen, initialSearchQuery]);

  useEffect(() => {
    if (!isOpen) return;
    const loadProducts = async () => {
      setLoading(true);
      setError("");
      try {
        const specParams = {};
        for (const [k, v] of Object.entries(specFilters || {})) {
          if (v && typeof v === "object" && !Array.isArray(v)) {
            if (v.min !== undefined && String(v.min).trim() !== "") specParams[`spec_${k}_min`] = v.min;
            if (v.max !== undefined && String(v.max).trim() !== "") specParams[`spec_${k}_max`] = v.max;
          } else if (typeof v === "string" && v.trim()) {
            specParams[`spec_${k}`] = v.trim();
          }
        }

        const data = await api.getProducts({
          page: 1,
          limit: 48,
          sort,
          category: category || undefined,
          brand: brand || undefined,
          ...specParams,
        });
        setProducts(data.products || []);
      } catch (e) {
        setError(e.message || "Не удалось загрузить товары");
      } finally {
        setLoading(false);
      }
    };
    loadProducts();
  }, [isOpen, category, brand, specFilters, sort]);

  const visibleProducts = useMemo(() => {
    const q = String(searchQuery || "").trim().toLowerCase();
    if (!q) return products;
    return (products || []).filter((p) =>
      String(p?.name || "").toLowerCase().includes(q),
    );
  }, [products, searchQuery]);

  const schema = useMemo(() => normalizeSchema(filtersData?.schema), [filtersData?.schema]);
  const facets = filtersData?.facets || {};
  const ranges = facets?.ranges || {};
  const enums = facets?.enums || {};

  const schemaFields = useMemo(() => {
    const flds = schema?.fields || [];
    return flds
      .filter((f) => f && isSafeKey(String(f.key || "")))
      .sort((a, b) => {
        const ra = a.required ? 0 : 1;
        const rb = b.required ? 0 : 1;
        if (ra !== rb) return ra - rb;
        return String(a.label || a.key || "").localeCompare(String(b.label || b.key || ""), "ru");
      });
  }, [schema]);

  const sortOptions = useMemo(() => {
    const base = [
      { value: "popular", label: "По популярности" },
      { value: "newest", label: "Сначала новые" },
      { value: "price_asc", label: "Цена: по возрастанию" },
      { value: "price_desc", label: "Цена: по убыванию" },
      { value: "rating", label: "По рейтингу" },
    ];
    if (!category || !schemaFields.length) return base;
    const extra = [];
    for (const f of schemaFields) {
      const key = String(f.key || "").trim();
      const label = String(f.label || key).trim();
      extra.push({ value: `spec_${key}_asc`, label: `${label}: по возрастанию` });
      extra.push({ value: `spec_${key}_desc`, label: `${label}: по убыванию` });
    }
    return [...base, ...extra];
  }, [category, schemaFields]);

  useEffect(() => {
    if (!sortOptions.some((o) => o.value === sort)) setSort("popular");
  }, [sortOptions, sort]);

  const setRange = (key, patch) => {
    setSpecFilters((prev) => {
      const base = { ...(prev && typeof prev === "object" ? prev : {}) };
      if (typeof base[key] === "string") delete base[key];
      const current =
        base[key] && typeof base[key] === "object" && !Array.isArray(base[key]) ? base[key] : { min: "", max: "" };
      return { ...base, [key]: { ...current, ...patch } };
    });
  };

  const toggleMultiValue = (key, rawValue, checked) => {
    const enc = String(rawValue);
    setSpecFilters((prev) => {
      const base = { ...(prev && typeof prev === "object" ? prev : {}) };
      if (base[key] && typeof base[key] === "object" && !Array.isArray(base[key])) delete base[key];
      const cur = parseCsv(typeof base[key] === "string" ? base[key] : "");
      const set = new Set(cur);
      if (checked) set.add(enc);
      else set.delete(enc);
      const arr = [...set].sort((a, b) =>
        Number.isFinite(Number(a)) && Number.isFinite(Number(b)) ? Number(a) - Number(b) : a.localeCompare(b, "ru"),
      );
      if (arr.length) base[key] = arr.join(",");
      else delete base[key];
      return base;
    });
  };

  const isMultiSelected = (key, rawValue) => {
    const v = specFilters?.[key];
    if (typeof v !== "string") return false;
    const enc = String(rawValue);
    return parseCsv(v).some((x) => x === enc);
  };

  const getRangeValue = (key) => {
    const v = specFilters?.[key];
    if (v && typeof v === "object" && !Array.isArray(v)) return v;
    return { min: "", max: "" };
  };

  if (!isOpen) return null;

  return (
    <div className={styles.overlay} onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={styles.modal} role="dialog" aria-modal="true">
        <div className={styles.header}>
          <h2 className={styles.title}>{title}</h2>
          <button type="button" className={styles.closeBtn} onClick={onClose}>
            Закрыть
          </button>
        </div>

        <div className={styles.layout}>
          <aside className={styles.sidebar}>
            <div className={styles.block}>
              <label className={styles.label}>
                Категория
                <select value={category} onChange={(e) => setCategory(e.target.value)} className={styles.select}>
                  <option value="">Все категории</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className={styles.label}>
                Бренд
                <select value={brand} onChange={(e) => setBrand(e.target.value)} className={styles.select} disabled={!category}>
                  <option value="">Все бренды</option>
                  {(filtersData?.brands || []).map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className={styles.resetBtn}
                onClick={() => {
                  setBrand("");
                  setSpecFilters({});
                }}
              >
                Сбросить фильтры
              </button>
            </div>

            {schemaFields.map((f) => {
              const key = String(f.key || "").trim();
              const label = String(f.label || key);
              const type = String(f.type || "");

              if (type === "number") {
                const band = ranges?.[key];
                const lo =
                  band && Number.isFinite(band.min) && Number.isFinite(band.max) && band.max >= band.min ? band.min : null;
                const hi = lo != null && band ? band.max : null;
                const rv = getRangeValue(key);
                return (
                  <details key={key} className={styles.accordion} open>
                    <summary className={styles.summary}>{label}</summary>
                    <div className={styles.rangeGrid}>
                      <label className={styles.rangeField}>
                        <span>От</span>
                        <input
                          type="number"
                          inputMode="decimal"
                          value={rv.min ?? ""}
                          min={lo ?? undefined}
                          max={hi ?? undefined}
                          onChange={(e) => setRange(key, { min: e.target.value })}
                          placeholder={lo != null ? String(lo) : "Мин."}
                        />
                      </label>
                      <label className={styles.rangeField}>
                        <span>До</span>
                        <input
                          type="number"
                          inputMode="decimal"
                          value={rv.max ?? ""}
                          min={lo ?? undefined}
                          max={hi ?? undefined}
                          onChange={(e) => setRange(key, { max: e.target.value })}
                          placeholder={hi != null ? String(hi) : "Макс."}
                        />
                      </label>
                    </div>
                  </details>
                );
              }

              if (type === "enum" && Array.isArray(enums?.[key]) && enums[key].length) {
                return (
                  <details key={key} className={styles.accordion} open>
                    <summary className={styles.summary}>{label}</summary>
                    <div className={styles.checkboxList}>
                      {enums[key].map((v) => (
                        <label key={v} className={styles.checkItem}>
                          <input
                            type="checkbox"
                            checked={isMultiSelected(key, v)}
                            onChange={(e) => toggleMultiValue(key, v, e.target.checked)}
                          />
                          <span>{v}</span>
                        </label>
                      ))}
                    </div>
                  </details>
                );
              }
              return null;
            })}
          </aside>

          <div className={styles.content}>
            <div className={styles.toolbar}>
              <input
                type="text"
                className={styles.searchInput}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Поиск по названию товара"
              />
              <label className={styles.sortLabel} htmlFor="modal-sort">
                Сортировка
              </label>
              <select id="modal-sort" className={styles.sortSelect} value={sort} onChange={(e) => setSort(e.target.value)}>
                {sortOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <ProductGrid
              products={visibleProducts}
              loading={loading}
              error={error}
              renderActions={(p) => {
                if (typeof onSetQuantity === "function") {
                  const qty = Math.max(0, Number(getSelectedQuantity?.(p) || 0));
                  return (
                    <div className={styles.pickerRow}>
                      {qty > 0 ? (
                        <>
                          <button
                            type="button"
                            className={styles.stepBtn}
                            onClick={() => onSetQuantity(p, Math.max(0, qty - 1))}
                          >
                            −
                          </button>
                          <span className={styles.stepQty}>{qty}</span>
                          <button
                            type="button"
                            className={styles.stepBtn}
                            onClick={() => onSetQuantity(p, qty + 1)}
                          >
                            +
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className={styles.pickBtn}
                          onClick={() => onSetQuantity(p, 1)}
                        >
                          В заказ
                        </button>
                      )}
                    </div>
                  );
                }
                if (typeof onSelect === "function") {
                  return (
                    <button
                      type="button"
                      className={styles.pickBtn}
                      onClick={() => onSelect?.(p)}
                    >
                      Выбрать
                    </button>
                  );
                }
                return <ProductCartActions product={p} addToCartLabel="В корзину" />;
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProductSearchModal;

