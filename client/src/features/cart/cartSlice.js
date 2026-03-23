import { createSlice } from "@reduxjs/toolkit";

const initialState = {
  items: [],
  totalQuantity: 0,
  totalAmount: 0,
};

function recalcTotals(state) {
  let qty = 0;
  let amount = 0;
  for (const item of state.items) {
    const q = Number(item.quantity || 0);
    const p = Number(item.price || 0);
    qty += q;
    amount += p * q;
  }
  state.totalQuantity = qty;
  state.totalAmount = amount;
}

function getMaxQty(item) {
  const max = item && item.availableQuantity;
  return typeof max === "number" && Number.isFinite(max) ? max : null;
}

export const cartSlice = createSlice({
  name: "cart",
  initialState,
  reducers: {
    addToCart: (state, action) => {
      const payload = action.payload;
      const addQty = Math.max(1, Number(payload?.quantity || 1));
      const existingItem = state.items.find(
        (item) => item.id === payload.id,
      );

      if (existingItem) {
        if (typeof payload.availableQuantity === "number") {
          existingItem.availableQuantity = payload.availableQuantity;
        }
        const max = getMaxQty(existingItem);
        const nextQty = existingItem.quantity + addQty;
        existingItem.quantity = max === null ? nextQty : Math.min(nextQty, max);
      } else {
        const max =
          typeof payload.availableQuantity === "number"
            ? payload.availableQuantity
            : null;
        const initialQty = max === null ? addQty : Math.min(addQty, max);
        state.items.push({ ...payload, quantity: initialQty });
      }

      recalcTotals(state);
    },
    removeFromCart: (state, action) => {
      const itemIndex = state.items.findIndex(
        (item) => item.id === action.payload,
      );

      if (itemIndex !== -1) {
        state.items.splice(itemIndex, 1);
        recalcTotals(state);
      }
    },
    incrementItem: (state, action) => {
      const item = state.items.find((i) => i.id === action.payload);
      if (!item) return;
      const max = getMaxQty(item);
      if (max !== null && item.quantity >= max) return;
      item.quantity += 1;
      recalcTotals(state);
    },
    decrementItem: (state, action) => {
      const item = state.items.find((i) => i.id === action.payload);
      if (!item) return;
      item.quantity -= 1;
      if (item.quantity <= 0) {
        state.items = state.items.filter((i) => i.id !== action.payload);
      }
      recalcTotals(state);
    },
    setItemQuantity: (state, action) => {
      const { id, quantity } = action.payload || {};
      const item = state.items.find((i) => i.id === id);
      if (!item) return;
      const q = Number(quantity);
      if (!Number.isFinite(q)) return;
      if (q <= 0) {
        state.items = state.items.filter((i) => i.id !== id);
      } else {
        const max = getMaxQty(item);
        const next = Math.floor(q);
        item.quantity = max === null ? next : Math.min(next, max);
      }
      recalcTotals(state);
    },
    clearCart: (state) => {
      state.items = [];
      state.totalQuantity = 0;
      state.totalAmount = 0;
    },
    hydrateCart: (state, action) => {
      const next = action.payload;
      if (!next || !Array.isArray(next.items)) return;
      state.items = next.items;
      recalcTotals(state);
    },
    /**
     * Обновляет availableQuantity и подрезает quantity по ответу /products/validate-stock
     * @param {{ stockById: Record<number, number> }} action.payload
     */
    applyStockFromServer: (state, action) => {
      const { stockById } = action.payload || {};
      if (!stockById || typeof stockById !== "object") return;
      for (const item of state.items) {
        const av = stockById[item.id];
        if (typeof av === "number" && Number.isFinite(av)) {
          item.availableQuantity = av;
          if (item.quantity > av) {
            item.quantity = Math.max(0, av);
          }
        }
      }
      state.items = state.items.filter((i) => i.quantity > 0);
      recalcTotals(state);
    },
  },
});

export const {
  addToCart,
  removeFromCart,
  incrementItem,
  decrementItem,
  setItemQuantity,
  clearCart,
  hydrateCart,
  applyStockFromServer,
} = cartSlice.actions;
export default cartSlice.reducer;
