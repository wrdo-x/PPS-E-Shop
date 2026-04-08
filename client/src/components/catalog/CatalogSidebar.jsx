import React, { useMemo } from "react";
import { Link } from "react-router-dom";
import styles from "./CatalogSidebar.module.css";

function normalizeSchema(schema) {
  if (!schema || typeof schema !== "object" || Array.isArray(schema)) return null;
  const fields = Array.isArray(schema.fields) ? schema.fields : [];
  return { ...schema, fields };
}

function isSafeKey(key) {
  return /^[a-zA-Z0-9_]{1,50}$/.test(key);
}

function parseCsv(str) {
  if (typeof str !== "string") return [];
  return str.split(",").map((s) => s.trim()).filter(Boolean);
}

const CatalogSidebar = ({
  brands = [],
  schema,
  facets,
  selectedBrand = "",
  specFilters,
  onBrandChange,
  onSpecFiltersChange,
  onReset,
}) => {
  const s = normalizeSchema(schema);
  const sortedSchemaFields = useMemo(() => {
    const flds = s?.fields || [];
    return flds
      .filter((f) => f && isSafeKey(String(f.key || "")))
      .sort((a, b) => {
        const ra = a.required ? 0 : 1;
        const rb = b.required ? 0 : 1;
        if (ra !== rb) return ra - rb;
        return String(a.label || a.key || "").localeCompare(
          String(b.label || b.key || ""),
          "ru",
        );
      });
  }, [schema]);
  const ranges = facets?.ranges || {};
  const enums = facets?.enums || {};

  const setRange = (key, patch) => {
    onSpecFiltersChange?.((prev) => {
      const base = { ...(prev && typeof prev === "object" ? prev : {}) };
      if (typeof base[key] === "string") delete base[key];
      const current =
        base[key] && typeof base[key] === "object" && !Array.isArray(base[key])
          ? base[key]
          : { min: "", max: "" };
      return { ...base, [key]: { ...current, ...patch } };
    });
  };

  const toggleMultiValue = (key, rawValue, checked) => {
    const enc = String(rawValue);
    onSpecFiltersChange?.((prev) => {
      const base = { ...(prev && typeof prev === "object" ? prev : {}) };
      if (base[key] && typeof base[key] === "object" && !Array.isArray(base[key])) {
        delete base[key];
      }
      const cur = parseCsv(typeof base[key] === "string" ? base[key] : "");
      const set = new Set(cur);
      if (checked) set.add(enc);
      else set.delete(enc);
      const arr = [...set].sort((a, b) =>
        Number.isFinite(Number(a)) && Number.isFinite(Number(b))
          ? Number(a) - Number(b)
          : a.localeCompare(b, "ru"),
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

  return (
    <aside className={styles.sidebar}>
      <div className={styles.header}>
        <Link to="/catalog" className={styles.backLink}>
          ← Все категории
        </Link>
        <div className={styles.headerRow}>
          <h3 className={styles.title}>Фильтры</h3>
          <button type="button" className={styles.resetBtn} onClick={onReset}>
            Сбросить
          </button>
        </div>
      </div>

      <section className={styles.section}>
        <h4 className={styles.sectionTitle}>Бренд</h4>
        <div className={styles.list}>
          <label className={styles.item}>
            <input
              type="radio"
              name="catalog-brand"
              checked={!selectedBrand}
              onChange={() => onBrandChange("")}
            />
            <span>Любой</span>
          </label>
          {brands.map((b) => (
            <label key={b.id} className={styles.item}>
              <input
                type="radio"
                name="catalog-brand"
                checked={String(selectedBrand) === String(b.id)}
                onChange={() => onBrandChange(String(b.id))}
              />
              <span>{b.name}</span>
            </label>
          ))}
        </div>
      </section>

      {sortedSchemaFields.map((f) => {
        const key = String(f.key || "").trim();
        const label = String(f.label || key);
        const type = String(f.type || "");

        if (type === "number") {
          const band = ranges?.[key];
          const lo =
            band &&
            Number.isFinite(band.min) &&
            Number.isFinite(band.max) &&
            band.max >= band.min
              ? band.min
              : null;
          const hi =
            lo != null && band
              ? band.max
              : null;
          const rv = getRangeValue(key);

          if (lo != null && hi != null) {
            const minNum =
              rv.min !== "" && rv.min != null ? Number(rv.min) : lo;
            const maxNum =
              rv.max !== "" && rv.max != null ? Number(rv.max) : hi;
            const safeMin = Math.min(Math.max(minNum, lo), hi);
            const safeMax = Math.max(Math.min(maxNum, hi), lo);
            const pairMin = Math.min(safeMin, safeMax);
            const pairMax = Math.max(safeMin, safeMax);
            const step =
              hi > lo
                ? Math.max(
                    0.0001,
                    Math.round(((hi - lo) / 150) * 10000) / 10000,
                  )
                : 0.01;

            return (
              <details key={key} className={styles.accordion} defaultOpen>
                <summary className={styles.accordionSummary}>{label}</summary>
                <div className={styles.rangePanel}>
                  <div className={styles.rangeSliders}>
                    <label className={styles.sliderLabel}>
                      От: {pairMin}
                      <input
                        type="range"
                        min={lo}
                        max={hi}
                        step={step}
                        value={pairMin}
                        onChange={(e) => {
                          const n = Number(e.target.value);
                          const nextMax = Math.max(n, pairMax);
                          setRange(key, {
                            min: String(n),
                            max: String(nextMax),
                          });
                        }}
                      />
                    </label>
                    <label className={styles.sliderLabel}>
                      До: {pairMax}
                      <input
                        type="range"
                        min={lo}
                        max={hi}
                        step={step}
                        value={pairMax}
                        onChange={(e) => {
                          const n = Number(e.target.value);
                          const nextMin = Math.min(n, pairMin);
                          setRange(key, {
                            min: String(nextMin),
                            max: String(n),
                          });
                        }}
                      />
                    </label>
                  </div>
                  <div className={styles.rangeGrid}>
                    <label className={styles.rangeField}>
                      <span className={styles.rangeLabel}>От</span>
                      <input
                        type="number"
                        inputMode="decimal"
                        value={rv.min ?? ""}
                        min={lo}
                        max={hi}
                        step={step}
                        onChange={(e) =>
                          setRange(key, { min: e.target.value })
                        }
                        placeholder={String(lo)}
                      />
                    </label>
                    <label className={styles.rangeField}>
                      <span className={styles.rangeLabel}>До</span>
                      <input
                        type="number"
                        inputMode="decimal"
                        value={rv.max ?? ""}
                        min={lo}
                        max={hi}
                        step={step}
                        onChange={(e) =>
                          setRange(key, { max: e.target.value })
                        }
                        placeholder={String(hi)}
                      />
                    </label>
                  </div>
                  <div className={styles.rangeHint}>
                    Диапазон в каталоге: {lo}–{hi}
                  </div>
                </div>
              </details>
            );
          }

          return (
            <details key={key} className={styles.accordion} defaultOpen>
              <summary className={styles.accordionSummary}>{label}</summary>
              <div className={styles.rangePanel}>
                <div className={styles.rangeGrid}>
                  <label className={styles.rangeField}>
                    <span className={styles.rangeLabel}>От</span>
                    <input
                      type="number"
                      inputMode="decimal"
                      value={rv.min ?? ""}
                      onChange={(e) =>
                        setRange(key, { min: e.target.value })
                      }
                      placeholder="Мин."
                    />
                  </label>
                  <label className={styles.rangeField}>
                    <span className={styles.rangeLabel}>До</span>
                    <input
                      type="number"
                      inputMode="decimal"
                      value={rv.max ?? ""}
                      onChange={(e) =>
                        setRange(key, { max: e.target.value })
                      }
                      placeholder="Макс."
                    />
                  </label>
                </div>
                <div className={styles.rangeHint}>
                  Нет выборки для слайдера — задайте границы вручную.
                </div>
              </div>
            </details>
          );
        }

        if (type === "enum" && Array.isArray(enums?.[key]) && enums[key].length) {
          return (
            <details key={key} className={styles.accordion} defaultOpen>
              <summary className={styles.accordionSummary}>{label}</summary>
              <div className={styles.checkboxList}>
                {enums[key].map((v) => (
                  <label key={v} className={styles.checkItem}>
                    <input
                      type="checkbox"
                      checked={isMultiSelected(key, v)}
                      onChange={(e) =>
                        toggleMultiValue(key, v, e.target.checked)
                      }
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
  );
};

export default CatalogSidebar;
