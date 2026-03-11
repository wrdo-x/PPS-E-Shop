// client/src/services/api.js
const API_BASE_URL = "http://localhost:5000/api";

class ApiService {
  // Базовый метод для запросов
  async request(endpoint, options = {}) {
    try {
      const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        headers: {
          "Content-Type": "application/json",
          ...options.headers,
        },
        ...options,
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error("API request failed:", error);
      throw error;
    }
  }

  // Получить товары с фильтрацией
  async getProducts(params = {}) {
    const queryString = new URLSearchParams(params).toString();
    return this.request(`/products?${queryString}`);
  }

  // Получить популярные товары
  async getFeaturedProducts() {
    return this.request("/products/featured");
  }

  // Поиск товаров
  async searchProducts(query) {
    return this.request(`/products/search?q=${encodeURIComponent(query)}`);
  }

  // Получить один товар
  async getProductById(id) {
    return this.request(`/products/${id}`);
  }
}

export default new ApiService();
