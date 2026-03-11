const bcrypt = require("bcryptjs");
const { Pool } = require("pg");
require("dotenv").config();

const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT,
});

async function createWorkingAdmin() {
  try {
    console.log("🚀 Создание рабочего админа...\n");

    // Данные нового админа
    const admin = {
      email: "admin@techmarket.ru",
      password: "admin123",
      first_name: "Admin",
      last_name: "User",
    };

    console.log("📧 Email:", admin.email);
    console.log("🔑 Пароль:", admin.password);
    console.log("-----------------------------------\n");

    // Шаг 1: Генерируем хеш
    console.log("1️⃣ Генерация хеша пароля...");
    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(admin.password, salt);
    console.log("✅ Хеш создан:", password_hash);
    console.log("-----------------------------------\n");

    // Шаг 2: Проверяем, что хеш работает
    console.log("2️⃣ Проверка сгенерированного хеша...");
    const testValid = await bcrypt.compare(admin.password, password_hash);
    console.log(
      "✅ Результат проверки:",
      testValid ? "РАБОТАЕТ" : "НЕ РАБОТАЕТ",
    );

    if (!testValid) {
      throw new Error("❌ Хеш не работает сразу после генерации!");
    }
    console.log("-----------------------------------\n");

    // Шаг 3: Удаляем старого админа
    console.log("3️⃣ Удаление старого админа...");
    const deleteResult = await pool.query(
      "DELETE FROM users WHERE email = $1 RETURNING id",
      [admin.email],
    );

    if (deleteResult.rows.length > 0) {
      console.log("✅ Старый админ удален, ID:", deleteResult.rows[0].id);
    } else {
      console.log("ℹ️ Старый админ не найден, продолжаем...");
    }
    console.log("-----------------------------------\n");

    // Шаг 4: Создаем нового админа
    console.log("4️⃣ Создание нового админа в БД...");
    const newAdmin = await pool.query(
      `INSERT INTO users (email, password_hash, first_name, last_name, role) 
       VALUES ($1, $2, $3, $4, $5) 
       RETURNING id, email, role, created_at`,
      [admin.email, password_hash, admin.first_name, admin.last_name, "admin"],
    );

    console.log("✅ Новый админ создан:");
    console.log("   ID:", newAdmin.rows[0].id);
    console.log("   Email:", newAdmin.rows[0].email);
    console.log("   Роль:", newAdmin.rows[0].role);
    console.log("-----------------------------------\n");

    // Шаг 5: Создаем корзину для админа
    console.log("5️⃣ Создание корзины для админа...");
    await pool.query("INSERT INTO carts (user_id) VALUES ($1)", [
      newAdmin.rows[0].id,
    ]);
    console.log("✅ Корзина создана");
    console.log("-----------------------------------\n");

    // Шаг 6: Финальная проверка
    console.log("6️⃣ Финальная проверка...");

    // Получаем пользователя из БД
    const checkUser = await pool.query("SELECT * FROM users WHERE email = $1", [
      admin.email,
    ]);

    const dbHash = checkUser.rows[0].password_hash;
    console.log("📦 Хеш в БД:", dbHash);
    console.log("📏 Длина хеша:", dbHash.length);

    // Проверяем пароль
    const finalCheck = await bcrypt.compare(admin.password, dbHash);
    console.log(
      "🔐 Сравнение пароля:",
      finalCheck ? "✅ УСПЕШНО" : "❌ ОШИБКА",
    );

    if (finalCheck) {
      console.log("\n🎉 ПОЗДРАВЛЯЮ! Админ создан и работает!");
      console.log("-----------------------------------");
      console.log("📧 Email:", admin.email);
      console.log("🔑 Пароль:", admin.password);
      console.log("👤 Роль: admin");
      console.log("-----------------------------------");
    } else {
      throw new Error("❌ Финальная проверка не пройдена!");
    }
  } catch (error) {
    console.error("❌ Ошибка:", error);
  } finally {
    await pool.end();
  }
}

// Запускаем
createWorkingAdmin().then(() => {
  console.log("\n✨ Скрипт завершен");
});
