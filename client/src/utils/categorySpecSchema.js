import {
  DEFAULT_FLAT_SECTION_TITLE,
  createEmptyRow,
  newSpecId,
} from "./productSpecifications";

/** Блок полей из схемы категории (для фильтров каталога). */
export const CATEGORY_SCHEMA_SECTION_TITLE = "Параметры категории";

/** Старый заголовок — распознаём при merge и при открытии товара. */
const LEGACY_CATEGORY_SCHEMA_TITLES = new Set(["Обязательные характеристики"]);

export function isCategorySchemaSectionTitle(title) {
  const t = String(title || "").trim();
  return t === CATEGORY_SCHEMA_SECTION_TITLE || LEGACY_CATEGORY_SCHEMA_TITLES.has(t);
}

function normalizeSchema(schema) {
  if (!schema || typeof schema !== "object" || Array.isArray(schema)) return null;
  const fields = Array.isArray(schema.fields) ? schema.fields : [];
  return { ...schema, fields };
}

/** Разделяет блок «Параметры категории» и остальные секции конструктора. */
export function splitSpecSections(sections) {
  const list = Array.isArray(sections) ? sections : [];
  const idx = list.findIndex((s) => isCategorySchemaSectionTitle(s?.title));
  if (idx === -1) {
    return { categorySection: null, otherSections: list };
  }
  return {
    categorySection: list[idx],
    otherSections: [...list.slice(0, idx), ...list.slice(idx + 1)],
  };
}

export function combineSpecSections(categorySection, otherSections) {
  const rest = Array.isArray(otherSections) ? otherSections : [];
  if (!categorySection) return rest;
  return [categorySection, ...rest];
}

/** Убирает все секции с заголовком блока схемы категории. */
export function stripCategorySchemaSections(sections) {
  return (Array.isArray(sections) ? sections : []).filter(
    (s) => !isCategorySchemaSectionTitle(s?.title),
  );
}

/** Подписи полей для админки: технический ключ → label из схемы. */
export function buildSpecKeyLabelMap(specSchema) {
  const schema = normalizeSchema(specSchema);
  if (!schema) return {};
  const out = {};
  for (const f of schema.fields || []) {
    const k = String(f?.key || "").trim();
    if (!k) continue;
    const label = String(f?.label || "").trim();
    out[k] = label || k;
  }
  return out;
}

/**
 * Блок «Параметры категории» только если в схеме есть обязательные поля.
 * Нет required / пустая схема — пустой массив (блок не показываем).
 */
export function buildDefaultSpecSectionsFromCategorySchema(specSchema) {
  const schema = normalizeSchema(specSchema);
  if (!schema) return [];

  const requiredFields = schema.fields.filter(
    (f) => f && f.required && String(f.key || "").trim(),
  );
  if (!requiredFields.length) return [];

  return [
    {
      id: newSpecId(),
      title: CATEGORY_SCHEMA_SECTION_TITLE,
      rows: requiredFields.map((f) => ({
        id: newSpecId(),
        name: String(f.key || "").trim(),
        value: "",
      })),
    },
  ];
}

/**
 * Гарантирует блок «Параметры категории» с рядами по required-полям схемы;
 * переносит совпадающие ключи из других блоков; порядок строк как в схеме.
 */
export function mergeRequiredSchemaIntoSections(specSchema, sections) {
  const schema = normalizeSchema(specSchema);
  if (!schema) {
    return stripCategorySchemaSections(Array.isArray(sections) ? sections : []);
  }

  const requiredKeys = schema.fields
    .filter((f) => f && f.required)
    .map((f) => String(f.key || "").trim())
    .filter(Boolean);

  if (!requiredKeys.length) {
    return stripCategorySchemaSections(Array.isArray(sections) ? sections : []);
  }

  const reqSet = new Set(requiredKeys);
  const base = Array.isArray(sections)
    ? sections.map((s) => ({
        ...s,
        rows: Array.isArray(s.rows) ? s.rows.map((r) => ({ ...r })) : [],
      }))
    : [];

  let reqIdx = base.findIndex((s) => isCategorySchemaSectionTitle(s.title));

  if (reqIdx === -1) {
    base.unshift({
      id: newSpecId(),
      title: CATEGORY_SCHEMA_SECTION_TITLE,
      rows: [],
    });
    reqIdx = 0;
  }

  const collected = new Map();

  for (let si = 0; si < base.length; si++) {
    if (si === reqIdx) continue;
    const sec = base[si];
    const nextRows = [];
    for (const row of sec.rows || []) {
      const name = String(row?.name || "").trim();
      if (reqSet.has(name)) {
        if (!collected.has(name)) {
          collected.set(name, { ...row });
        }
      } else {
        nextRows.push(row);
      }
    }
    base[si] = {
      ...sec,
      rows: nextRows.length ? nextRows : [createEmptyRow()],
    };
  }

  const spill = [];
  const reqRows = [...(base[reqIdx].rows || [])];
  for (const row of reqRows) {
    const name = String(row?.name || "").trim();
    if (name && reqSet.has(name)) {
      if (!collected.has(name)) {
        collected.set(name, { ...row });
      }
    } else {
      spill.push(row);
    }
  }

  const mergedRows = [];
  for (const k of requiredKeys) {
    const existing = collected.get(k);
    if (existing) {
      mergedRows.push({
        id: existing.id || newSpecId(),
        name: k,
        value: existing.value ?? "",
      });
    } else {
      mergedRows.push({ id: newSpecId(), name: k, value: "" });
    }
  }

  base[reqIdx] = {
    ...base[reqIdx],
    title: CATEGORY_SCHEMA_SECTION_TITLE,
    rows: mergedRows,
  };

  if (spill.length) {
    const after = reqIdx + 1;
    if (after < base.length) {
      const nextSec = base[after];
      base[after] = {
        ...nextSec,
        rows: [...spill, ...(nextSec.rows || [])],
      };
    } else {
      base.push({
        id: newSpecId(),
        title: DEFAULT_FLAT_SECTION_TITLE,
        rows: spill,
      });
    }
  }

  return base;
}

/** Для обратной совместимости: старые товары с плоским блоком «Общие характеристики». */
export function promoteLegacyRequiredSection(specSchema, sections) {
  const schema = normalizeSchema(specSchema);
  if (!schema) {
    return stripCategorySchemaSections(Array.isArray(sections) ? sections : []);
  }

  const requiredKeys = schema.fields
    .filter((f) => f && f.required)
    .map((f) => String(f.key || "").trim())
    .filter(Boolean);

  if (!requiredKeys.length) {
    return stripCategorySchemaSections(Array.isArray(sections) ? sections : []);
  }

  const reqSet = new Set(requiredKeys);
  const base = Array.isArray(sections)
    ? sections.map((s) => ({
        ...s,
        rows: Array.isArray(s.rows) ? s.rows.map((r) => ({ ...r })) : [],
      }))
    : [];

  const flatIdx = base.findIndex(
    (s) => String(s.title || "").trim() === DEFAULT_FLAT_SECTION_TITLE,
  );
  const reqIdx = base.findIndex((s) => isCategorySchemaSectionTitle(s.title));

  if (flatIdx === -1 || reqIdx !== -1) return base;

  const flatSec = base[flatIdx];
  const pulled = [];
  const kept = [];
  for (const row of flatSec.rows || []) {
    const name = String(row?.name || "").trim();
    if (reqSet.has(name)) {
      pulled.push({ ...row });
    } else {
      kept.push(row);
    }
  }

  if (!pulled.length) return base;

  base[flatIdx] = {
    ...flatSec,
    rows: kept.length ? kept : [createEmptyRow()],
  };

  base.unshift({
    id: newSpecId(),
    title: CATEGORY_SCHEMA_SECTION_TITLE,
    rows: pulled.map((r) => ({
      id: r.id || newSpecId(),
      name: String(r.name || "").trim(),
      value: r.value ?? "",
    })),
  });

  return mergeRequiredSchemaIntoSections(specSchema, base);
}
