import { useState, useEffect } from "react";
import api from "../services/api";
import toast from "../features/toast/toast";

const useProducts = (params = {}) => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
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
      } catch (err) {
        toast.error(err.message || "Ошибка при загрузке товаров");
      } finally {
        setLoading(false);
      }
    };

    fetchProducts();
  }, [JSON.stringify(params)]);

  return { products, loading, error: null, pagination };
};

export default useProducts;
