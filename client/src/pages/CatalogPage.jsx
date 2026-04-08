import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import Layout from "../components/layout/Layout";
import ProductGrid from "../components/products/ProductGrid";
import CatalogSidebar from "../components/catalog/CatalogSidebar";
import ProductCartActions from "../features/cart/ProductCartActions";
import api from "../services/api";
import styles from "./CatalogPage.module.css";

const CatalogPage = () => {
  const { categorySlug } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [category, setCategory] = useState("");
  const [brand, setBrand] = useState("");
  const [filtersData, setFiltersData] = useState(null);
  const [specFilters, setSpecFilters] = useState({});
  const [sort, setSort] = useState("popular");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const prevCategoryRef = useRef(null);

  useEffect(() => {
    const loadRefs = async () => {
      try {
        const [cats, brs] = await Promise.all([
          api.get("/categories"),
          api.get("/brands"),
        ]);
        setCategories(Array.isArray(cats) ? cats : []);
        setBrands(Array.isArray(brs) ? brs : []);
      } catch {
        setCategories([]);
        setBrands([]);
      }
    };
    loadRefs();
  }, []);

  useEffect(() => {
    const b = searchParams.get("brand");
    setBrand(b ? String(b) : "");
  }, [searchParams]);

  useEffect(() => {
    if (!categorySlug) {
      setCategory("");
      return;
    }
    if (!categories.length) return;
    const resolved = categories.find(
      (c) => c.slug === categorySlug || String(c.id) === categorySlug,
    );
    if (resolved) {
      setCategory(String(resolved.id));
    } else {
      navigate("/catalog", { replace: true });
    }
  }, [categorySlug, categories, navigate]);

  useEffect(() => {
    const prev = prevCategoryRef.current;
    if (prev !== null && prev !== category) {
      setSpecFilters({});
      setSort("popular");
    }
    prevCategoryRef.current = category;
  }, [category]);

  useEffect(() => {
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
  }, [category]);

  useEffect(() => {
    const loadProducts = async () => {
      setLoading(true);
      setError("");
      try {
        const specParams = {};
        for (const [k, v] of Object.entries(specFilters || {})) {
          if (v && typeof v === "object" && !Array.isArray(v)) {
            if (v.min !== undefined && String(v.min).trim() !== "") {
              specParams[`spec_${k}_min`] = v.min;
            }
            if (v.max !== undefined && String(v.max).trim() !== "") {
              specParams[`spec_${k}_max`] = v.max;
            }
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
        setError(e.message || "Не удалось загрузить каталог");
      } finally {
        setLoading(false);
      }
    };
    loadProducts();
  }, [category, brand, specFilters, sort]);

  const selectedCategoryName = useMemo(() => {
    if (!category) return null;
    return categories.find((c) => String(c.id) === String(category))?.name || "—";
  }, [category, categories]);

  const selectedBrandName = useMemo(() => {
    if (!brand) return "Все бренды";
    return brands.find((b) => String(b.id) === String(brand))?.name || "—";
  }, [brand, brands]);

  const sortOptions = useMemo(() => {
    const base = [
      { value: "popular", label: "По популярности" },
      { value: "newest", label: "Сначала новые" },
      { value: "price_asc", label: "Цена: по возрастанию" },
      { value: "price_desc", label: "Цена: по убыванию" },
      { value: "rating", label: "По рейтингу" },
    ];
    if (!category || !filtersData?.schema?.fields?.length) return base;
    const extra = [];
    for (const f of filtersData.schema.fields) {
      const key = String(f.key || "").trim();
      if (!/^[a-zA-Z0-9_]{1,50}$/.test(key)) continue;
      const label = String(f.label || key).trim();
      extra.push({
        value: `spec_${key}_asc`,
        label: `${label}: по возрастанию`,
      });
      extra.push({
        value: `spec_${key}_desc`,
        label: `${label}: по убыванию`,
      });
    }
    return [...base, ...extra];
  }, [category, filtersData?.schema]);

  useEffect(() => {
    if (!sortOptions.some((o) => o.value === sort)) {
      setSort("popular");
    }
  }, [sortOptions, sort]);

  const hubMode = !category;

  return (
    <Layout>
      <div className="container">
        <div className={styles.page}>
          <div className={styles.header}>
            <h1 className={styles.title}>Каталог</h1>
            {!hubMode && (
              <p className={styles.subtitle}>
                {selectedCategoryName} · {selectedBrandName}
              </p>
            )}
            {hubMode && (
              <p className={styles.subtitle}>
                Выберите категорию или бренд — откроется подборка товаров
              </p>
            )}
          </div>

          {hubMode ? (
            <>
              <section className={styles.hubSection}>
                <h2 className={styles.hubHeading}>Категории</h2>
                <div className={styles.categoryGrid}>
                  {categories.map((c) => {
                    const slug = c.slug || String(c.id);
                    return (
                      <Link
                        key={c.id}
                        to={`/catalog/${encodeURIComponent(slug)}`}
                        className={styles.categoryCard}
                      >
                        <span className={styles.categoryCardName}>{c.name}</span>
                      </Link>
                    );
                  })}
                </div>
              </section>

              <section className={styles.hubSection}>
                <h2 className={styles.hubHeading}>Бренды</h2>
                <div className={styles.brandChips}>
                  {brands.map((b) => (
                    <Link
                      key={b.id}
                      to={`/catalog?brand=${b.id}`}
                      className={styles.brandChip}
                    >
                      {b.name}
                    </Link>
                  ))}
                </div>
              </section>

              <section className={styles.hubSection}>
                <h2 className={styles.hubHeading}>Товары</h2>
                <ProductGrid
                  products={products}
                  loading={loading}
                  error={error}
                  renderActions={(p) => <ProductCartActions product={p} />}
                />
              </section>
            </>
          ) : (
            <div className={styles.layout}>
              <CatalogSidebar
                brands={filtersData?.brands || []}
                schema={filtersData?.schema}
                facets={filtersData?.facets}
                selectedBrand={brand}
                specFilters={specFilters}
                onBrandChange={setBrand}
                onSpecFiltersChange={setSpecFilters}
                onReset={() => {
                  setBrand("");
                  setSpecFilters({});
                }}
              />

              <div className={styles.gridArea}>
                <div className={styles.toolbar}>
                  <label className={styles.sortLabel} htmlFor="catalog-sort">
                    Сортировка
                  </label>
                  <select
                    id="catalog-sort"
                    className={styles.sortSelect}
                    value={sort}
                    onChange={(e) => setSort(e.target.value)}
                  >
                    {sortOptions.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
                <ProductGrid
                  products={products}
                  loading={loading}
                  error={error}
                  renderActions={(p) => <ProductCartActions product={p} />}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
};

export default CatalogPage;
