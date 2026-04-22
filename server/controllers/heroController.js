const fs = require("fs");
const path = require("path");
const pool = require("../config/database");

const HERO_FILE = path.join(__dirname, "../data/hero-slides.json");

function ensureHeroFile() {
  const dir = path.dirname(HERO_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(HERO_FILE)) {
    fs.writeFileSync(HERO_FILE, JSON.stringify({ customSlides: [] }, null, 2), "utf8");
  }
}

function readCustomSlides() {
  ensureHeroFile();
  try {
    const raw = fs.readFileSync(HERO_FILE, "utf8");
    const parsed = JSON.parse(raw || "{}");
    return Array.isArray(parsed?.customSlides) ? parsed.customSlides : [];
  } catch {
    return [];
  }
}

function writeCustomSlides(customSlides) {
  ensureHeroFile();
  fs.writeFileSync(HERO_FILE, JSON.stringify({ customSlides }, null, 2), "utf8");
}

async function getPopularProductSlides() {
  const result = await pool.query(
    `SELECT
       p.id,
       p.name,
       p.slug,
       p.price,
       COALESCE(SUM(oi.quantity), 0)::int AS sold,
       (
         SELECT image_url
         FROM product_images pi
         WHERE pi.product_id = p.id AND pi.is_main = true
         LIMIT 1
       ) AS image
     FROM products p
     LEFT JOIN order_items oi ON oi.product_id = p.id
     WHERE p.is_active = true
     GROUP BY p.id, p.name, p.slug, p.price
     ORDER BY sold DESC, p.id DESC
     LIMIT 3`,
  );
  return result.rows.map((p) => ({
    id: `popular-${p.id}`,
    kind: "popular",
    title: p.name,
    subtitle: `Популярный товар · продано ${Number(p.sold || 0)} шт.`,
    description: `Цена от ${Number(p.price || 0).toLocaleString("ru-RU")} ₽`,
    image: p.image || "",
    color: "#1f2937",
    link: `/product/${p.id}`,
  }));
}

const getHeroSlides = async (req, res) => {
  try {
    const popularSlides = await getPopularProductSlides();
    const customSlides = readCustomSlides();
    res.json({ slides: [...popularSlides, ...customSlides] });
  } catch (error) {
    console.error("getHeroSlides:", error);
    res.status(500).json({ error: "Ошибка сервера" });
  }
};

const getHeroSlidesAdmin = async (req, res) => {
  try {
    res.json({ customSlides: readCustomSlides() });
  } catch (error) {
    console.error("getHeroSlidesAdmin:", error);
    res.status(500).json({ error: "Ошибка сервера" });
  }
};

const addHeroCustomSlide = async (req, res) => {
  try {
    const { title, subtitle, description, link, color } = req.body || {};
    const image = req.file ? `/uploads/${req.file.filename}` : "";
    if (!image) return res.status(400).json({ error: "Изображение обязательно" });
    const slide = {
      id: `custom-${Date.now()}`,
      kind: "custom",
      title: String(title || "").trim() || "Промо",
      subtitle: String(subtitle || "").trim(),
      description: String(description || "").trim(),
      image,
      color: String(color || "#0f172a"),
      link: String(link || "/catalog").trim() || "/catalog",
    };
    const customSlides = readCustomSlides();
    customSlides.push(slide);
    writeCustomSlides(customSlides);
    res.status(201).json({ slide, customSlides });
  } catch (error) {
    console.error("addHeroCustomSlide:", error);
    res.status(500).json({ error: "Ошибка сервера" });
  }
};

const deleteHeroCustomSlide = async (req, res) => {
  try {
    const { id } = req.params;
    const customSlides = readCustomSlides();
    const idx = customSlides.findIndex((s) => String(s.id) === String(id));
    if (idx === -1) return res.status(404).json({ error: "Слайд не найден" });
    const [removed] = customSlides.splice(idx, 1);
    if (removed?.image && String(removed.image).startsWith("/uploads/")) {
      const filePath = path.join(__dirname, "../uploads", path.basename(removed.image));
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    }
    writeCustomSlides(customSlides);
    res.json({ ok: true, customSlides });
  } catch (error) {
    console.error("deleteHeroCustomSlide:", error);
    res.status(500).json({ error: "Ошибка сервера" });
  }
};

module.exports = {
  getHeroSlides,
  getHeroSlidesAdmin,
  addHeroCustomSlide,
  deleteHeroCustomSlide,
};
