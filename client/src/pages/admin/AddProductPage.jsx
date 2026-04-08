import React, { useMemo, useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useDropzone } from "react-dropzone";
import Layout from "../../components/layout/Layout";
import useSubmitProtection from "../../hooks/useSubmitProtection";
import api from "../../services/api";
import styles from "./Admin.module.css";
import CategorySchemaSpecsBlock from "../../components/admin/CategorySchemaSpecsBlock";
import SpecificationsBuilder from "../../components/admin/SpecificationsBuilder";
import { sectionsToSpecificationsObject } from "../../utils/productSpecifications";
import {
  buildDefaultSpecSectionsFromCategorySchema,
  buildSpecKeyLabelMap,
  combineSpecSections,
  splitSpecSections,
  stripCategorySchemaSections,
} from "../../utils/categorySpecSchema";

const AddProductPage = () => {
  const navigate = useNavigate();
  const [success, setSuccess] = useState("");
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [files, setFiles] = useState([]);
  const [selectedMainIndex, setSelectedMainIndex] = useState(null);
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

  useEffect(() => {
    fetchCategories();
    fetchBrands();
  }, []);

  const fetchCategories = async () => {
    try {
      const data = await api.get("/categories");
      setCategories(data || []);
    } catch {
      setCategories([]);
    }
  };

  const fetchBrands = async () => {
    try {
      const data = await api.get("/brands");
      setBrands(data || []);
    } catch {
      setBrands([]);
    }
  };

  const onDrop = (acceptedFiles) => {
    setFiles((prev) => {
      const next = [...prev, ...acceptedFiles];
      if (selectedMainIndex === null && next.length > 0) {
        setSelectedMainIndex(0);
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
      setSelectedMainIndex((current) => {
        if (current === null) return next.length > 0 ? 0 : null;
        if (current === index) return next.length > 0 ? 0 : null;
        if (current > index) return current - 1;
        return current;
      });
      return next;
    });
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

  useEffect(() => {
    const categoryId = formData.category_id;
    if (!categoryId) {
      setSpecSections((prev) => splitSpecSections(prev).otherSections);
      return;
    }
    const cat = categories.find((c) => String(c.id) === String(categoryId));
    if (!cat) return;

    setSpecSections((prev) => {
      const { otherSections } = splitSpecSections(prev);
      const built = buildDefaultSpecSectionsFromCategorySchema(cat.spec_schema);
      const catSec = built[0] || null;
      return combineSpecSections(catSec, otherSections);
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

  const createProduct = async () => {
    const data = await api.post("/admin/products", {
        ...formData,
        price: parseFloat(formData.price),
        old_price: formData.old_price ? parseFloat(formData.old_price) : null,
        quantity: parseInt(formData.quantity) || 0,
        specifications: sectionsToSpecificationsObject(specSections),
    });

    if (files.length > 0) {
      const imageFormData = new FormData();
      files.forEach((file) => imageFormData.append("images", file));

      const uploadResult = await api.post(`/admin/products/${data.id}/images`, imageFormData);
      const uploadedImages = uploadResult.images || [];
      const mainImageId =
        selectedMainIndex !== null
          ? uploadedImages[selectedMainIndex]?.id
          : uploadedImages[0]?.id;

      if (mainImageId) {
        await api.put(`/admin/products/images/${mainImageId}/set-main`);
      }
    }

    setSuccess("✅ Товар успешно создан!");
    setTimeout(() => navigate("/admin/products"), 2000);
  };

  const {
    isSubmitting,
    error: submitError,
    execute,
  } = useSubmitProtection(createProduct);

  const onSubmit = (e) => {
    e.preventDefault();
    execute();
  };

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

              <div className={styles.uploadSection}>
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
                    {files.map((file, index) => {
                      const isMain = selectedMainIndex === index;
                      return (
                        <div
                          key={index}
                          className={`${styles.imagePreviewItem} ${isMain ? styles.mainImageItem : ""}`}
                        >
                          <img
                            src={URL.createObjectURL(file)}
                            alt={`preview-${index}`}
                            className={styles.imagePreview}
                          />
                          {isMain && (
                            <span className={styles.mainBadge}>Главное</span>
                          )}
                          <div className={styles.imageActions}>
                            <button
                              type="button"
                              className={styles.setMainBtn}
                              onClick={() => setSelectedMainIndex(index)}
                              disabled={isMain}
                            >
                              {isMain ? "Главное" : "Сделать главным"}
                            </button>
                            <button
                              type="button"
                              className={styles.deleteImageBtn}
                              onClick={() => removeFile(index)}
                            >
                              Удалить
                            </button>
                          </div>
                          <div className={styles.imageFileName}>
                            {file.name.length > 20
                              ? file.name.substring(0, 20) + "..."
                              : file.name}
                          </div>
                        </div>
                      );
                    })}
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
