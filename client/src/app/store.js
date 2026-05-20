import { configureStore } from "@reduxjs/toolkit";
import cartReducer, { hydrateCart } from "../features/cart/cartSlice";
import favoritesReducer from "../features/favorites/favoritesSlice";
import toastReducer from "../features/toast/toastSlice";

function loadCartFromStorage() {
  try {
    const raw = localStorage.getItem("cart");
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && Array.isArray(parsed.items) ? parsed : null;
  } catch {
    return null;
  }
}

export const store = configureStore({
  reducer: {
    cart: cartReducer,
    favorites: favoritesReducer,
    toast: toastReducer,
  },
});

const persisted = loadCartFromStorage();
if (persisted) {
  store.dispatch(hydrateCart(persisted));
}

store.subscribe(() => {
  try {
    const state = store.getState();
    localStorage.setItem(
      "cart",
      JSON.stringify({
        items: state.cart.items,
      }),
    );
  } catch {
    // ignore storage errors
  }
});

