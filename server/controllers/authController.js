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
      `SELECT
         o.id,
         o.order_number,
         o.status,
         o.total_amount,
         o.payment_method,
         o.created_at,
         COALESCE((
           SELECT json_agg(
             json_build_object(
               'id', oi.id,
               'product_id', oi.product_id,
               'product_name', oi.product_name,
               'price', oi.price,
               'quantity', oi.quantity,
               'total', oi.total,
               'image', (
                 SELECT image_url
                 FROM product_images pi
                 WHERE pi.product_id = oi.product_id AND pi.is_main = true
                 LIMIT 1
               )
             )
             ORDER BY oi.id
           )
           FROM order_items oi
           WHERE oi.order_id = o.id
         ), '[]'::json) AS items
       FROM orders o
       WHERE o.user_id = $1
       ORDER BY o.created_at DESC`,
      [userId],
    );

    const reviewsResult = await pool.query(
      `SELECT
         r.id,
         r.product_id,
         r.rating,
         r.comment,
         r.created_at,
         p.name AS product_name
       FROM reviews r
       JOIN products p ON p.id = r.product_id
       WHERE r.user_id = $1
       ORDER BY r.created_at DESC`,
      [userId],
    );

    res.json({
      user: userResult.rows[0],
      cart: cartResult.rows,
      orders: ordersResult.rows,
      reviews: reviewsResult.rows,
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

function normalizeOrderItems(items) {
  if (!Array.isArray(items)) return [];
  return items
    .map((item) => ({
      id: Number(item?.id),
      quantity: Math.max(0, Math.floor(Number(item?.quantity) || 0)),
    }))
    .filter((item) => Number.isFinite(item.id) && item.id > 0 && item.quantity > 0);
}

const cancelOwnOrder = async (req, res) => {
  const client = await pool.connect();
  try {
    const userId = req.user.id;
    const orderId = Number(req.params.id);
    if (!Number.isFinite(orderId) || orderId <= 0) {
      return res.status(400).json({ error: "Некорректный id заказа" });
    }

    await client.query("BEGIN");
    const orderResult = await client.query(
      `SELECT id, user_id, status, total_amount, payment_method
       FROM orders
       WHERE id = $1 AND user_id = $2
       LIMIT 1
       FOR UPDATE`,
      [orderId, userId],
    );
    if (!orderResult.rows.length) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Заказ не найден" });
    }
    const order = orderResult.rows[0];
    if (order.status === "cancelled") {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Заказ уже отменён" });
    }
    if (order.status === "received" || order.status === "delivered") {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Полученный заказ отменить нельзя" });
    }

    const linesResult = await client.query(
      `SELECT product_id, quantity
       FROM order_items
       WHERE order_id = $1`,
      [orderId],
    );
    const ids = [...new Set(linesResult.rows.map((r) => Number(r.product_id)).filter(Boolean))];
    if (ids.length) {
      await client.query(
        `SELECT id FROM products WHERE id = ANY($1::int[]) FOR UPDATE`,
        [ids],
      );
      for (const line of linesResult.rows) {
        await client.query(
          "UPDATE products SET quantity = quantity + $1 WHERE id = $2",
          [Number(line.quantity), Number(line.product_id)],
        );
      }
    }

    const result = await client.query(
      `UPDATE orders
       SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP
       WHERE id = $1
       RETURNING id, order_number, status, total_amount, payment_method`,
      [orderId],
    );

    await client.query("COMMIT");
    const refundAmount = order.status === "paid" ? Number(order.total_amount || 0) : 0;
    return res.json({
      message: refundAmount > 0 ? "Заказ отменён, возврат средств инициирован" : "Заказ отменён",
      refundAmount,
      order: result.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("cancelOwnOrder:", error);
    return res.status(500).json({ error: "Ошибка сервера" });
  } finally {
    client.release();
  }
};

const editOwnOrder = async (req, res) => {
  const client = await pool.connect();
  try {
    const userId = req.user.id;
    const orderId = Number(req.params.id);
    const paymentMethod = req.body?.paymentMethod === "on_delivery" ? "on_delivery" : "card_online";
    const requested = normalizeOrderItems(req.body?.items);
    if (!Number.isFinite(orderId) || orderId <= 0) {
      return res.status(400).json({ error: "Некорректный id заказа" });
    }
    if (!requested.length) {
      return res.status(400).json({ error: "Заказ не может быть пустым" });
    }

    await client.query("BEGIN");
    const orderResult = await client.query(
      `SELECT id, user_id, status, total_amount
       FROM orders
       WHERE id = $1 AND user_id = $2
       LIMIT 1
       FOR UPDATE`,
      [orderId, userId],
    );
    if (!orderResult.rows.length) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Заказ не найден" });
    }
    const order = orderResult.rows[0];
    if (["cancelled", "received", "delivered", "shipped"].includes(order.status)) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Этот заказ уже нельзя редактировать" });
    }

    const oldLinesResult = await client.query(
      `SELECT product_id, quantity, price
       FROM order_items
       WHERE order_id = $1`,
      [orderId],
    );
    const oldMap = new Map();
    for (const row of oldLinesResult.rows) {
      oldMap.set(Number(row.product_id), {
        quantity: Number(row.quantity) || 0,
        price: Number(row.price) || 0,
      });
    }
    const newMap = new Map(requested.map((r) => [r.id, r.quantity]));
    const productIds = [...new Set([...oldMap.keys(), ...newMap.keys()])];
    if (!productIds.length) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Заказ не может быть пустым" });
    }

    const productsResult = await client.query(
      `SELECT id, name, price, quantity, is_active
       FROM products
       WHERE id = ANY($1::int[])
       FOR UPDATE`,
      [productIds],
    );
    const productById = new Map(productsResult.rows.map((p) => [Number(p.id), p]));

    for (const [pid, nextQty] of newMap.entries()) {
      const p = productById.get(pid);
      if (!p || !p.is_active) {
        await client.query("ROLLBACK");
        return res.status(400).json({ error: `Товар #${pid} недоступен` });
      }
      const prevQty = oldMap.get(pid)?.quantity || 0;
      const delta = nextQty - prevQty;
      if (delta > 0 && Number(p.quantity) < delta) {
        await client.query("ROLLBACK");
        return res.status(400).json({ error: `Недостаточно товара "${p.name}" на складе` });
      }
    }

    for (const pid of productIds) {
      const prevQty = oldMap.get(pid)?.quantity || 0;
      const nextQty = newMap.get(pid) || 0;
      const delta = nextQty - prevQty;
      if (delta > 0) {
        await client.query("UPDATE products SET quantity = quantity - $1 WHERE id = $2", [delta, pid]);
      } else if (delta < 0) {
        await client.query("UPDATE products SET quantity = quantity + $1 WHERE id = $2", [-delta, pid]);
      }
    }

    await client.query("DELETE FROM order_items WHERE order_id = $1", [orderId]);

    let newTotal = 0;
    for (const [pid, qty] of newMap.entries()) {
      const p = productById.get(pid);
      const old = oldMap.get(pid);
      const unitPrice = old ? Number(old.price) : Number(p.price);
      const lineTotal = unitPrice * qty;
      newTotal += lineTotal;
      await client.query(
        `INSERT INTO order_items (order_id, product_id, product_name, price, quantity, total)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [orderId, pid, p.name, unitPrice, qty, lineTotal],
      );
    }

    const extraCharge = Math.max(0, newTotal - Number(order.total_amount || 0));
    const refundAmount = Math.max(0, Number(order.total_amount || 0) - newTotal);
    const nextStatus =
      extraCharge > 0 && paymentMethod === "on_delivery" ? "reserved" : order.status;

    const updatedOrder = await client.query(
      `UPDATE orders
       SET total_amount = $1,
           payment_method = $2,
           status = $3,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $4
       RETURNING id, order_number, status, total_amount, payment_method, updated_at`,
      [newTotal, paymentMethod, nextStatus, orderId],
    );

    await client.query("COMMIT");
    return res.json({
      message: "Заказ обновлён",
      extraCharge,
      refundAmount: order.status === "paid" ? refundAmount : 0,
      order: updatedOrder.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("editOwnOrder:", error);
    return res.status(500).json({ error: "Ошибка сервера" });
  } finally {
    client.release();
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
  cancelOwnOrder,
  editOwnOrder,
};
