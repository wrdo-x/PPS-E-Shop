import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import AdminLayout from "../../components/admin/AdminLayout";
import api from "../../services/api";
import styles from "./Admin.module.css";

const HeroAdminPage = () => {
  const navigate = useNavigate();
  const [slides, setSlides] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: "",
    subtitle: "",
    description: "",
    link: "/catalog",
    color: "#0f172a",
    image: null,
  });

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await api.getAdminHeroSlides();
      setSlides(Array.isArray(data?.customSlides) ? data.customSlides : []);
    } catch (e) {
      setError(e.message || "Не удалось загрузить слайды");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const user = JSON.parse(localStorage.getItem("user") || "{}");
    if (user?.role !== "admin") {
      navigate("/");
      return;
    }
    load();
  }, [navigate]);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.image) {
      setError("Выберите изображение");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("image", form.image);
      fd.append("title", form.title);
      fd.append("subtitle", form.subtitle);
      fd.append("description", form.description);
      fd.append("link", form.link);
      fd.append("color", form.color);
      await api.addAdminHeroSlide(fd);
      setForm({
        title: "",
        subtitle: "",
        description: "",
        link: "/catalog",
        color: "#0f172a",
        image: null,
      });
      await load();
    } catch (e2) {
      setError(e2.message || "Не удалось добавить слайд");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id) => {
    if (!window.confirm("Удалить слайд?")) return;
    setError("");
    try {
      await api.deleteAdminHeroSlide(id);
      await load();
    } catch (e) {
      setError(e.message || "Не удалось удалить слайд");
    }
  };

  return (
    <AdminLayout>
      <h1 className={styles.adminTitle}>HeroBanner</h1>
      {error && <div className={styles.error}>{error}</div>}
      <div className={styles.adminSection}>
        <h2 className={styles.sectionTitle}>Добавить слайд</h2>
        <form className={styles.heroForm} onSubmit={submit}>
          <input
            placeholder="Заголовок"
            value={form.title}
            onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
          />
          <input
            placeholder="Подзаголовок"
            value={form.subtitle}
            onChange={(e) => setForm((p) => ({ ...p, subtitle: e.target.value }))}
          />
          <input
            placeholder="Описание"
            value={form.description}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
          />
          <input
            placeholder="/catalog"
            value={form.link}
            onChange={(e) => setForm((p) => ({ ...p, link: e.target.value }))}
          />
          <input
            type="color"
            value={form.color}
            onChange={(e) => setForm((p) => ({ ...p, color: e.target.value }))}
          />
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setForm((p) => ({ ...p, image: e.target.files?.[0] || null }))}
          />
          <button className={styles.actionButton} type="submit" disabled={saving}>
            {saving ? "Загрузка..." : "Добавить"}
          </button>
        </form>
      </div>

      <div className={styles.adminSection}>
        <h2 className={styles.sectionTitle}>Кастомные слайды</h2>
        {loading ? (
          <div className={styles.loading}>Загрузка...</div>
        ) : (
          <div className={styles.tableScroll}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Изображение</th>
                  <th>Заголовок</th>
                  <th>Ссылка</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {slides.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <img src={s.image} alt="" className={styles.heroTableImage} />
                    </td>
                    <td>{s.title}</td>
                    <td>{s.link}</td>
                    <td>
                      <button className="btn btn-outline" type="button" onClick={() => remove(s.id)}>
                        Удалить
                      </button>
                    </td>
                  </tr>
                ))}
                {slides.length === 0 && (
                  <tr>
                    <td colSpan={4}>Пока нет кастомных слайдов</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default HeroAdminPage;
