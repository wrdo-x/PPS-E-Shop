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
  async request(endpoint, options = {}) {
    const token = localStorage.getItem("token");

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
}

export { API_ORIGIN, API_BASE_URL };
const api = new ApiService();
export default api;
