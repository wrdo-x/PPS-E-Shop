const pool = require("../config/database");
const upload = require("../middleware/upload");
const fs = require("fs");
const path = require("path");

const getStats = async (req, res) => {
  try {
    const stats = await pool.query(`
      SELECT 
        (SELECT COUNT(*) FROM users) as total_users,
        (SELECT COUNT(*) FROM products WHERE is_active = true) as total_products,
        (SELECT COUNT(*) FROM orders) as total_orders,
        (SELECT COUNT(*) FROM orders WHERE status = 'reserved') as pending_orders,
        (SELECT COALESCE(SUM(total_amount), 0) FROM orders) as total_revenue,
        (SELECT COALESCE(AVG(total_amount), 0) FROM orders) as avg_order_value
    `);

    const ordersByDay = await pool.query(`
      SELECT 
        DATE(created_at) as date,
        COUNT(*) as count,
        COALESCE(SUM(total_amount), 0) as revenue
      FROM orders
      WHERE created_at >= CURRENT_DATE - INTERVAL '7 days'
      GROUP BY DATE(created_at)
      ORDER BY date DESC
    `);

    const popularProducts = await pool.query(`
      SELECT 
        p.id,
        p.name,
        p.price,
        COUNT(oi.id) as order_count,
        COALESCE(SUM(oi.quantity), 0) as total_sold,
        COALESCE(AVG(r.rating), 0) as avg_rating
      FROM products p
      LEFT JOIN order_items oi ON p.id = oi.product_id
      LEFT JOIN reviews r ON p.id = r.product_id
      WHERE p.is_active = true
      GROUP BY p.id, p.name, p.price
      ORDER BY total_sold DESC
      LIMIT 10
    `);

    // Преобразуем строки в числа
    const processedStats = {
      total_users: parseInt(stats.rows[0].total_users) || 0,
      total_products: parseInt(stats.rows[0].total_products) || 0,
      total_orders: parseInt(stats.rows[0].total_orders) || 0,
      pending_orders: parseInt(stats.rows[0].pending_orders) || 0,
      total_revenue: parseFloat(stats.rows[0].total_revenue) || 0,
      avg_order_value: parseFloat(stats.rows[0].avg_order_value) || 0,
    };

    const processedProducts = popularProducts.rows.map((p) => ({
      ...p,
      price: parseFloat(p.price) || 0,
      total_sold: parseInt(p.total_sold) || 0,
      avg_rating: p.avg_rating ? parseFloat(p.avg_rating) : null,
    }));

    res.json({
      stats: processedStats,
      ordersByDay: ordersByDay.rows,
      popularProducts: processedProducts,
    });
  } catch (error) {
    console.error("Ошибка при получении статистики:", error);
    res.status(500).json({ error: "Ошибка сервера" });
  }
};

const createProduct = async (req, res) => {
  try {
    const {
      name,
      slug,
      description,
      price,
      old_price,
      quantity,
      category_id,
      brand_id,
      specifications,
    } = req.body;

    // Проверка на существующий товар с таким же названием
    const existingProduct = await pool.query(
      "SELECT id FROM products WHERE name = $1 OR slug = $2",
      [name, slug],
    );

    if (existingProduct.rows.length > 0) {
      return res.status(400).json({
        error: "Товар с таким названием или URL уже существует",
      });
    }

    // Валидация цены
    if (price > 999999) {
      return res.status(400).json({
        error: "Цена не может превышать 999 999 ₽",
      });
    }

    const result = await pool.query(
      `INSERT INTO products 
       (name, slug, description, price, old_price, quantity, category_id, brand_id, specifications) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) 
       RETURNING *`,
      [
        name,
        slug,
        description,
        price,
        old_price || null,
        quantity,
        category_id,
        brand_id,
        specifications || {},
      ],
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error("Ошибка при создании товара:", error);
    res.status(500).json({ error: "Ошибка сервера" });
  }
};

const updateProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    const setClause = Object.keys(updates)
      .map((key, index) => `${key} = $${index + 1}`)
      .join(", ");

    const values = [...Object.values(updates), id];

    const result = await pool.query(
      `UPDATE products SET ${setClause}, updated_at = CURRENT_TIMESTAMP 
       WHERE id = $${values.length} 
       RETURNING *`,
      values,
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Товар не найден" });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error("Ошибка при обновлении товара:", error);
    res.status(500).json({ error: "Ошибка сервера" });
  }
};

const deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;

    const productCheck = await pool.query(
      "SELECT id, name FROM products WHERE id = $1",
      [id],
    );

    if (productCheck.rows.length === 0) {
      return res.status(404).json({ error: "Товар не найден" });
    }

    await pool.query("UPDATE products SET is_active = false WHERE id = $1", [
      id,
    ]);

    res.json({
      message: "Товар успешно удален",
      product: productCheck.rows[0],
    });
  } catch (error) {
    console.error("Ошибка при удалении товара:", error);
    res.status(500).json({ error: "Ошибка сервера" });
  }
};

const hardDeleteProduct = async (req, res) => {
  try {
    const { id } = req.params;

    // Начинаем транзакцию
    await pool.query("BEGIN");

    // Удаляем связанные изображения
    const images = await pool.query(
      "SELECT image_url FROM product_images WHERE product_id = $1",
      [id],
    );

    // Удаляем файлы изображений с диска
    const fs = require("fs");
    const path = require("path");

    for (const image of images.rows) {
      if (image.image_url && image.image_url.startsWith("/uploads/")) {
        const filename = path.basename(image.image_url);
        const filePath = path.join(__dirname, "../uploads", filename);

        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
          console.log("✅ Удален файл:", filePath);
        }
      }
    }

    // Удаляем записи из связанных таблиц
    await pool.query("DELETE FROM product_images WHERE product_id = $1", [id]);
    await pool.query("DELETE FROM cart_items WHERE product_id = $1", [id]);
    await pool.query("DELETE FROM wishlist WHERE product_id = $1", [id]);
    await pool.query("DELETE FROM reviews WHERE product_id = $1", [id]);

    // Удаляем сам товар
    await pool.query("DELETE FROM products WHERE id = $1", [id]);

    // Завершаем транзакцию
    await pool.query("COMMIT");

    res.json({ message: "Товар полностью удален из системы" });
  } catch (error) {
    await pool.query("ROLLBACK");
    console.error("Ошибка при полном удалении товара:", error);
    res.status(500).json({ error: "Ошибка сервера" });
  }
};

const restoreProduct = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      "UPDATE products SET is_active = true WHERE id = $1 RETURNING id, name",
      [id],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Товар не найден" });
    }

    res.json({
      message: "Товар восстановлен",
      product: result.rows[0],
    });
  } catch (error) {
    console.error("Ошибка при восстановлении товара:", error);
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
    .filter(
      (item) => Number.isFinite(item.id) && item.id > 0 && item.quantity > 0,
    );
}

// Управление заказами
const getOrders = async (req, res) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    let query = `
      SELECT 
        o.*,
        u.email as user_email,
        u.first_name,
        u.last_name,
        u.phone as user_phone,
        (SELECT json_agg(json_build_object(
          'id', oi.id,
          'product_id', oi.product_id,
          'product_name', oi.product_name,
          'price', oi.price,
          'quantity', oi.quantity,
          'total', oi.total,
          'image_url', (
            SELECT pi.image_url
            FROM product_images pi
            WHERE pi.product_id = oi.product_id
            ORDER BY pi.is_main DESC, pi.id ASC
            LIMIT 1
          )
        )) FROM order_items oi WHERE oi.order_id = o.id) as items
      FROM orders o
      LEFT JOIN users u ON o.user_id = u.id
    `;

    const params = [];
    if (status) {
      query += ` WHERE o.status = $1`;
      params.push(status);
    }

    query += ` ORDER BY o.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(limit, offset);

    const result = await pool.query(query, params);

    res.json({
      orders: result.rows,
      pagination: {
        currentPage: parseInt(page),
        limit: parseInt(limit),
      },
    });
  } catch (error) {
    console.error("Ошибка при получении заказов:", error);
    res.status(500).json({ error: "Ошибка сервера" });
  }
};

const updateOrderStatus = async (req, res) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const { status } = req.body;

    const validStatuses = [
      "reserved",
      "paid",
      "shipped",
      "delivered",
      "received",
      "cancelled",
    ];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: "Неверный статус заказа" });
    }

    await client.query("BEGIN");
    const currentResult = await client.query(
      `SELECT id, status, total_amount
       FROM orders
       WHERE id = $1
       LIMIT 1
       FOR UPDATE`,
      [id],
    );
    if (!currentResult.rows.length) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Заказ не найден" });
    }
    const prev = currentResult.rows[0];
    if (prev.status === "cancelled" && status !== "cancelled") {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Отменённый заказ нельзя восстановить" });
    }
    if ((prev.status === "received" || prev.status === "delivered") && status === "cancelled") {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Полученный заказ нельзя отменить" });
    }

    if (status === "cancelled" && prev.status !== "cancelled") {
      const lines = await client.query(
        "SELECT product_id, quantity FROM order_items WHERE order_id = $1",
        [id],
      );
      const ids = [...new Set(lines.rows.map((x) => Number(x.product_id)).filter(Boolean))];
      if (ids.length) {
        await client.query(
          "SELECT id FROM products WHERE id = ANY($1::int[]) FOR UPDATE",
          [ids],
        );
        for (const line of lines.rows) {
          await client.query(
            "UPDATE products SET quantity = quantity + $1 WHERE id = $2",
            [Number(line.quantity), Number(line.product_id)],
          );
        }
      }
    }

    const result = await client.query(
      `UPDATE orders
       SET status = $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2
       RETURNING *`,
      [status, id],
    );
    await client.query("COMMIT");

    return res.json(result.rows[0]);
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Ошибка при обновлении статуса заказа:", error);
    return res.status(500).json({ error: "Ошибка сервера" });
  } finally {
    client.release();
  }
};

const editOrder = async (req, res) => {
  const client = await pool.connect();
  try {
    const orderId = Number(req.params.id);
    const paymentMethod =
      req.body?.paymentMethod === "on_delivery" ? "on_delivery" : "card_online";
    const forcePaid = req.body?.markAsPaid === true;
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
       WHERE id = $1
       LIMIT 1
       FOR UPDATE`,
      [orderId],
    );
    if (!orderResult.rows.length) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Заказ не найден" });
    }
    const order = orderResult.rows[0];
    if (["cancelled", "received", "delivered", "shipped"].includes(order.status)) {
      await client.query("ROLLBACK");
      return res
        .status(400)
        .json({ error: "Этот заказ уже нельзя редактировать" });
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
        return res
          .status(400)
          .json({ error: `Недостаточно товара "${p.name}" на складе` });
      }
    }

    for (const pid of productIds) {
      const prevQty = oldMap.get(pid)?.quantity || 0;
      const nextQty = newMap.get(pid) || 0;
      const delta = nextQty - prevQty;
      if (delta > 0) {
        await client.query(
          "UPDATE products SET quantity = quantity - $1 WHERE id = $2",
          [delta, pid],
        );
      } else if (delta < 0) {
        await client.query(
          "UPDATE products SET quantity = quantity + $1 WHERE id = $2",
          [-delta, pid],
        );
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
    // При росте суммы снимаем признак полной оплаты, пока не будет доплата.
    const nextStatus = forcePaid ? "paid" : extraCharge > 0 ? "reserved" : order.status;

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
      message: "Заказ обновлён администратором",
      extraCharge,
      refundAmount,
      order: updatedOrder.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Ошибка при редактировании заказа админом:", error);
    return res.status(500).json({ error: "Ошибка сервера" });
  } finally {
    client.release();
  }
};

const uploadProductImages = async (req, res) => {
  try {
    const productId = req.params.id;
    const files = req.files;

    if (!files || files.length === 0) {
      return res.status(400).json({ error: "Нет файлов для загрузки" });
    }

    // Проверяем, есть ли уже главные изображения
    const existingMain = await pool.query(
      "SELECT id FROM product_images WHERE product_id = $1 AND is_main = true",
      [productId],
    );

    const images = [];

    for (const file of files) {
      const imageUrl = `/uploads/${file.filename}`;

      // Если это первое изображение И нет других главных - делаем его главным
      const isMain = images.length === 0 && existingMain.rows.length === 0;

      const result = await pool.query(
        `INSERT INTO product_images (product_id, image_url, is_main) 
         VALUES ($1, $2, $3) 
         RETURNING *`,
        [productId, imageUrl, isMain],
      );

      images.push(result.rows[0]);
    }

    res.json({
      message: "Изображения загружены",
      images: images,
    });
  } catch (error) {
    console.error("Ошибка при загрузке изображений:", error);
    res.status(500).json({ error: "Ошибка сервера" });
  }
};

const getProductForEdit = async (req, res) => {
  try {
    const { id } = req.params;

    const product = await pool.query("SELECT * FROM products WHERE id = $1", [
      id,
    ]);
    const images = await pool.query(
      "SELECT id, image_url, is_main FROM product_images WHERE product_id = $1 ORDER BY is_main DESC, id ASC",
      [id],
    );

    res.json({
      ...product.rows[0],
      images: images.rows,
    });
  } catch (error) {
    res.status(500).json({ error: "Ошибка загрузки товара" });
  }
};

const deleteProductImage = async (req, res) => {
  try {
    const { imageId } = req.params;
    console.log("🗑️ Удаляем изображение ID:", imageId);

    // Получаем информацию об изображении
    const imageResult = await pool.query(
      "SELECT * FROM product_images WHERE id = $1",
      [imageId],
    );

    if (imageResult.rows.length === 0) {
      return res.status(404).json({ error: "Изображение не найдено" });
    }

    const image = imageResult.rows[0];

    if (image.image_url) {
      const filename = path.basename(image.image_url);
      const filePath = path.join(__dirname, "../uploads", filename);

      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
        console.log("✅ Файл удален:", filePath);
      }
    }

    // Удаляем из базы данных
    await pool.query("DELETE FROM product_images WHERE id = $1", [imageId]);

    // Если это было главное изображение, назначаем новое главное
    if (image.is_main) {
      // Находим следующее изображение
      const nextImage = await pool.query(
        "SELECT id FROM product_images WHERE product_id = $1 ORDER BY id LIMIT 1",
        [image.product_id],
      );

      if (nextImage.rows.length > 0) {
        await pool.query(
          "UPDATE product_images SET is_main = true WHERE id = $1",
          [nextImage.rows[0].id],
        );
        console.log("✅ Новое главное изображение:", nextImage.rows[0].id);
      }
    }

    res.json({ message: "Изображение удалено" });
  } catch (error) {
    console.error("❌ Ошибка при удалении изображения:", error);
    res.status(500).json({ error: error.message });
  }
};

const setMainImage = async (req, res) => {
  try {
    const { imageId } = req.params;

    // Получаем product_id
    const image = await pool.query(
      "SELECT product_id FROM product_images WHERE id = $1",
      [imageId],
    );

    if (image.rows.length === 0) {
      return res.status(404).json({ error: "Изображение не найдено" });
    }

    const productId = image.rows[0].product_id;

    // Сбрасываем главное у всех
    await pool.query(
      "UPDATE product_images SET is_main = false WHERE product_id = $1",
      [productId],
    );

    await pool.query("UPDATE product_images SET is_main = true WHERE id = $1", [
      imageId,
    ]);

    res.json({ message: "Главное изображение обновлено" });
  } catch (error) {
    console.error("Ошибка при установке главного изображения:", error);
    res.status(500).json({ error: "Ошибка сервера" });
  }
};

module.exports = {
  getStats,
  createProduct,
  updateProduct,
  deleteProduct,
  getOrders,
  updateOrderStatus,
  editOrder,
  uploadProductImages,
  deleteProductImage,
  deleteProduct,
  hardDeleteProduct,
  restoreProduct,
  getProductForEdit,
  setMainImage,
};
