/**
 * Выражения SQL для поля products.specifications (jsonb):
 * ключ может быть на верхнем уровне или внутри вложенных объектов
 * (например { "Параметры категории": { "frequency": "4.2" } }).
 */

function assertSafeSpecKey(key) {
  const k = String(key || "").trim();
  if (!/^[a-zA-Z0-9_]{1,50}$/.test(k)) {
    throw new Error(`Invalid spec key: ${key}`);
  }
  return k;
}

/**
 * Одно числовое значение характеристики по строке товара (для фильтров / сортировки).
 * @param {string} tableAlias — алиас таблицы, например 'p' или 'pr' (пустая строка = без префикса)
 */
function specNumericExpr(tableAlias, key) {
  const k = assertSafeSpecKey(key);
  const col = tableAlias ? `${tableAlias}.specifications` : "specifications";
  return `(SELECT MAX(x.v) FROM (
    SELECT CASE WHEN ${col} ? '${k}' THEN NULLIF(regexp_replace(${col}->>'${k}', '[^0-9\\\\.]', '', 'g'), '')::numeric END AS v
    UNION ALL
    SELECT NULLIF(regexp_replace(obj->>'${k}', '[^0-9\\\\.]', '', 'g'), '')::numeric AS v
    FROM jsonb_each(${col}) AS e_sp(ik, obj)
    WHERE jsonb_typeof(obj) = 'object' AND obj ? '${k}'
  ) AS x WHERE x.v IS NOT NULL)`;
}

/** Текстовое значение (enum) — корень или первый вложенный объект с ключом. */
function specTextExpr(tableAlias, key) {
  const k = assertSafeSpecKey(key);
  const col = tableAlias ? `${tableAlias}.specifications` : "specifications";
  return `COALESCE(
    CASE WHEN ${col} ? '${k}' THEN NULLIF(${col}->>'${k}', '') END,
    (SELECT NULLIF(obj->>'${k}', '')
     FROM jsonb_each(${col}) AS e_txt(ik, obj)
     WHERE jsonb_typeof(obj) = 'object' AND obj ? '${k}'
     LIMIT 1)
  )`;
}

module.exports = {
  assertSafeSpecKey,
  specNumericExpr,
  specTextExpr,
};
