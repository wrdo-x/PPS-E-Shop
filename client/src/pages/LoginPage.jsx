import React, { useEffect, useState } from "react";
import toast from "../features/toast/toast";
import { useNavigate, Link, useLocation } from "react-router-dom";
import Layout from "../components/layout/Layout";
import api from "../services/api";
import styles from "./AuthPage.module.css";
import {
  getAccessToken,
  setAuthSession,
} from "../utils/authStorage";
import { store } from "../app/store";
import { hydrateFavorites } from "../features/favorites/FavoritesBootstrap";

const LoginPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const token = getAccessToken();
    if (!token) return;

    const user = JSON.parse(localStorage.getItem("user") || "{}");
    navigate(user?.role === "admin" ? "/admin" : "/profile", { replace: true });
  }, [navigate]);

  useEffect(() => {
    if (location.state?.message) {
      toast.info(location.state.message);
    }
  }, [location.state?.message]);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const data = await api.post("/auth/login", formData);
      setAuthSession({
        accessToken: data.accessToken || data.token,
        refreshToken: data.refreshToken,
        user: data.user,
      });
      await hydrateFavorites(store.dispatch);

      // Перенаправляем в зависимости от роли
      if (data.user.role === "admin") {
        navigate(location.state?.from || "/admin");
      } else {
        navigate(location.state?.from || "/profile");
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout>
      <div className={styles.authContainer}>
        <div className={styles.authCard}>
          <h1 className={styles.authTitle}>Вход в аккаунт</h1>
          <form onSubmit={handleSubmit} className={styles.authForm}>
            <div className={styles.formGroup}>
              <label htmlFor="email">Email</label>
              <input
                type="email"
                id="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                required
                placeholder="your@email.com"
              />
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="password">Пароль</label>
              <input
                type="password"
                id="password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                required
                placeholder="••••••••"
              />
            </div>

            <button
              type="submit"
              className={styles.submitButton}
              disabled={loading}
            >
              {loading ? "Вход..." : "Войти"}
            </button>
          </form>

          <p className={styles.authLink}>
            Нет аккаунта? <Link to="/register">Зарегистрироваться</Link>
          </p>
        </div>
      </div>
    </Layout>
  );
};

export default LoginPage;
