const pool = require("../config/database");

function slugify(name) {
  return String(name || "")
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .substring(0, 100);
}

async function ensureUniqueCategorySlug(base, client = pool) {
  let slug = base || "category";
  let n = 0;
  for (;;) {
    const r = await client.query("SELECT id FROM categories WHERE slug = $1", [
      slug,
    ]);
    if (r.rows.length === 0) return slug;
    n += 1;
    slug = `${base || "category"}-${n}`;
  }
}

/** Регистронезависимая проверка имени бренда */
async function brandNameExistsCI(name, client = pool) {
  const r = await client.query(
    "SELECT id FROM brands WHERE LOWER(TRIM(name)) = LOWER(TRIM($1))",
    [name],
  );
  return r.rows.length > 0;
}

async function categoryNameExistsCI(name, client = pool) {
  const r = await client.query(
    "SELECT id FROM categories WHERE LOWER(TRIM(name)) = LOWER(TRIM($1))",
    [name],
  );
  return r.rows.length > 0;
}

const createCategory = async (req, res) => {
  try {
    const name = (req.body.name || "").trim();
    if (!name) {
      return res.status(400).json({ error: "Укажите название категории" });
    }

    if (await categoryNameExistsCI(name)) {
      return res.status(409).json({
        error: "Категория с таким названием уже существует",
      });
    }

    const description = req.body.description
      ? String(req.body.description).trim()
      : null;
    const specSchema =
      req.body.spec_schema && typeof req.body.spec_schema === "object"
        ? req.body.spec_schema
        : null;
    let slug = (req.body.slug || "").trim() || slugify(name);
    slug = await ensureUniqueCategorySlug(slug);

    const result = await pool.query(
      `INSERT INTO categories (name, slug, description, image_url, spec_schema)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, name, slug, description, spec_schema`,
      [name, slug, description, req.body.image_url || null, specSchema],
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error("createCategory:", error);
    if (error.code === "23505") {
      return res.status(409).json({ error: "Такой slug уже занят" });
    }
    res.status(500).json({ error: "Ошибка сервера" });
  }
};

const updateCategorySpecSchema = async (req, res) => {
  try {
    const { id } = req.params;
    const schema = req.body?.spec_schema;
    if (schema !== null && (typeof schema !== "object" || Array.isArray(schema))) {
      return res.status(400).json({
        error: "spec_schema должен быть объектом JSON или null",
      });
    }
    const result = await pool.query(
      `UPDATE categories
       SET spec_schema = $1
       WHERE id = $2
       RETURNING id, name, slug, spec_schema`,
      [schema, id],
    );
    if (!result.rows.length) {
      return res.status(404).json({ error: "Категория не найдена" });
    }
    return res.json(result.rows[0]);
  } catch (error) {
    console.error("updateCategorySpecSchema:", error);
    return res.status(500).json({ error: "Ошибка сервера" });
  }
};

const deleteCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const check = await pool.query(
      "SELECT COUNT(*)::int AS c FROM products WHERE category_id = $1",
      [id],
    );
    if (check.rows[0].c > 0) {
      return res.status(409).json({
        error:
          "Нельзя удалить категорию: с ней связаны товары. Сначала переназначьте или удалите товары.",
      });
    }

    const del = await pool.query(
      "DELETE FROM categories WHERE id = $1 RETURNING id",
      [id],
    );
    if (del.rows.length === 0) {
      return res.status(404).json({ error: "Категория не найдена" });
    }
    res.json({ ok: true, id: del.rows[0].id });
  } catch (error) {
    console.error("deleteCategory:", error);
    res.status(500).json({ error: "Ошибка сервера" });
  }
};

function normalizeCategoryImportItem(raw) {
  if (typeof raw === "string") {
    const name = raw.trim();
    return name ? { name, description: null, slug: null } : null;
  }
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const name = String(raw.name || "").trim();
    if (!name) return null;
    return {
      name,
      description: raw.description != null ? String(raw.description) : null,
      slug: raw.slug ? String(raw.slug).trim() : null,
    };
  }
  return null;
}

const importCategoriesJson = async (req, res) => {
  try {
    let items = req.body;
    if (Array.isArray(items)) {
      // уже массив в корне
    } else if (items && items.items && Array.isArray(items.items)) {
      items = items.items;
    } else if (items && typeof items === "object") {
      items = Object.entries(items).map(([name, value]) => {
        if (value && typeof value === "object" && !Array.isArray(value)) {
          return { name, ...value };
        }
        return { name, description: value != null ? String(value) : null };
      });
    }
    if (!Array.isArray(items)) {
      return res.status(400).json({
        error:
          "Ожидается JSON-массив категорий, объект { items: [...] } или объект «имя: описание»",
      });
    }

    const created = [];
    const skipped = [];
    const errors = [];

    for (let i = 0; i < items.length; i += 1) {
      const entry = normalizeCategoryImportItem(items[i]);
      if (!entry) {
        errors.push({ index: i, message: "Пропущена пустая запись" });
        continue;
      }
      try {
        if (await categoryNameExistsCI(entry.name)) {
          skipped.push({ name: entry.name, reason: "уже существует" });
          continue;
        }
        let slug = entry.slug || slugify(entry.name);
        slug = await ensureUniqueCategorySlug(slug);
        const ins = await pool.query(
          `INSERT INTO categories (name, slug, description, image_url)
           VALUES ($1, $2, $3, $4)
           RETURNING id, name, slug`,
          [entry.name, slug, entry.description, null],
        );
        created.push(ins.rows[0]);
      } catch (e) {
        errors.push({
          index: i,
          name: entry.name,
          message: e.message || "ошибка вставки",
        });
      }
    }

    res.json({ created, skipped, errors });
  } catch (error) {
    console.error("importCategoriesJson:", error);
    res.status(500).json({ error: "Ошибка сервера" });
  }
};

const createBrand = async (req, res) => {
  try {
    const name = (req.body.name || "").trim();
    if (!name) {
      return res.status(400).json({ error: "Укажите название бренда" });
    }

    if (await brandNameExistsCI(name)) {
      return res.status(409).json({
        error: "Бренд с таким названием уже существует",
      });
    }

    const country = req.body.country
      ? String(req.body.country).trim()
      : null;

    const result = await pool.query(
      `INSERT INTO brands (name, country, logo_url)
       VALUES ($1, $2, $3)
       RETURNING id, name, country`,
      [name, country, req.body.logo_url || null],
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error("createBrand:", error);
    if (error.code === "23505") {
      return res.status(409).json({ error: "Такой бренд уже есть" });
    }
    res.status(500).json({ error: "Ошибка сервера" });
  }
};

const deleteBrand = async (req, res) => {
  try {
    const { id } = req.params;
    const check = await pool.query(
      "SELECT COUNT(*)::int AS c FROM products WHERE brand_id = $1",
      [id],
    );
    if (check.rows[0].c > 0) {
      return res.status(409).json({
        error:
          "Нельзя удалить бренд: с ним связаны товары. Сначала переназначьте или удалите товары.",
      });
    }

    const del = await pool.query(
      "DELETE FROM brands WHERE id = $1 RETURNING id",
      [id],
    );
    if (del.rows.length === 0) {
      return res.status(404).json({ error: "Бренд не найден" });
    }
    res.json({ ok: true, id: del.rows[0].id });
  } catch (error) {
    console.error("deleteBrand:", error);
    res.status(500).json({ error: "Ошибка сервера" });
  }
};

function normalizeBrandImportItem(raw) {
  if (typeof raw === "string") {
    const name = raw.trim();
    return name ? { name, country: null } : null;
  }
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const name = String(raw.name || "").trim();
    if (!name) return null;
    return {
      name,
      country: raw.country != null ? String(raw.country).trim() : null,
    };
  }
  return null;
}

const importBrandsJson = async (req, res) => {
  try {
    let items = req.body;
    if (Array.isArray(items)) {
      // ok
    } else if (items && items.items && Array.isArray(items.items)) {
      items = items.items;
    }
    if (!Array.isArray(items)) {
      return res.status(400).json({
        error:
          "Ожидается JSON-массив брендов или объект { items: [...] }",
      });
    }

    const created = [];
    const skipped = [];
    const errors = [];

    for (let i = 0; i < items.length; i += 1) {
      const entry = normalizeBrandImportItem(items[i]);
      if (!entry) {
        errors.push({ index: i, message: "Пропущена пустая запись" });
        continue;
      }
      try {
        if (await brandNameExistsCI(entry.name)) {
          skipped.push({ name: entry.name, reason: "уже существует" });
          continue;
        }
        const ins = await pool.query(
          `INSERT INTO brands (name, country, logo_url)
           VALUES ($1, $2, $3)
           RETURNING id, name, country`,
          [entry.name, entry.country, null],
        );
        created.push(ins.rows[0]);
      } catch (e) {
        errors.push({
          index: i,
          name: entry.name,
          message: e.message || "ошибка вставки",
        });
      }
    }

    res.json({ created, skipped, errors });
  } catch (error) {
    console.error("importBrandsJson:", error);
    res.status(500).json({ error: "Ошибка сервера" });
  }
};

module.exports = {
  createCategory,
  deleteCategory,
  importCategoriesJson,
  updateCategorySpecSchema,
  createBrand,
  deleteBrand,
  importBrandsJson,
};
