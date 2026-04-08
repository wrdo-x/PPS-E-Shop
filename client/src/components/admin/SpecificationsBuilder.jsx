import React, { useState } from "react";
import {
  buildNestedSpecificationsFromSections,
  createEmptyRow,
  createEmptySection,
  parseSpecificationsToSections,
} from "../../utils/productSpecifications";
import styles from "./SpecificationsBuilder.module.css";

const SpecificationsBuilder = ({ sections, onChange }) => {
  const list = Array.isArray(sections) ? sections : [];
  const [jsonOpen, setJsonOpen] = useState(false);
  const [jsonText, setJsonText] = useState("");
  const [jsonError, setJsonError] = useState("");

  const updateSection = (sectionId, patch) => {
    onChange(list.map((s) => (s.id === sectionId ? { ...s, ...patch } : s)));
  };

  const updateRow = (sectionId, rowId, patch) => {
    onChange(
      list.map((s) => {
        if (s.id !== sectionId) return s;
        return {
          ...s,
          rows: s.rows.map((r) => (r.id === rowId ? { ...r, ...patch } : r)),
        };
      }),
    );
  };

  const addSection = () => {
    onChange([...list, createEmptySection()]);
  };

  const removeSection = (sectionId) => {
    onChange(list.filter((s) => s.id !== sectionId));
  };

  const addRow = (sectionId) => {
    onChange(
      list.map((s) =>
        s.id === sectionId ? { ...s, rows: [...s.rows, createEmptyRow()] } : s,
      ),
    );
  };

  const removeRow = (sectionId, rowId) => {
    onChange(
      list.map((s) => {
        if (s.id !== sectionId) return s;
        const nextRows = s.rows.filter((r) => r.id !== rowId);
        return {
          ...s,
          rows: nextRows.length > 0 ? nextRows : [createEmptyRow()],
        };
      }),
    );
  };

  const openJsonPanel = () => {
    setJsonError("");
    const raw = buildNestedSpecificationsFromSections(list);
    const text =
      Object.keys(raw).length > 0 ? JSON.stringify(raw, null, 2) : "{\n  \n}";
    setJsonText(text);
    setJsonOpen(true);
  };

  const closeJsonPanel = () => {
    setJsonOpen(false);
    setJsonError("");
  };

  const applyJson = () => {
    setJsonError("");
    try {
      const parsed = JSON.parse(jsonText);
      if (
        typeof parsed !== "object" ||
        parsed === null ||
        Array.isArray(parsed)
      ) {
        setJsonError(
          'Нужен JSON-объект. Пример: { "Заголовок": { "параметр": "значение" } }',
        );
        return;
      }
      const next = parseSpecificationsToSections(parsed);
      onChange(next);
      setJsonOpen(false);
    } catch (e) {
      setJsonError(e.message || "Невалидный JSON");
    }
  };

  return (
    <div className={styles.builder}>
      <p className={styles.hint}>
        Добавляйте блоки с заголовком (например, «Комплектация», «Экран»). В
        каждом блоке укажите параметр и значение. При сохранении товара ключи
        автоматически получают заглавную первую букву (ax → Ax), кроме
        латинских технических ключей. Можно вставить готовый JSON кнопкой
        «Передать как JSON».
      </p>

      {jsonOpen && (
        <div className={styles.jsonPanel}>
          <label className={styles.hint} htmlFor="spec-json-textarea">
            JSON-объект характеристик (вложенность поддерживается)
          </label>
          <textarea
            id="spec-json-textarea"
            className={styles.jsonTextarea}
            value={jsonText}
            onChange={(e) => setJsonText(e.target.value)}
            spellCheck={false}
            placeholder='{
                          "Заголовок блока": {
                            "Характеристика": "Описание / значение",
                            "Характеристика 2": "Описание / значение",
                            },
                          "Заголовок блока 2": {
                             Характеристика: "Описание / значение", 
                             Характеристика 2: "Описание / значение"},
                          }'
          />
          {jsonError && <p className={styles.jsonError}>{jsonError}</p>}
          <div className={styles.jsonActions}>
            <button
              type="button"
              className={styles.applyJsonBtn}
              onClick={applyJson}
            >
              Применить JSON
            </button>
            <button
              type="button"
              className={styles.cancelJsonBtn}
              onClick={closeJsonPanel}
            >
              Отмена
            </button>
          </div>
        </div>
      )}

      <div className={styles.toolbar}>
        <button
          type="button"
          className={styles.addSectionBtn}
          onClick={addSection}
        >
          + Добавить блок характеристик
        </button>
        <button
          type="button"
          className={`${styles.jsonBtn} ${jsonOpen ? styles.jsonBtnActive : ""}`}
          onClick={jsonOpen ? closeJsonPanel : openJsonPanel}
        >
          {jsonOpen ? "Закрыть JSON" : "+ Передать как JSON"}
        </button>
      </div>

      {list.length === 0 && !jsonOpen && (
        <div className={styles.emptyPlaceholder}>
          Блоков пока нет — нажмите «Добавить блок характеристик» или вставьте
          JSON.
        </div>
      )}

      {list.map((section) => (
        <div key={section.id} className={styles.section}>
          <div className={styles.sectionHeader}>
            <label className={styles.sectionTitleLabel}>
              <span>Заголовок блока</span>
              <input
                type="text"
                className={styles.sectionTitleInput}
                value={section.title}
                onChange={(e) =>
                  updateSection(section.id, { title: e.target.value })
                }
                placeholder="Общие характеристики, внешний вид и т.п."
                maxLength={120}
              />
            </label>
            <button
              type="button"
              className={styles.removeSectionBtn}
              onClick={() => removeSection(section.id)}
              title="Удалить блок"
            >
              Удалить блок
            </button>
          </div>

          <div className={styles.rowsHeader} aria-hidden>
            <span>Параметр</span>
            <span>Значение</span>
            <span />
          </div>

          {section.rows.map((row) => (
            <div key={row.id} className={styles.row}>
              <input
                type="text"
                value={row.name}
                onChange={(e) =>
                  updateRow(section.id, row.id, { name: e.target.value })
                }
                placeholder="Название параметра"
                maxLength={200}
                aria-label="Параметр"
              />
              <input
                type="text"
                value={row.value}
                onChange={(e) =>
                  updateRow(section.id, row.id, { value: e.target.value })
                }
                placeholder="Описание / значение"
                maxLength={500}
                aria-label="Значение"
              />
              <button
                type="button"
                className={styles.removeRowBtn}
                onClick={() => removeRow(section.id, row.id)}
                title="Удалить строку"
                aria-label="Удалить строку"
              >
                ×
              </button>
            </div>
          ))}

          <button
            type="button"
            className={styles.addRowBtn}
            onClick={() => addRow(section.id)}
          >
            + Добавить параметр
          </button>
        </div>
      ))}
    </div>
  );
};

export default SpecificationsBuilder;
