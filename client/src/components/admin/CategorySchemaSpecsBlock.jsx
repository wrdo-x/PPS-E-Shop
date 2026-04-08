import React from "react";
import { CATEGORY_SCHEMA_SECTION_TITLE } from "../../utils/categorySpecSchema";
import styles from "./CategorySchemaSpecsBlock.module.css";

/**
 * Статичный блок полей из схемы категории (только значения редактируются).
 * Не рендерится, если нет строк с непустым ключом.
 */
const CategorySchemaSpecsBlock = ({
  section,
  specKeyLabels = {},
  onRowValueChange,
}) => {
  const rows = (section?.rows || []).filter((r) =>
    String(r?.name || "").trim(),
  );
  if (!section || rows.length === 0) return null;

  return (
    <div className={styles.wrap}>
      <h4 className={styles.heading}>{CATEGORY_SCHEMA_SECTION_TITLE}</h4>
      <p className={styles.hint}>
        Поля заданы схемой категории. В JSON и каталоге используются технические
        ключи под подписью.
      </p>
      <div className={styles.rowsHeader} aria-hidden>
        <span>Поле</span>
        <span>Значение</span>
      </div>
      {rows.map((row) => {
        const key = String(row.name || "").trim();
        const label = specKeyLabels[key] || key;
        return (
          <div key={row.id} className={styles.row}>
            <div className={styles.paramCell}>
              <span className={styles.paramLabel}>{label}</span>
              <code className={styles.paramKey} title="Ключ в JSON">
                {key}
              </code>
            </div>
            <input
              type="text"
              className={styles.valueInput}
              value={row.value ?? ""}
              onChange={(e) => onRowValueChange(row.id, e.target.value)}
              placeholder="Укажите значение"
              maxLength={500}
              aria-label={`Значение: ${label}`}
            />
          </div>
        );
      })}
    </div>
  );
};

export default CategorySchemaSpecsBlock;
