import { addToast, removeToast } from "./toastSlice";

let dispatchRef = null;

export function initToast(dispatch) {
  dispatchRef = dispatch;
}

function show(type, message, duration = 4200) {
  if (!dispatchRef || !message) return;
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  dispatchRef(addToast({ id, type, message: String(message) }));
  window.setTimeout(() => {
    dispatchRef?.(removeToast(id));
  }, duration);
}

export const toast = {
  success: (message, duration) => show("success", message, duration),
  error: (message, duration) => show("error", message, duration),
  info: (message, duration) => show("info", message, duration),
};

export default toast;
