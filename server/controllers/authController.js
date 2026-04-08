const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { body, validationResult } = require("express-validator");
const pool = require("../config/database");
const { JWT_SECRET } = require("../middleware/auth");
const ACCESS_TOKEN_EXPIRES_IN = process.env.ACCESS_TOKEN_EXPIRES_IN || "15m";
const REFRESH_TOKEN_EXPIRES_IN = process.env.REFRESH_TOKEN_EXPIRES_IN || "7d";

const NAME_REGEX = /^[A-Za-zА-Яа-яЁё\s-]+$/;
const PHONE_REGEX = /^\+7\d{10}$/;

function normalizeRuPhoneToE164(value) {
  const digits = String(value || "").replace(/\D/g, "");
  if (!digits) return "";

  let d = digits;
  if (d.startsWith("8")) d = `7${d.slice(1)}`;
  if (!d.startsWith("7")) d = `7${d}`;
  d = d.slice(0, 11);
  if (d.length !== 11) return "";
  return `+${d}`;
}

function signAccessToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: ACCESS_TOKEN_EXPIRES_IN },
  );
}

function signRefreshToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role, type: "refresh" },
    JWT_SECRET,
    { expiresIn: REFRESH_TOKEN_EXPIRES_IN },
  );
}

// Валидация регистрации
const validateRegister = [
  body("email")
    .isEmail()
    .trim()
    .withMessage("Введите корректный email"),
  body("password")
    .isLength({ min: 6 })
    .withMessage("Пароль должен быть минимум 6 символов"),
  body("first_name")
    .trim()
    .notEmpty()
    .withMessage("Имя обязательно")
    .matches(NAME_REGEX)
    .withMessage("Имя должно содержать только буквы, пробел или дефис"),
  body("last_name")
    .trim()
    .notEmpty()
    .withMessage("Фамилия обязательна")
    .matches(NAME_REGEX)
    .withMessage("Фамилия должна содержать только буквы, пробел или дефис"),
  body("phone")
    .optional({ nullable: true })
    .customSanitizer((v) => (v ? normalizeRuPhoneToE164(v) : v))
    .custom((v) => !v || PHONE_REGEX.test(v))
    .withMessage("Телефон должен быть в формате +7 (999) 999-99-99"),
];

// Валидация обновления профиля
const validateUpdateProfile = [
  body("first_name")
    .optional()
    .trim()
    .notEmpty()
    .withMessage("Имя не может быть пустым")
    .matches(NAME_REGEX)
    .withMessage("Имя должно содержать только буквы, пробел или дефис"),
  body("last_name")
    .optional()
    .trim()
    .notEmpty()
    .withMessage("Фамилия не может быть пустой")
    .matches(NAME_REGEX)
    .withMessage("Фамилия должна содержать только буквы, пробел или дефис"),
  body("phone")
    .optional({ nullable: true })
    .customSanitizer((v) => (v ? normalizeRuPhoneToE164(v) : v))
    .custom((v) => !v || PHONE_REGEX.test(v))
    .withMessage("Телефон должен быть в формате +7 (999) 999-99-99"),
  body("avatar_url")
    .optional({ nullable: true })
    .trim()
    .isURL({ require_protocol: true })
    .withMessage("avatar_url должен быть корректным URL"),
];

// Регистрация
const register = async (req, res) => {
  try {
    // Проверка валидации
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const rawEmail = req.body.email;
    const email = typeof rawEmail === "string" ? rawEmail.trim() : rawEmail;
    const { password, first_name, last_name, phone } = req.body;

    // Проверяем, существует ли пользователь
    const existingUser = await pool.query(
      "SELECT id FROM users WHERE email = $1",
      [email],
    );

    if (existingUser.rows.length > 0) {
      return res
        .status(400)
        .json({ error: "Пользователь с таким email уже существует" });
    }

    // Хешируем пароль
    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(password, salt);

    // Создаем пользователя
    const newUser = await pool.query(
      `INSERT INTO users (email, password_hash, first_name, last_name, phone, role) 
       VALUES ($1, $2, $3, $4, $5, $6) 
       RETURNING id, email, first_name, last_name, phone, role, created_at`,
      [email, password_hash, first_name, last_name, phone || null, "user"],
    );

    // Создаем корзину для пользователя
    await pool.query("INSERT INTO carts (user_id) VALUES ($1)", [
      newUser.rows[0].id,
    ]);

    const accessToken = signAccessToken(newUser.rows[0]);
    const refreshToken = signRefreshToken(newUser.rows[0]);

    res.status(201).json({
      message: "Регистрация прошла успешно",
      token: accessToken,
      accessToken,
      refreshToken,
      user: newUser.rows[0],
    });
  } catch (error) {
    console.error("Ошибка при регистрации:", error);
    res.status(500).json({ error: "Ошибка сервера" });
  }
};

// Вход
const login = async (req, res) => {
  try {
    const rawEmail = req.body.email;
    const email = typeof rawEmail === "string" ? rawEmail.trim() : rawEmail;
    const { password } = req.body;
    console.log("Попытка входа:", { email }); // Отладка

    if (!email || !password) {
      return res.status(400).json({ error: "Email и пароль обязательны" });
    }

    // Ищем пользователя
    const userResult = await pool.query(
      "SELECT * FROM users WHERE email = $1",
      [email],
    );

    console.log("📊 Найден пользователь:", userResult.rows[0] ? "Да" : "Нет");

    if (userResult.rows.length === 0) {
      return res.status(401).json({ error: "Неверный email или пароль" });
    }

    const user = userResult.rows[0];
    console.log("👤 Роль пользователя:", user.role);
    console.log(
      "🔑 Хеш пароля из БД:",
      user.password_hash.substring(0, 20) + "...",
    );

    // Проверяем пароль
    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      return res.status(401).json({ error: "Неверный email или пароль" });
    } else console.log(validPassword);

    const accessToken = signAccessToken(user);
    const refreshToken = signRefreshToken(user);

    // Убираем пароль из ответа
    delete user.password_hash;

    res.json({
      message: "Вход выполнен успешно",
      token: accessToken,
      accessToken,
      refreshToken,
      user,
    });
  } catch (error) {
    console.error("Ошибка при входе:", error);
    res.status(500).json({ error: "Ошибка сервера" });
  }
};

const refresh = async (req, res) => {
  try {
    const refreshToken = req.body?.refreshToken;
    if (!refreshToken) {
      return res.status(401).json({ error: "Refresh token отсутствует" });
    }

    const payload = jwt.verify(refreshToken, JWT_SECRET);
    if (!payload || payload.type !== "refresh") {
      return res.status(401).json({ error: "Недействительный refresh token" });
    }

    const userResult = await pool.query(
      "SELECT id, email, role FROM users WHERE id = $1",
      [payload.id],
    );
    if (userResult.rows.length === 0) {
      return res.status(401).json({ error: "Пользователь не найден" });
    }

    const user = userResult.rows[0];
    const accessToken = signAccessToken(user);
    const rotatedRefreshToken = signRefreshToken(user);

    res.json({
      accessToken,
      token: accessToken,
      refreshToken: rotatedRefreshToken,
    });
  } catch (error) {
    return res.status(401).json({ error: "Refresh token просрочен или недействителен" });
  }
};

// Получить профиль пользователя
const getProfile = async (req, res) => {
  try {
    const userId = req.user.id;

    const userResult = await pool.query(
      `SELECT id, email, first_name, last_name, phone, role, avatar_url, created_at 
       FROM users WHERE id = $1`,
      [userId],
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: "Пользователь не найден" });
    }

    // Получаем корзину пользователя
    const cartResult = await pool.query(
      `SELECT ci.id, ci.product_id, ci.quantity, p.name, p.price, p.old_price,
              (SELECT image_url FROM product_images WHERE product_id = p.id AND is_main = true LIMIT 1) as image
       FROM carts c
       JOIN cart_items ci ON c.id = ci.cart_id
       JOIN products p ON ci.product_id = p.id
       WHERE c.user_id = $1`,
      [userId],
    );

    // Получаем заказы пользователя
    const ordersResult = await pool.query(
      `SELECT id, order_number, status, total_amount, created_at
       FROM orders 
       WHERE user_id = $1 
       ORDER BY created_at DESC`,
      [userId],
    );

    res.json({
      user: userResult.rows[0],
      cart: cartResult.rows,
      orders: ordersResult.rows,
    });
  } catch (error) {
    console.error("Ошибка при получении профиля:", error);
    res.status(500).json({ error: "Ошибка сервера" });
  }
};

// Обновить профиль
const updateProfile = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const userId = req.user.id;
    const { first_name, last_name, phone, avatar_url } = req.body;

    const result = await pool.query(
      `UPDATE users 
       SET first_name = COALESCE($1, first_name),
           last_name = COALESCE($2, last_name),
           phone = COALESCE($3, phone),
           avatar_url = COALESCE($4, avatar_url),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $5
       RETURNING id, email, first_name, last_name, phone, role, avatar_url`,
      [first_name, last_name, phone, avatar_url, userId],
    );

    res.json({
      message: "Профиль обновлен",
      user: result.rows[0],
    });
  } catch (error) {
    console.error("Ошибка при обновлении профиля:", error);
    res.status(500).json({ error: "Ошибка сервера" });
  }
};

module.exports = {
  validateRegister,
  validateUpdateProfile,
  register,
  login,
  refresh,
  getProfile,
  updateProfile,
};
