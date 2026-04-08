const crypto = require("crypto");
const { YooCheckout } = require("@a2seven/yoo-checkout");
const pool = require("../config/database");

const shopId = process.env.YOOKASSA_SHOP_ID;
const secretKey = process.env.YOOKASSA_SECRET_KEY;
const clientReturnUrl =
  process.env.CLIENT_RETURN_URL || "http://localhost:3000/checkout";

let checkout = null;
if (shopId && secretKey) {
  checkout = new YooCheckout({ shopId, secretKey });
}

const ONLINE_METHODS = new Set(["card_online"]);

function mapPaymentMethodData(paymentMethod) {
  return { type: "bank_card" };
}

function normalizeItems(items) {
  if (!Array.isArray(items)) return [];
  return items
    .map((item) => ({
      id: Number(item?.id),
      quantity: Math.max(1, Math.floor(Number(item?.quantity) || 1)),
    }))
    .filter((item) => Number.isFinite(item.id) && item.id > 0);
}

async function finalizeSuccessfulOrder({
  client,
  userId,
  paymentMethod,
  items,
  phone,
}) {
  const normalizedItems = normalizeItems(items);
  if (!normalizedItems.length) throw new Error("Корзина пуста");

  const productIds = [...new Set(normalizedItems.map((i) => i.id))];
  const lockedProducts = await client.query(
    `SELECT id, name, price, quantity
     FROM products
     WHERE id = ANY($1::int[]) AND is_active = true
     ORDER BY id
     FOR UPDATE`,
    [productIds],
  );
  const productsById = new Map(lockedProducts.rows.map((row) => [row.id, row]));

  let totalAmount = 0;
  const orderLines = [];
  for (const cartItem of normalizedItems) {
    const product = productsById.get(cartItem.id);
    if (!product) throw new Error(`Товар #${cartItem.id} недоступен`);
    if (Number(product.quantity) < cartItem.quantity) {
      throw new Error(`Недостаточно товара "${product.name}" на складе`);
    }
    const lineTotal = Number(product.price) * cartItem.quantity;
    totalAmount += lineTotal;
    orderLines.push({
      product_id: product.id,
      product_name: product.name,
      price: Number(product.price),
      quantity: cartItem.quantity,
      total: lineTotal,
    });
  }

  const orderNumber = `ORD-${Date.now()}-${crypto.randomInt(1000, 9999)}`;
  const userResult = await client.query(
    "SELECT phone FROM users WHERE id = $1 LIMIT 1",
    [userId],
  );
  const userPhone = userResult.rows[0]?.phone || null;

  const orderResult = await client.query(
    `INSERT INTO orders (user_id, order_number, status, total_amount, payment_method, shipping_address, phone)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id, order_number, status, total_amount`,
    [
      userId,
      orderNumber,
      "paid",
      totalAmount,
      paymentMethod,
      "Самовывоз",
      phone || userPhone,
    ],
  );
  const order = orderResult.rows[0];

  for (const line of orderLines) {
    await client.query(
      `INSERT INTO order_items (order_id, product_id, product_name, price, quantity, total)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        order.id,
        line.product_id,
        line.product_name,
        line.price,
        line.quantity,
        line.total,
      ],
    );
    await client.query(
      "UPDATE products SET quantity = quantity - $1 WHERE id = $2",
      [line.quantity, line.product_id],
    );
  }

  await client.query(
    `DELETE FROM cart_items
     WHERE cart_id IN (SELECT id FROM carts WHERE user_id = $1)`,
    [userId],
  );

  return order;
}

// createOrderDraft раньше использовался для webhook-потока (pending_payment).
// По текущему ТЗ он не нужен, оставлен удалённым для простоты.

async function finalizeReservedOrder({
  client,
  userId,
  paymentMethod,
  items,
  phone,
}) {
  const normalizedItems = normalizeItems(items);
  if (!normalizedItems.length) throw new Error("Корзина пуста");

  const productIds = [...new Set(normalizedItems.map((i) => i.id))];
  const lockedProducts = await client.query(
    `SELECT id, name, price, quantity
     FROM products
     WHERE id = ANY($1::int[]) AND is_active = true
     ORDER BY id
     FOR UPDATE`,
    [productIds],
  );
  const productsById = new Map(lockedProducts.rows.map((row) => [row.id, row]));

  let totalAmount = 0;
  const orderLines = [];
  for (const cartItem of normalizedItems) {
    const product = productsById.get(cartItem.id);
    if (!product) throw new Error(`Товар #${cartItem.id} недоступен`);
    if (Number(product.quantity) < cartItem.quantity) {
      throw new Error(`Недостаточно товара "${product.name}" на складе`);
    }
    const lineTotal = Number(product.price) * cartItem.quantity;
    totalAmount += lineTotal;
    orderLines.push({
      product_id: product.id,
      product_name: product.name,
      price: Number(product.price),
      quantity: cartItem.quantity,
      total: lineTotal,
    });
  }

  const orderNumber = `ORD-${Date.now()}-${crypto.randomInt(1000, 9999)}`;
  const userResult = await client.query(
    "SELECT phone FROM users WHERE id = $1 LIMIT 1",
    [userId],
  );
  const userPhone = userResult.rows[0]?.phone || null;

  const orderResult = await client.query(
    `INSERT INTO orders (user_id, order_number, status, total_amount, payment_method, shipping_address, phone)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id, order_number, status, total_amount`,
    [
      userId,
      orderNumber,
      "reserved",
      totalAmount,
      paymentMethod,
      "Самовывоз",
      phone || userPhone,
    ],
  );
  const order = orderResult.rows[0];

  for (const line of orderLines) {
    await client.query(
      `INSERT INTO order_items (order_id, product_id, product_name, price, quantity, total)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        order.id,
        line.product_id,
        line.product_name,
        line.price,
        line.quantity,
        line.total,
      ],
    );
    await client.query(
      "UPDATE products SET quantity = quantity - $1 WHERE id = $2",
      [line.quantity, line.product_id],
    );
  }

  await client.query(
    `DELETE FROM cart_items
     WHERE cart_id IN (SELECT id FROM carts WHERE user_id = $1)`,
    [userId],
  );

  return order;
}

// finalizePendingOrderByNumber и webhook оставлены для совместимости,
// но в текущем ТЗ онлайн-оплата всегда успешна и заказ сразу становится paid.
async function finalizePendingOrderByNumber(orderNumber) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const orderResult = await client.query(
      `SELECT id, user_id, status
       FROM orders
       WHERE order_number = $1
       LIMIT 1
       FOR UPDATE`,
      [orderNumber],
    );
    if (!orderResult.rows.length) {
      await client.query("ROLLBACK");
      return { ok: false, reason: "not_found" };
    }

    const order = orderResult.rows[0];
    if (order.status === "paid") {
      await client.query("COMMIT");
      return { ok: true, alreadyPaid: true };
    }
    if (order.status === "cancelled") {
      await client.query("COMMIT");
      return { ok: false, reason: "cancelled" };
    }

    const linesResult = await client.query(
      `SELECT product_id, quantity
       FROM order_items
       WHERE order_id = $1
       ORDER BY product_id`,
      [order.id],
    );
    const ids = [...new Set(linesResult.rows.map((r) => r.product_id))];
    if (!ids.length) throw new Error("Заказ не содержит позиций");

    const productsResult = await client.query(
      `SELECT id, name, quantity
       FROM products
       WHERE id = ANY($1::int[])
       ORDER BY id
       FOR UPDATE`,
      [ids],
    );
    const byId = new Map(productsResult.rows.map((r) => [r.id, r]));

    for (const line of linesResult.rows) {
      const p = byId.get(line.product_id);
      if (!p || Number(p.quantity) < Number(line.quantity)) {
        await client.query(
          `UPDATE orders
           SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP
           WHERE id = $1`,
          [order.id],
        );
        await client.query("COMMIT");
        return { ok: false, reason: "out_of_stock" };
      }
    }

    for (const line of linesResult.rows) {
      await client.query(
        "UPDATE products SET quantity = quantity - $1 WHERE id = $2",
        [line.quantity, line.product_id],
      );
    }

    await client.query(
      `DELETE FROM cart_items
       WHERE cart_id IN (SELECT id FROM carts WHERE user_id = $1)`,
      [order.user_id],
    );
    await client.query(
      `UPDATE orders
       SET status = 'paid', updated_at = CURRENT_TIMESTAMP
       WHERE id = $1`,
      [order.id],
    );
    await client.query("COMMIT");
    return { ok: true, alreadyPaid: false };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

const createPayment = async (req, res) => {
  const client = await pool.connect();
  try {
    const userId = req.user?.id;
    const { paymentMethod = "card_online", items, phone } = req.body || {};
    await client.query("BEGIN");

    if (paymentMethod === "on_delivery") {
      const order = await finalizeReservedOrder({
        client,
        userId,
        paymentMethod,
        items,
        phone,
      });
      await client.query("COMMIT");
      return res.json({
        order,
        paymentId: null,
        status: "reserved",
        confirmationUrl: null,
        message: "Заказ зарезервирован",
      });
    }

    if (!checkout) {
      await client.query("ROLLBACK");
      return res.status(500).json({
        error:
          "YooKassa не настроена. Заполните YOOKASSA_SHOP_ID и YOOKASSA_SECRET_KEY",
      });
    }

    // По ТЗ: онлайн-оплата картой — редирект на YooKassa, но статус заказа в БД всегда успешный.
    const order = await finalizeSuccessfulOrder({
      client,
      userId,
      paymentMethod,
      items,
      phone,
    });
    const idempotenceKey = crypto.randomUUID();
    const payment = await checkout.createPayment(
      {
        amount: {
          value: Number(order.total_amount).toFixed(2),
          currency: "RUB",
        },
        payment_method_data: mapPaymentMethodData(paymentMethod),
        confirmation: {
          type: "redirect",
          return_url: `${clientReturnUrl}?order=${encodeURIComponent(order.order_number)}`,
        },
        capture: true,
        description: `Оплата заказа ${order.order_number}`,
        metadata: {
          userId: String(userId),
          orderNumber: order.order_number,
        },
      },
      idempotenceKey,
    );
    await client.query("COMMIT");

    return res.json({
      order,
      paymentId: payment?.id || null,
      status: "succeeded",
      confirmationUrl: payment?.confirmation?.confirmation_url || null,
      message: "Платеж создан",
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("createPayment:", error);
    return res.status(500).json({ error: error.message || "Не удалось создать платеж" });
  } finally {
    client.release();
  }
};

const getOrderPaymentStatus = async (req, res) => {
  try {
    const userId = req.user?.id;
    const { orderNumber } = req.params;
    const result = await pool.query(
      `SELECT id, order_number, status, total_amount, payment_method, created_at
       FROM orders
       WHERE user_id = $1 AND order_number = $2
       LIMIT 1`,
      [userId, orderNumber],
    );
    if (!result.rows.length) {
      return res.status(404).json({ error: "Заказ не найден" });
    }
    return res.json({ order: result.rows[0] });
  } catch (error) {
    console.error("getOrderPaymentStatus:", error);
    return res.status(500).json({ error: "Ошибка сервера" });
  }
};

const webhook = async (req, res) => {
  try {
    const event = req.body?.event;
    const object = req.body?.object;
    const orderNumber = object?.metadata?.orderNumber;
    if (!event || !orderNumber) {
      return res.status(200).json({ ok: true });
    }

    if (checkout && object?.id) {
      const providerPayment = await checkout.getPayment(object.id);
      if (providerPayment?.metadata?.orderNumber !== orderNumber) {
        return res.status(200).json({ ok: true });
      }
    }

    if (event === "payment.succeeded") {
      await finalizePendingOrderByNumber(orderNumber);
    } else if (event === "payment.canceled") {
      await pool.query(
        `UPDATE orders
         SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP
         WHERE order_number = $1 AND status <> 'paid'`,
        [orderNumber],
      );
    }

    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error("paymentWebhook:", error);
    return res.status(200).json({ ok: true });
  }
};

module.exports = {
  createPayment,
  getOrderPaymentStatus,
  webhook,
};
