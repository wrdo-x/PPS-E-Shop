import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useDropzone } from "react-dropzone";
import Layout from "../../components/layout/Layout";
import { getImageUrl } from "../../utils/imageHelper";
import useSubmitProtection from "../../hooks/useSubmitProtection";
import styles from "./Admin.module.css";

const AddProductPage = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState("");
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [files, setFiles] = useState([]);

  const [formData, setFormData] = useState({
    name: "",
    slug: "",
    description: "",
    price: "",
    old_price: "",
    quantity: "",
    category_id: "",
    brand_id: "",
    specifications:
      '{\n  "cores": "",\n  "threads": "",\n  "base_clock": "",\n  "boost_clock": "",\n  "cache": ""\n}',
  });

  useEffect(() => {
    fetchCategories();
    fetchBrands();
  }, []);

  const fetchCategories = async () => {
    const response = await fetch("http://localhost:5000/api/categories");
    const data = await response.json();
    setCategories(data || []);
  };

  const fetchBrands = async () => {
    const response = await fetch("http://localhost:5000/api/brands");
    const data = await response.json();
    setBrands(data || []);
  };

  const onDrop = (acceptedFiles) => {
    setFiles((prev) => [...prev, ...acceptedFiles]);
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "image/*": [".jpeg", ".jpg", ".png", ".gif", ".webp"] },
    maxSize: 5 * 1024 * 1024,
    multiple: true,
  });

  const removeFile = (index) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => {
      const newData = { ...prev, [name]: value };

      // Автоматически генерируем slug из названия
      if (name === "name") {
        newData.slug = value
          .toLowerCase()
          .replace(/[^\w\s]/g, "")
          .replace(/\s+/g, "-")
          .substring(0, 100);
      }

      return newData;
    });
  };

  const createProduct = async () => {
    const token = localStorage.getItem("token");

    const response = await fetch("http://localhost:5000/api/admin/products", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        ...formData,
        price: parseFloat(formData.price),
        old_price: formData.old_price ? parseFloat(formData.old_price) : null,
        quantity: parseInt(formData.quantity) || 0,
        specifications: formData.specifications
          ? JSON.parse(formData.specifications)
          : {},
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      // Если ошибка 400 - показываем сообщение от сервера
      if (response.status === 400) {
        throw new Error(data.error || "Ошибка при создании товара");
      }
      throw new Error("Ошибка сервера");
    }

    if (files.length > 0) {
      const imageFormData = new FormData();
      files.forEach((file) => imageFormData.append("images", file));

      const imageResponse = await fetch(
        `http://localhost:5000/api/admin/products/${data.id}/images`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: imageFormData,
        },
      );

      if (!imageResponse.ok) {
        throw new Error("Ошибка при загрузке изображений");
      }
    }

    setSuccess("✅ Товар успешно создан!");
    setTimeout(() => navigate("/admin/products"), 2000);
  };

  // Используем хук с переименованием error
  const {
    isSubmitting,
    error: submitError,
    execute,
  } = useSubmitProtection(createProduct);

  const onSubmit = (e) => {
    e.preventDefault();
    execute();
  };

  // Функция для генерации slug вручную
  const generateSlug = () => {
    const slug = formData.name
      .toLowerCase()
      .replace(/[^\w\s]/g, "")
      .replace(/\s+/g, "-")
      .substring(0, 100);

    setFormData((prev) => ({ ...prev, slug }));
  };

  return (
    <Layout>
      <div className={styles.adminContainer}>
        <h1 className={styles.adminTitle}>Добавление товара</h1>

        {/* Показываем ошибки */}
        {submitError && (
          <div className={styles.error}>
            <strong>❌ Ошибка:</strong> {submitError}
          </div>
        )}

        {success && <div className={styles.success}>{success}</div>}

        <form onSubmit={onSubmit} className={styles.productForm}>
          <div className={styles.formGrid}>
            {/* Левая колонка */}
            <div className={styles.formColumn}>
              <h3 className={styles.sectionTitle}>Основная информация</h3>

              <div className={styles.formGroup}>
                <label htmlFor="name">Название товара *</label>
                <input
                  type="text"
                  id="name"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  required
                  maxLength="60"
                  placeholder="Например: AMD Ryzen 7 7800X3D"
                />
                <small className={styles.inputHint}>
                  {formData.name.length}/60 символов
                </small>
              </div>

              <div className={styles.formGroup}>
                <label htmlFor="slug">URL-адрес (slug) *</label>
                <div className={styles.slugInput}>
                  <input
                    type="text"
                    id="slug"
                    name="slug"
                    value={formData.slug}
                    onChange={handleChange}
                    required
                    maxLength="100"
                    placeholder="amd-ryzen-7-7800x3d"
                  />
                  <button
                    type="button"
                    onClick={generateSlug}
                    className={styles.generateSlugBtn}
                    title="Сгенерировать из названия"
                  >
                    🔄
                  </button>
                </div>
                <small className={styles.inputHint}>
                  {formData.slug.length}/100 символов
                </small>
              </div>

              <div className={styles.formGroup}>
                <label htmlFor="description">Описание товара</label>
                <textarea
                  id="description"
                  name="description"
                  value={formData.description}
                  onChange={handleChange}
                  rows="4"
                  placeholder="Подробное описание товара..."
                  maxLength="1000"
                />
                <small className={styles.inputHint}>
                  {formData.description.length}/1000 символов
                </small>
              </div>

              <div className={styles.formRow}>
                <div className={styles.formGroup}>
                  <label htmlFor="price">Цена (₽) *</label>
                  <input
                    type="number"
                    id="price"
                    name="price"
                    value={formData.price}
                    onChange={handleChange}
                    required
                    min="0"
                    max="999999"
                    step="0.01"
                    onKeyDown={(e) => e.key === "-" && e.preventDefault()}
                  />
                  <small className={styles.inputHint}>Максимум 999 999 ₽</small>
                </div>

                <div className={styles.formGroup}>
                  <label htmlFor="old_price">Старая цена (₽)</label>
                  <input
                    type="number"
                    id="old_price"
                    name="old_price"
                    value={formData.old_price}
                    onChange={handleChange}
                    min="0"
                    max="999999"
                    step="0.01"
                    onKeyDown={(e) => e.key === "-" && e.preventDefault()}
                  />
                </div>
              </div>

              <div className={styles.formGroup}>
                <label htmlFor="quantity">Количество на складе *</label>
                <input
                  type="number"
                  id="quantity"
                  name="quantity"
                  value={formData.quantity}
                  onChange={handleChange}
                  required
                  min="0"
                  max="99999"
                />
              </div>
            </div>

            {/* Правая колонка */}
            <div className={styles.formColumn}>
              <h3 className={styles.sectionTitle}>Категория и бренд</h3>

              <div className={styles.formGroup}>
                <label htmlFor="category_id">Категория *</label>
                <select
                  id="category_id"
                  name="category_id"
                  value={formData.category_id}
                  onChange={handleChange}
                  required
                >
                  <option value="">Выберите категорию</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className={styles.formGroup}>
                <label htmlFor="brand_id">Бренд *</label>
                <select
                  id="brand_id"
                  name="brand_id"
                  value={formData.brand_id}
                  onChange={handleChange}
                  required
                >
                  <option value="">Выберите бренд</option>
                  {brands.map((brand) => (
                    <option key={brand.id} value={brand.id}>
                      {brand.name}
                    </option>
                  ))}
                </select>
              </div>

              <h3 className={styles.sectionTitle}>Характеристики (JSON)</h3>
              <div className={styles.formGroup}>
                <textarea
                  id="specifications"
                  name="specifications"
                  value={formData.specifications}
                  onChange={handleChange}
                  rows="12"
                  className={styles.jsonEditor}
                />
                <small className={styles.inputHint}>
                  Введите валидный JSON объект
                </small>
              </div>
            </div>
          </div>

          {/* Загрузка изображений */}
          <div className={styles.fullWidthSection}>
            <h3 className={styles.sectionTitle}>Изображения товара</h3>

            <div
              {...getRootProps()}
              className={`${styles.dropzone} ${isDragActive ? styles.dragActive : ""}`}
            >
              <input {...getInputProps()} />
              <div className={styles.dropzoneContent}>
                <span className={styles.dropzoneIcon}>📸</span>
                {isDragActive ? (
                  <p>Отпустите файлы для загрузки...</p>
                ) : (
                  <>
                    <p className={styles.dropzoneText}>
                      Перетащите изображения сюда или кликните для выбора
                    </p>
                    <p className={styles.dropzoneHint}>
                      JPG, PNG, GIF, WebP (макс. 5MB)
                    </p>
                  </>
                )}
              </div>
            </div>

            {files.length > 0 && (
              <div className={styles.imagePreviewGrid}>
                {files.map((file, index) => (
                  <div key={index} className={styles.imagePreviewItem}>
                    <img
                      src={URL.createObjectURL(file)}
                      alt={`preview-${index}`}
                      className={styles.imagePreview}
                    />
                    <button
                      type="button"
                      className={styles.removeImageBtn}
                      onClick={() => removeFile(index)}
                    >
                      ×
                    </button>
                    <div className={styles.imageFileName}>
                      {file.name.length > 20
                        ? file.name.substring(0, 20) + "..."
                        : file.name}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Кнопки */}
          <div className={styles.formActions}>
            <button
              type="button"
              className={styles.cancelButton}
              onClick={() => navigate("/admin/products")}
              disabled={isSubmitting}
            >
              Отмена
            </button>
            <button
              type="submit"
              className={styles.submitButton}
              disabled={isSubmitting}
            >
              {isSubmitting ? "Создание..." : "Создать товар"}
            </button>
          </div>
        </form>
      </div>
    </Layout>
  );
};

export default AddProductPage;
