import React, { useEffect, useState } from "react";
import toast from "../features/toast/toast";
import { useNavigate, Link } from "react-router-dom";
import Layout from "../components/layout/Layout";
import api from "../services/api";
import styles from "./AuthPage.module.css";
import { getAccessToken, setAuthSession } from "../utils/authStorage";
import { store } from "../app/store";
import { hydrateFavorites } from "../features/favorites/FavoritesBootstrap";
import {
  formatRuPhonePretty,
  isValidName,
  isValidRuPhone,
  normalizeRuPhoneToE164,
} from "../utils/profileValidation";

const RegisterPage = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    first_name: "",
    last_name: "",
    phone: "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const token = getAccessToken();
    if (!token) return;

    const user = JSON.parse(localStorage.getItem("user") || "{}");
    navigate(user?.role === "admin" ? "/admin" : "/profile", { replace: true });
  }, [navigate]);

  const handleChange = (e) => {
    setFieldErrors((prev) => ({ ...prev, [e.target.name]: "" }));
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handlePhoneChange = (e) => {
    setFieldErrors((prev) => ({ ...prev, phone: "" }));
    setFormData((prev) => ({
      ...prev,
      phone: (() => {
        const formatted = formatRuPhonePretty(e.target.value);
        return formatted && formatted.startsWith("+7") ? formatted : "+7";
      })(),
    }));
  };

  const handlePhoneKeyDown = (e) => {
    if (e.key !== "Backspace") return;
    const input = e.currentTarget;
    const value = input.value || "";
    const start = input.selectionStart ?? 0;
    const end = input.selectionEnd ?? 0;

    if (start !== end) return;
    if (end !== value.length) return;
    if (/\d$/.test(value)) return;

    e.preventDefault();

    const digits = value.replace(/\D/g, ""); // 7XXXXXXXXXX
    if (!digits || digits.length <= 1) {
      setFormData((p) => ({ ...p, phone: "+7" }));
      return;
    }
    const nextDigits = digits.slice(0, -1);
    setFormData((p) => ({
      ...p,
      phone: formatRuPhonePretty(`+${nextDigits}`) || "+7",
    }));
  };

  const validate = () => {
    const next = {};

    if (!isValidName(formData.first_name)) {
      next.first_name = "Имя: только буквы, пробел или дефис";
    }
    if (!isValidName(formData.last_name)) {
      next.last_name = "Фамилия: только буквы, пробел или дефис";
    }

    if (formData.phone && !isValidRuPhone(formData.phone)) {
      next.phone = "Телефон: формат +7 (999) 999-99-99";
    }

    setFieldErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);

    try {
      const data = await api.post("/auth/register", {
        ...formData,
        first_name: formData.first_name.trim(),
        last_name: formData.last_name.trim(),
        phone: formData.phone ? normalizeRuPhoneToE164(formData.phone) : null,
      });

      setAuthSession({
        accessToken: data.accessToken || data.token,
        refreshToken: data.refreshToken,
        user: data.user,
      });
      await hydrateFavorites(store.dispatch);

      navigate("/profile");
    } catch (err) {
      if (err?.payload?.errors && Array.isArray(err.payload.errors)) {
        toast.error(err.payload.errors[0]?.msg || err.message);
      } else {
        toast.error(err.message);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout>
      <div className={styles.authContainer}>
        <div className={styles.authCard}>
          <h1 className={styles.authTitle}>Регистрация</h1>

          
          <form onSubmit={handleSubmit} className={styles.authForm}>
            <div className={styles.formGroup}>
              <label htmlFor="first_name">Имя *</label>
              <input
                type="text"
                id="first_name"
                name="first_name"
                value={formData.first_name}
                onChange={handleChange}
                required
                placeholder="Иван"
              />
              {fieldErrors.first_name && (
                <small className={styles.error}>{fieldErrors.first_name}</small>
              )}
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="last_name">Фамилия *</label>
              <input
                type="text"
                id="last_name"
                name="last_name"
                value={formData.last_name}
                onChange={handleChange}
                required
                placeholder="Петров"
              />
              {fieldErrors.last_name && (
                <small className={styles.error}>{fieldErrors.last_name}</small>
              )}
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="email">Email *</label>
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
              <label htmlFor="password">Пароль *</label>
              <input
                type="password"
                id="password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                required
                placeholder="Минимум 6 символов"
                minLength="6"
              />
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="phone">Телефон</label>
              <input
                type="tel"
                id="phone"
                name="phone"
                value={formData.phone}
                onChange={handlePhoneChange}
                onKeyDown={handlePhoneKeyDown}
                placeholder="+7 (999) 999-99-99"
                maxLength={18}
                inputMode="tel"
              />
              {fieldErrors.phone && (
                <small className={styles.error}>{fieldErrors.phone}</small>
              )}
            </div>

            <button
              type="submit"
              className={styles.submitButton}
              disabled={loading}
            >
              {loading ? "Регистрация..." : "Зарегистрироваться"}
            </button>
          </form>

          <p className={styles.authLink}>
            Уже есть аккаунт? <Link to="/login">Войти</Link>
          </p>
        </div>
      </div>
    </Layout>
  );
};

export default RegisterPage;
