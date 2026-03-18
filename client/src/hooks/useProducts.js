import { useState, useEffect } from "react";
import api from "../services/api";

const useProducts = (params = {}) => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [pagination, setPagination] = useState({
    page: 1,
    totalPages: 1,
    totalItems: 0,
  });

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        setLoading(true);
        const data = await api.getProducts(params);
        setProducts(data.products || []);
        setPagination(data.pagination || { page: 1, totalPages: 1, totalItems: 0 });
        setError(null);
      } catch (err) {
        setError(err.message || "Ошибка при загрузке товаров");
      } finally {
        setLoading(false);
      }
    };

    fetchProducts();
  }, [JSON.stringify(params)]);

  return { products, loading, error, pagination };
};

export default useProducts;
