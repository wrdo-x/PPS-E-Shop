import React, { useState, useEffect, useRef } from "react";
import { FaSearch } from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import useDebounce from "../../hooks/useDebounce";
import api from "../../services/api";
import styles from "./SearchBar.module.css";

const SearchBar = ({ onSubmitQuery }) => {
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const debouncedQuery = useDebounce(query, 300);
  const wrapperRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const fetchSuggestions = async () => {
      if (debouncedQuery.length < 2) {
        setSuggestions([]);
        setIsOpen(false);
        return;
      }

      try {
        setLoading(true);
        const data = await api.searchProducts(debouncedQuery);
        setSuggestions(data.products || []);
        setIsOpen(true);
      } catch (error) {
        console.error("Ошибка поиска:", error);
        setSuggestions([]);
      } finally {
        setLoading(false);
      }
    };

    fetchSuggestions();
  }, [debouncedQuery]);

  const handleSearch = (e) => {
    e.preventDefault();
    if (query.trim()) {
      if (typeof onSubmitQuery === "function") {
        onSubmitQuery(query.trim());
        setIsOpen(false);
        return;
      }
      navigate(`/search?q=${encodeURIComponent(query)}`);
      setIsOpen(false);
    }
  };

  const handleSuggestionClick = (product) => {
    navigate(`/product/${product.id}`);
    setIsOpen(false);
    setQuery("");
  };

  return (
    <div className={styles.searchWrapper} ref={wrapperRef}>
      <form onSubmit={handleSearch} className={styles.searchForm}>
        <input
          type="text"
          className={styles.searchInput}
          placeholder="Поиск товаров..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => suggestions.length > 0 && setIsOpen(true)}
        />
        <button type="submit" className={styles.searchButton}>
          <FaSearch />
        </button>
      </form>

      {isOpen && (
        <div className={styles.suggestions}>
          {loading ? (
            <div className={styles.loading}>Загрузка...</div>
          ) : suggestions.length > 0 ? (
            suggestions.map((product) => (
              <div
                key={product.id}
                className={styles.suggestionItem}
                onClick={() => handleSuggestionClick(product)}
              >
                <FaSearch className={styles.suggestionIcon} />
                <div className={styles.suggestionContent}>
                  <span className={styles.suggestionName}>{product.name}</span>
                  <span className={styles.suggestionPrice}>
                    {product.price.toLocaleString()} ₽
                  </span>
                </div>
              </div>
            ))
          ) : debouncedQuery.length >= 2 ? (
            <div className={styles.noResults}>Ничего не найдено</div>
          ) : null}
        </div>
      )}
    </div>
  );
};

export default SearchBar;
