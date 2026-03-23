import api from "../../services/api";
import { applyStockFromServer } from "./cartSlice";

/**
 * Запрашивает актуальные остатки в БД и обновляет корзину (availableQuantity, подрезка quantity).
 * @returns {Promise<{ allOk: boolean, items: Array }>}
 */
export async function syncCartStock(dispatch, items) {
  if (!items?.length) {
    return { allOk: true, items: [] };
  }

  const data = await api.post("/products/validate-stock", {
    items: items.map((i) => ({
      id: i.id,
      quantity: i.quantity,
    })),
  });

  const stockById = {};
  for (const row of data.items || []) {
    if (row.id != null && typeof row.available === "number") {
      stockById[row.id] = row.available;
    }
  }

  dispatch(applyStockFromServer({ stockById }));

  return {
    allOk: Boolean(data.allOk),
    items: data.items || [],
  };
}
