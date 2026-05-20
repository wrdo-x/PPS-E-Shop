import { createSlice } from "@reduxjs/toolkit";

const initialState = {
  ids: [],
};

export const favoritesSlice = createSlice({
  name: "favorites",
  initialState,
  reducers: {
    setFavoriteIds: (state, action) => {
      const ids = Array.isArray(action.payload) ? action.payload : [];
      state.ids = [...new Set(ids.map((id) => Number(id)).filter((id) => id > 0))];
    },
    addFavoriteId: (state, action) => {
      const id = Number(action.payload);
      if (!Number.isFinite(id) || id <= 0) return;
      if (!state.ids.includes(id)) state.ids.push(id);
    },
    removeFavoriteId: (state, action) => {
      const id = Number(action.payload);
      state.ids = state.ids.filter((x) => x !== id);
    },
    clearFavorites: (state) => {
      state.ids = [];
    },
  },
});

export const {
  setFavoriteIds,
  addFavoriteId,
  removeFavoriteId,
  clearFavorites,
} = favoritesSlice.actions;

export const selectIsFavorite = (productId) => (state) =>
  state.favorites.ids.includes(Number(productId));

export default favoritesSlice.reducer;
