/**
 * Работа с полем specifications товара:
 * вложенный формат { "Заголовок блока": { "Параметр": "Значение" } }
 * и обратная совместимость с плоским { "ключ": "значение" }.
 */

/** Заголовок для старых товаров с плоским JSON */
export const DEFAULT_FLAT_SECTION_TITLE = "Общие характеристики";

let idCounter = 0;
export function newSpecId() {
  idCounter += 1;
  return `spec_${Date.now()}_${idCounter}`;
}

function formatValueForRow(value) {
  if (value === null || value === undefined) return "";
  if (typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
}

function innerObjectToRows(inner) {
  if (!inner || typeof inner !== "object" || Array.isArray(inner)) return [];
  return Object.entries(inner).map(([name, value]) => ({
    id: newSpecId(),
    name: String(name),
    value: formatValueForRow(value),
  }));
}

function flatObjectToRows(obj) {
  return Object.entries(obj).map(([name, value]) => ({
    id: newSpecId(),
    name: String(name),
    value: formatValueForRow(value),
  }));
}

/**
 * Все значения верхнего уровня — объекты (не массивы) → считаем это блоками с вложенностью.
 */
function isNestedSectionsShape(obj) {
  const entries = Object.entries(obj);
  if (entries.length === 0) return false;
  return entries.every(
    ([, v]) =>
      v !== null &&
      typeof v === "object" &&
      !Array.isArray(v) &&
      !(v instanceof Date),
  );
}

/**
 * Преобразует JSON из БД в массив блоков для UI (админка / витрина).
 * @returns {{ id: string, title: string, rows: { id: string, name: string, value: string }[] }[]}
 */
export function parseSpecificationsToSections(raw) {
  let obj = raw;
  if (raw == null) return [];
  if (typeof raw === "string") {
    try {
      obj = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (typeof obj !== "object" || obj === null || Array.isArray(obj)) {
    return [];
  }
  const entries = Object.entries(obj);
  if (entries.length === 0) return [];

  if (isNestedSectionsShape(obj)) {
    return entries.map(([sectionTitle, inner]) => ({
      id: newSpecId(),
      title: String(sectionTitle),
      rows: innerObjectToRows(inner),
    }));
  }

  return [
    {
      id: newSpecId(),
      title: DEFAULT_FLAT_SECTION_TITLE,
      rows: flatObjectToRows(obj),
    },
  ];
}

/** Первая буква ключа в верхний регистр (ax → Ax), остальное без изменений */
export function capitalizeSpecKey(key) {
  const s = String(key);
  if (!s) return s;
  // Важно: технические ключи для фильтрации (frequency, l3_cache, socket, ram, ssd и т.п.)
  // должны сохраняться без изменений. Капитализируем только ключи,
  // которые начинаются с кириллицы (обычно это "человеческие" названия).
  if (/^[A-Za-z0-9_]/.test(s)) return s;
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Рекурсивно применяет capitalize к ключам объекта (вложенные объекты — только ключи) */
export function capitalizeSpecKeysRecursive(obj) {
  if (obj === null || typeof obj !== "object" || Array.isArray(obj)) {
    return obj;
  }
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    const nk = capitalizeSpecKey(k);
    if (
      v !== null &&
      typeof v === "object" &&
      !Array.isArray(v) &&
      !(v instanceof Date)
    ) {
      out[nk] = capitalizeSpecKeysRecursive(v);
    } else {
      out[nk] = v;
    }
  }
  return out;
}

/** Вложенный объект из блоков UI (без изменения регистра ключей) */
export function buildNestedSpecificationsFromSections(sections) {
  if (!Array.isArray(sections)) return {};
  const out = {};
  let autoIdx = 0;

  for (const section of sections) {
    const rawTitle = (section.title || "").trim();
    const title = rawTitle || `Раздел ${++autoIdx}`;
    const inner = {};
    for (const row of section.rows || []) {
      const name = (row.name || "").trim();
      if (!name) continue;
      inner[name] = row.value ?? "";
    }
    if (Object.keys(inner).length === 0) continue;

    if (out[title] && typeof out[title] === "object" && !Array.isArray(out[title])) {
      out[title] = { ...out[title], ...inner };
    } else {
      out[title] = inner;
    }
  }

  return out;
}

/**
 * Собирает объект для API / БД из состояния конструктора.
 * Ключи приводятся к виду с заглавной первой буквой на всех уровнях вложенности.
 */
export function sectionsToSpecificationsObject(sections) {
  return capitalizeSpecKeysRecursive(buildNestedSpecificationsFromSections(sections));
}

export function createEmptyRow() {
  return { id: newSpecId(), name: "", value: "" };
}

export function createEmptySection() {
  return {
    id: newSpecId(),
    title: "",
    rows: [createEmptyRow()],
  };
}
