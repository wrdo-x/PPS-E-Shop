import {
  clearAuthSession,
  getAccessToken,
  getRefreshToken,
  setAuthSession,
} from "../utils/authStorage";

const DEFAULT_API_ORIGIN = "http://localhost:5000";
const API_ORIGIN = process.env.REACT_APP_API_URL || DEFAULT_API_ORIGIN;
const API_BASE_URL = `${API_ORIGIN.replace(/\/$/, "")}/api`;

function buildQuery(params) {
  if (!params) return "";
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v === undefined || v === null || v === "") return;
    sp.append(k, String(v));
  });
  const qs = sp.toString();
  return qs ? `?${qs}` : "";
}

class ApiService {
  refreshingPromise = null;

  async refreshAccessToken() {
    if (this.refreshingPromise) return this.refreshingPromise;
    const refreshToken = getRefreshToken();
    if (!refreshToken) throw new Error("Сессия истекла. Войдите снова.");

    this.refreshingPromise = fetch(`${API_BASE_URL}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    })
      .then(async (resp) => {
        const payload = await resp.json().catch(() => ({}));
        if (!resp.ok) {
          throw new Error(payload?.error || "Не удалось обновить сессию");
        }
        setAuthSession({
          accessToken: payload.accessToken || payload.token,
          refreshToken: payload.refreshToken,
        });
        return payload.accessToken || payload.token;
      })
      .finally(() => {
        this.refreshingPromise = null;
      });

    return this.refreshingPromise;
  }

  async request(endpoint, options = {}) {
    const token = getAccessToken();

    const headers = new Headers(options.headers || {});
    if (!headers.has("Authorization") && token) {
      headers.set("Authorization", `Bearer ${token}`);
    }

    const isFormData =
      typeof FormData !== "undefined" && options.body instanceof FormData;
    if (!headers.has("Content-Type") && !isFormData) {
      headers.set("Content-Type", "application/json");
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });

    const contentType = response.headers.get("content-type") || "";
    const isJson = contentType.includes("application/json");
    const payload = isJson ? await response.json() : await response.text();

    if (!response.ok) {
      const shouldTryRefresh =
        !options._retry &&
        (response.status === 401 || response.status === 403) &&
        !String(endpoint).startsWith("/auth/refresh");

      if (shouldTryRefresh && getRefreshToken()) {
        try {
          await this.refreshAccessToken();
          return this.request(endpoint, { ...options, _retry: true });
        } catch {
          clearAuthSession();
        }
      }

      const validationMsg =
        payload &&
        payload.errors &&
        Array.isArray(payload.errors) &&
        payload.errors[0] &&
        payload.errors[0].msg;
      const message =
        validationMsg ||
        (payload && payload.error) ||
        (payload && payload.message) ||
        (typeof payload === "string" && payload) ||
        `HTTP error ${response.status}`;
      const err = new Error(message);
      err.status = response.status;
      err.payload = payload;
      throw err;
    }

    return payload;
  }

  get(endpoint, { params, ...options } = {}) {
    return this.request(`${endpoint}${buildQuery(params)}`, {
      method: "GET",
      ...options,
    });
  }

  post(endpoint, body, options = {}) {
    return this.request(endpoint, {
      method: "POST",
      body: body instanceof FormData ? body : JSON.stringify(body ?? {}),
      ...options,
    });
  }

  put(endpoint, body, options = {}) {
    return this.request(endpoint, {
      method: "PUT",
      body: body instanceof FormData ? body : JSON.stringify(body ?? {}),
      ...options,
    });
  }

  delete(endpoint, options = {}) {
    return this.request(endpoint, { method: "DELETE", ...options });
  }

  // Товары
  getProducts(params = {}) {
    return this.get("/products", { params });
  }
  getFeaturedProducts() {
    return this.get("/products/featured");
  }
  searchProducts(query) {
    return this.get("/products/search", { params: { q: query } });
  }
  getProductById(id) {
    return this.get(`/products/${id}`);
  }
  getProductReviews(id) {
    return this.get(`/products/${id}/reviews`);
  }
  addProductReview(id, payload) {
    return this.post(`/products/${id}/reviews`, payload);
  }
  updateProductReview(id, reviewId, payload) {
    return this.put(`/products/${id}/reviews/${reviewId}`, payload);
  }
  deleteProductReview(id, reviewId) {
    if (id === undefined || id === null || String(id).trim() === "") {
      return this.delete(`/products/reviews/${reviewId}`);
    }
    return this.delete(`/products/${id}/reviews/${reviewId}`);
  }
  setProductReviewReaction(id, reviewId, reaction) {
    return this.put(`/products/${id}/reviews/${reviewId}/reaction`, { reaction });
  }

  createYooPayment(payload) {
    return this.post("/payments/create", payload);
  }
  createOrderTopupPayment(orderId, payload) {
    return this.post(`/payments/orders/${orderId}/topup`, payload);
  }

  getOrderPaymentStatus(orderNumber) {
    return this.get(`/payments/status/${encodeURIComponent(orderNumber)}`);
  }

  cancelOwnOrder(orderId) {
    return this.put(`/auth/orders/${orderId}/cancel`, {});
  }

  editOwnOrder(orderId, payload) {
    return this.put(`/auth/orders/${orderId}/edit`, payload);
  }

  getAdminOrders(params = {}) {
    return this.get("/admin/orders", { params });
  }

  updateAdminOrderStatus(orderId, status) {
    return this.put(`/admin/orders/${orderId}/status`, { status });
  }
  editAdminOrder(orderId, payload) {
    return this.put(`/admin/orders/${orderId}/edit`, payload);
  }

  getHeroSlides() {
    return this.get("/hero/slides");
  }

  getAdminHeroSlides() {
    return this.get("/admin/hero/slides");
  }

  addAdminHeroSlide(formData) {
    return this.post("/admin/hero/slides", formData);
  }

  deleteAdminHeroSlide(id) {
    return this.delete(`/admin/hero/slides/${id}`);
  }

  getAdminPromotions() {
    return this.get("/admin/promotions");
  }

  createAdminPromotion(payload) {
    return this.post("/admin/promotions", payload);
  }

  cancelAdminPromotion(id) {
    return this.delete(`/admin/promotions/${id}`);
  }

  getFavoriteIds() {
    return this.get("/auth/favorites/ids");
  }

  getFavorites() {
    return this.get("/auth/favorites");
  }

  toggleFavorite(productId) {
    return this.post(`/auth/favorites/${productId}/toggle`, {});
  }
}

export { API_ORIGIN, API_BASE_URL };
const api = new ApiService();
export default api;
