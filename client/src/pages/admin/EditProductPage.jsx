import React, { useMemo, useState, useEffect, useCallback } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useDropzone } from "react-dropzone";
import Layout from "../../components/layout/Layout";
import { getImageUrl, handleImageError } from "../../utils/imageHelper";
import useSubmitProtection from "../../hooks/useSubmitProtection";
import styles from "./Admin.module.css";
import api from "../../services/api";
import CategorySchemaSpecsBlock from "../../components/admin/CategorySchemaSpecsBlock";
import SpecificationsBuilder from "../../components/admin/SpecificationsBuilder";
import {
  parseSpecificationsToSections,
  sectionsToSpecificationsObject,
} from "../../utils/productSpecifications";
import {
  buildSpecKeyLabelMap,
  combineSpecSections,
  mergeRequiredSchemaIntoSections,
  promoteLegacyRequiredSection,
  splitSpecSections,
  stripCategorySchemaSections,
} from "../../utils/categorySpecSchema";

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
  const [selectedMain, setSelectedMain] = useState(null);
  const [specSections, setSpecSections] = useState([]);

  const [formData, setFormData] = useState({
    name: "",
    slug: "",
    description: "",
    price: "",
    old_price: "",
    quantity: "",
    category_id: "",
    brand_id: "",
  });

  const fetchProduct = useCallback(async () => {
    try {
      const data = await api.get(`/admin/products/${id}`);

      setFormData({
        name: data.name || "",
        slug: data.slug || "",
        description: data.description || "",
        price: data.price || "",
        old_price: data.old_price || "",
        quantity: data.quantity || "",
        category_id: data.category_id || "",
        brand_id: data.brand_id || "",
      });

      setSpecSections(parseSpecificationsToSections(data.specifications));

      const imgs = data.images || [];
      setExistingImages(imgs);
      const currentMain = imgs.find((img) => img.is_main);
      setSelectedMain(
        currentMain ? { type: "existing", id: currentMain.id } : null,
      );
    } catch (err) {
      setError("Ошибка загрузки товара");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchProduct();
    fetchCategories();
    fetchBrands();
  }, [id, fetchProduct]);

  useEffect(() => {
    const categoryId = formData.category_id;
    if (!categoryId) return;
    const cat = categories.find((c) => String(c.id) === String(categoryId));
    if (!cat) return;
    setSpecSections((prev) => {
      const migrated = promoteLegacyRequiredSection(cat.spec_schema, prev);
      return mergeRequiredSchemaIntoSections(cat.spec_schema, migrated);
    });
  }, [formData.category_id, categories]);

  const { categorySection, otherSections } = useMemo(
    () => splitSpecSections(specSections),
    [specSections],
  );

  const handleCategorySpecValueChange = useCallback((rowId, value) => {
    setSpecSections((prev) => {
      const { categorySection: catSec, otherSections: rest } =
        splitSpecSections(prev);
      if (!catSec) return prev;
      const nextCat = {
        ...catSec,
        rows: catSec.rows.map((r) =>
          r.id === rowId ? { ...r, value } : r,
        ),
      };
      return combineSpecSections(nextCat, rest);
    });
  }, []);

  const handleExtraSpecsChange = useCallback((nextOther) => {
    setSpecSections((prev) => {
      const { categorySection: catSec } = splitSpecSections(prev);
      const cleaned = stripCategorySchemaSections(nextOther);
      return combineSpecSections(catSec, cleaned);
    });
  }, []);

  const specKeyLabels = useMemo(() => {
    const categoryId = formData.category_id;
    if (!categoryId) return {};
    const cat = categories.find((c) => String(c.id) === String(categoryId));
    return buildSpecKeyLabelMap(cat?.spec_schema);
  }, [formData.category_id, categories]);

  const fetchCategories = async () => {
    try {
      const data = await api.get("/categories");
      setCategories(data || []);
    } catch (err) {
      console.error("Ошибка загрузки категорий:", err);
    }
  };

  const fetchBrands = async () => {
    try {
      const data = await api.get("/brands");
      setBrands(data || []);
    } catch (err) {
      console.error("Ошибка загрузки брендов:", err);
    }
  };

  const onDrop = (acceptedFiles) => {
    setFiles((prev) => {
      const next = [...prev, ...acceptedFiles];
      if (!selectedMain && next.length > 0) {
        setSelectedMain({ type: "new", index: 0 });
      }
      return next;
    });
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "image/*": [".jpeg", ".jpg", ".png", ".gif", ".webp"] },
    maxSize: 5 * 1024 * 1024,
    multiple: true,
  });

  const removeFile = (index) => {
    setFiles((prev) => {
      const next = prev.filter((_, i) => i !== index);
      setSelectedMain((current) => {
        if (!current) return next.length > 0 ? { type: "new", index: 0 } : null;
        if (current.type !== "new") return current;
        if (current.index === index) {
          if (existingImages.length > 0) return current;
          return next.length > 0 ? { type: "new", index: 0 } : null;
        }
        if (current.index > index) return { type: "new", index: current.index - 1 };
        return current;
      });
      return next;
    });
  };

  const removeExistingImage = async (imageId) => {
    if (!window.confirm("Удалить изображение?")) return;

    try {
      await api.delete(`/admin/products/images/${imageId}`);
      setExistingImages((prev) => {
        const next = prev.filter((img) => img.id !== imageId);
        setSelectedMain((current) => {
          if (!current) return next.length > 0 ? { type: "existing", id: next[0].id } : null;
          if (current.type === "existing" && current.id === imageId) {
            if (next.length > 0) return { type: "existing", id: next[0].id };
            return files.length > 0 ? { type: "new", index: 0 } : null;
          }
          return current;
        });
        return next;
      });
    } catch (err) {
      setError("Ошибка при удалении");
    }
  };

  const selectExistingAsMain = (imageId) => {
    setSelectedMain({ type: "existing", id: imageId });
  };

  const selectNewAsMain = (index) => {
    setSelectedMain({ type: "new", index });
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const saveProduct = async () => {
    await api.put(`/admin/products/${id}`, {
      ...formData,
      price: parseFloat(formData.price),
      old_price: formData.old_price ? parseFloat(formData.old_price) : null,
      quantity: parseInt(formData.quantity) || 0,
      specifications: sectionsToSpecificationsObject(specSections),
    });

    let uploadedImages = [];
    if (files.length > 0) {
      const imageFormData = new FormData();
      files.forEach((file) => imageFormData.append("images", file));

      const uploadResult = await api.post(`/admin/products/${id}/images`, imageFormData);
      uploadedImages = uploadResult.images || [];

      setFiles([]);
    }

    let finalMainId = null;

    if (selectedMain?.type === "existing") {
      if (existingImages.some((img) => img.id === selectedMain.id)) {
        finalMainId = selectedMain.id;
      }
    } else if (selectedMain?.type === "new") {
      finalMainId = uploadedImages[selectedMain.index]?.id || null;
    }

    if (!finalMainId) {
      finalMainId =
        existingImages.find((img) => img.is_main)?.id ||
        uploadedImages[0]?.id ||
        null;
    }

    if (finalMainId) {
      await api.put(`/admin/products/images/${finalMainId}/set-main`);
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

              <div className={styles.uploadSection}>
                <h3 className={styles.sectionTitle}>Изображения</h3>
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
                    {files.map((file, index) => {
                      const isMainSelected =
                        selectedMain?.type === "new" &&
                        selectedMain.index === index;
                      return (
                        <div
                          key={index}
                          className={`${styles.imagePreviewItem} ${isMainSelected ? styles.mainImageItem : ""}`}
                        >
                          <img
                            src={URL.createObjectURL(file)}
                            alt={`preview-${index}`}
                            className={styles.imagePreview}
                          />
                          {isMainSelected && (
                            <span className={styles.mainBadge}>Главное</span>
                          )}
                          <div className={styles.imageActions}>
                            <button
                              type="button"
                              className={styles.setMainBtn}
                              onClick={() => selectNewAsMain(index)}
                              disabled={isMainSelected}
                            >
                              {isMainSelected ? "Главное" : "Сделать главным"}
                            </button>
                            <button
                              type="button"
                              className={styles.deleteImageBtn}
                              onClick={() => removeFile(index)}
                            >
                              Удалить
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {existingImages.length > 0 && (
                  <div className={styles.uploadSection}>
                    <h3 className={styles.sectionTitle}>Существующие изображения</h3>
                    <div className={styles.imageGrid}>
                      {existingImages.map((image) => {
                        const isMainSelected =
                          selectedMain?.type === "existing" &&
                          selectedMain.id === image.id;
                        return (
                        <div
                          key={image.id}
                          className={`${styles.imagePreviewItem} ${isMainSelected ? styles.mainImageItem : ""}`}
                        >
                          <img
                            src={getImageUrl(image.image_url)}
                            alt=""
                            className={styles.imagePreview}
                            onError={handleImageError}
                          />
                          {isMainSelected && (
                            <span className={styles.mainBadge}>Главное</span>
                          )}
                          <div className={styles.imageActions}>
                            <button
                              type="button"
                              className={styles.setMainBtn}
                              onClick={() => selectExistingAsMain(image.id)}
                              title="Сделать главным"
                              disabled={isMainSelected}
                            >
                              {isMainSelected ? "Главное" : "Сделать главным"}
                            </button>
                            <button
                              type="button"
                              className={styles.deleteImageBtn}
                              onClick={() => removeExistingImage(image.id)}
                              title="Удалить изображение"
                            >
                              Удалить
                            </button>
                          </div>
                        </div>
                        );
                      })}
                    </div>
                  </div>
                )}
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

              <h3 className={styles.sectionTitle}>Характеристики</h3>
              <div className={styles.formGroup}>
                <CategorySchemaSpecsBlock
                  section={categorySection}
                  specKeyLabels={specKeyLabels}
                  onRowValueChange={handleCategorySpecValueChange}
                />
                {categorySection && (
                  <h4
                    className={styles.sectionTitle}
                    style={{ fontSize: "1.05rem", marginTop: "1.25rem" }}
                  >
                    Дополнительные характеристики
                  </h4>
                )}
                <SpecificationsBuilder
                  sections={otherSections}
                  onChange={handleExtraSpecsChange}
                />
              </div>
            </div>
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
