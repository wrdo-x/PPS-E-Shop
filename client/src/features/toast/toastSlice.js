import { createSlice } from "@reduxjs/toolkit";

const MAX_TOASTS = 5;

const toastSlice = createSlice({
  name: "toast",
  initialState: {
    items: [],
  },
  reducers: {
    addToast: (state, action) => {
      state.items.push(action.payload);
      if (state.items.length > MAX_TOASTS) {
        state.items.splice(0, state.items.length - MAX_TOASTS);
      }
    },
    removeToast: (state, action) => {
      state.items = state.items.filter((t) => t.id !== action.payload);
    },
    clearToasts: (state) => {
      state.items = [];
    },
  },
});

export const { addToast, removeToast, clearToasts } = toastSlice.actions;
export default toastSlice.reducer;
