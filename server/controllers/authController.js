const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { body, validationResult } = require("express-validator");
const pool = require("../config/database");
const { JWT_SECRET } = require("../middleware/auth");

// Валидация регистрации
const validateRegister = [
  body("email")
    .isEmail()
    .normalizeEmail()
    .withMessage("Введите корректный email"),
  body("password")
    .isLength({ min: 6 })
    .withMessage("Пароль должен быть минимум 6 символов"),
  body("first_name").notEmpty().withMessage("Имя обязательно"),
  body("last_name").notEmpty().withMessage("Фамилия обязательна"),
];

// Регистрация
const register = async (req, res) => {
  try {
    // Проверка валидации
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email, password, first_name, last_name, phone } = req.body;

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

    // Генерируем JWT токен
    const token = jwt.sign(
      {
        id: newUser.rows[0].id,
        email: newUser.rows[0].email,
        role: newUser.rows[0].role,
      },
      JWT_SECRET,
      { expiresIn: "7d" },
    );

    res.status(201).json({
      message: "Регистрация прошла успешно",
      token,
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
    const { email, password } = req.body;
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

    // Генерируем токен
    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: "7d" },
    );

    // Убираем пароль из ответа
    delete user.password_hash;

    res.json({
      message: "Вход выполнен успешно",
      token,
      user,
    });
  } catch (error) {
    console.error("Ошибка при входе:", error);
    res.status(500).json({ error: "Ошибка сервера" });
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
    const userId = req.user.id;
    const { first_name, last_name, phone } = req.body;

    const result = await pool.query(
      `UPDATE users 
       SET first_name = COALESCE($1, first_name),
           last_name = COALESCE($2, last_name),
           phone = COALESCE($3, phone),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $4
       RETURNING id, email, first_name, last_name, phone, role, avatar_url`,
      [first_name, last_name, phone, userId],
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
  register,
  login,
  getProfile,
  updateProfile,
};
