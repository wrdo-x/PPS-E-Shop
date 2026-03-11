import React, { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useDropzone } from "react-dropzone";
import Layout from "../../components/layout/Layout";
import { getImageUrl, handleImageError } from "../../utils/imageHelper";
import useSubmitProtection from "../../hooks/useSubmitProtection";
import styles from "./Admin.module.css";

const EditProductPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [existingImages, setExistingImages] = useState([]);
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
    specifications: "{}",
  });

  useEffect(() => {
    fetchProduct();
    fetchCategories();
    fetchBrands();
  }, [id]);

  const fetchProduct = async () => {
    try {
      const token = localStorage.getItem("token");
      const response = await fetch(
        `http://localhost:5000/api/admin/products/${id}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      const data = await response.json();

      setFormData({
        name: data.name || "",
        slug: data.slug || "",
        description: data.description || "",
        price: data.price || "",
        old_price: data.old_price || "",
        quantity: data.quantity || "",
        category_id: data.category_id || "",
        brand_id: data.brand_id || "",
        specifications: JSON.stringify(data.specifications, null, 2) || "{}",
      });

      setExistingImages(data.images || []);
    } catch (err) {
      setError("Ошибка загрузки товара");
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const response = await fetch("http://localhost:5000/api/categories");
      const data = await response.json();
      setCategories(data || []);
    } catch (err) {
      console.error("Ошибка загрузки категорий:", err);
    }
  };

  const fetchBrands = async () => {
    try {
      const response = await fetch("http://localhost:5000/api/brands");
      const data = await response.json();
      setBrands(data || []);
    } catch (err) {
      console.error("Ошибка загрузки брендов:", err);
    }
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

  const removeExistingImage = async (imageId) => {
    if (!window.confirm("Удалить изображение?")) return;

    try {
      const token = localStorage.getItem("token");
      await fetch(
        `http://localhost:5000/api/admin/products/images/${imageId}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      setExistingImages((prev) => prev.filter((img) => img.id !== imageId));
    } catch (err) {
      setError("Ошибка при удалении");
    }
  };

  const setMainImage = async (imageId) => {
    try {
      const token = localStorage.getItem("token");
      await fetch(
        `http://localhost:5000/api/admin/products/images/${imageId}/set-main`,
        {
          method: "PUT",
          headers: { Authorization: `Bearer ${token}` },
        },
      );

      setExistingImages((prev) =>
        prev.map((img) => ({
          ...img,
          is_main: img.id === imageId,
        })),
      );
    } catch (err) {
      setError("Ошибка при установке главного изображения");
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const saveProduct = async () => {
    const token = localStorage.getItem("token");

    const response = await fetch(
      `http://localhost:5000/api/admin/products/${id}`,
      {
        method: "PUT",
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
      },
    );

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Ошибка при сохранении");
    }

    if (files.length > 0) {
      const imageFormData = new FormData();
      files.forEach((file) => imageFormData.append("images", file));

      const imageResponse = await fetch(
        `http://localhost:5000/api/admin/products/${id}/images`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: imageFormData,
        },
      );

      const imageData = await imageResponse.json();
      if (!imageResponse.ok) {
        throw new Error(imageData.error || "Ошибка при загрузке изображений");
      }

      setFiles([]);
    }

    setSuccess("✅ Товар обновлен");
    setTimeout(() => navigate("/admin/products"), 2000);
  };

  const { isSubmitting, execute } = useSubmitProtection(saveProduct);

  const onSubmit = async (e) => {
    e.preventDefault();
    try {
      await execute();
    } catch (err) {}
  };
  if (loading)
    return (
      <Layout>
        <div className={styles.loading}>Загрузка...</div>
      </Layout>
    );

  return (
    <Layout>
      <div className={styles.adminContainer}>
        <h1 className={styles.adminTitle}>Редактирование товара #{id}</h1>

        {error && <div className={styles.error}>{error}</div>}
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
                  maxLength="50"
                />
              </div>

              <div className={styles.formGroup}>
                <label htmlFor="slug">URL-адрес (slug) *</label>
                <input
                  type="text"
                  id="slug"
                  name="slug"
                  value={formData.slug}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className={styles.formGroup}>
                <label htmlFor="description">Описание товара</label>
                <textarea
                  id="description"
                  name="description"
                  value={formData.description}
                  onChange={handleChange}
                  rows="4"
                />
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
                    max="9999999"
                    maxLength="10"
                    step="0.01"
                  />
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
                    max="9999999"
                    maxLength="10"
                    step="0.01"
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
                  max="9999999"
                  maxLength="10"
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
                <small>Введите валидный JSON объект</small>
              </div>
            </div>
          </div>

          {/* Существующие изображения */}
          {existingImages.length > 0 && (
            <div className={styles.fullWidthSection}>
              <h3 className={styles.sectionTitle}>Существующие изображения</h3>
              <div className={styles.imageGrid}>
                {existingImages.map((image) => (
                  <div key={image.id} className={styles.imagePreviewItem}>
                    <img
                      src={getImageUrl(image.image_url)}
                      alt=""
                      className={styles.imagePreview}
                      onError={handleImageError}
                    />
                    {image.is_main && (
                      <span className={styles.mainBadge}>Главное</span>
                    )}
                    <div className={styles.imageActions}>
                      {!image.is_main && (
                        <button
                          type="button"
                          className={styles.setMainBtn}
                          onClick={() => setMainImage(image.id)}
                        >
                          ⭐
                        </button>
                      )}
                      <button
                        type="button"
                        className={styles.deleteImageBtn}
                        onClick={() => removeExistingImage(image.id)}
                      >
                        🗑️
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Загрузка новых изображений */}
          <div className={styles.fullWidthSection}>
            <h3 className={styles.sectionTitle}>Добавить новые изображения</h3>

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
                  </div>
                ))}
              </div>
            )}
          </div>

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
              {isSubmitting ? "Сохранение..." : "Сохранить изменения"}
            </button>
          </div>
        </form>
      </div>
    </Layout>
  );
};

export default EditProductPage;
