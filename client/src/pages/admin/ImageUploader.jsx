import React, { useState, useCallback } from "react";
import { useDropzone } from "react-dropzone";
import styles from "./ImageUploader.module.css";

const ImageUploader = ({ productId, onImagesUploaded }) => {
  const [uploading, setUploading] = useState(false);
  const [images, setImages] = useState([]);
  const [error, setError] = useState("");

  const onDrop = useCallback(
    async (acceptedFiles) => {
      setUploading(true);
      setError("");

      const formData = new FormData();
      acceptedFiles.forEach((file) => {
        formData.append("images", file);
      });

      try {
        const token = localStorage.getItem("token");
        const response = await fetch(
          `http://localhost:5000/api/admin/products/${productId}/images`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
            },
            body: formData,
          },
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Ошибка загрузки");
        }

        setImages((prev) => [...prev, ...data.images]);
        if (onImagesUploaded) {
          onImagesUploaded(data.images);
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setUploading(false);
      }
    },
    [productId, onImagesUploaded],
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "image/*": [".jpeg", ".jpg", ".png", ".gif", ".webp"],
    },
    maxSize: 5 * 1024 * 1024, // 5MB
    multiple: true,
  });

  const handleDeleteImage = async (imageId) => {
    try {
      const token = localStorage.getItem("token");
      const response = await fetch(
        `http://localhost:5000/api/admin/products/images/${imageId}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      if (!response.ok) {
        throw new Error("Ошибка удаления");
      }

      setImages((prev) => prev.filter((img) => img.id !== imageId));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSetMain = async (imageId) => {
    try {
      const token = localStorage.getItem("token");
      const response = await fetch(
        `http://localhost:5000/api/admin/products/images/${imageId}/set-main`,
        {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      if (!response.ok) {
        throw new Error("Ошибка установки главного изображения");
      }

      setImages((prev) =>
        prev.map((img) => ({
          ...img,
          is_main: img.id === imageId,
        })),
      );
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className={styles.imageUploader}>
      <div
        {...getRootProps()}
        className={`${styles.dropzone} ${isDragActive ? styles.dragActive : ""}`}
      >
        <input {...getInputProps()} />
        <div className={styles.dropzoneContent}>
          <span className={styles.icon}>📸</span>
          {isDragActive ? (
            <p>Отпустите файлы для загрузки...</p>
          ) : (
            <>
              <p>Перетащите изображения сюда или кликните для выбора</p>
              <p className={styles.hint}>
                Максимум 5MB на файл. Поддерживаются JPG, PNG, GIF, WebP
              </p>
            </>
          )}
        </div>
      </div>

      {uploading && <div className={styles.uploading}>Загрузка...</div>}
      {error && <div className={styles.error}>{error}</div>}

      {images.length > 0 && (
        <div className={styles.imageGrid}>
          {images.map((image) => (
            <div key={image.id} className={styles.imageItem}>
              <img src={image.image_url} alt="Product" />
              <div className={styles.imageOverlay}>
                {image.is_main && (
                  <span className={styles.mainBadge}>Главное</span>
                )}
                <div className={styles.imageActions}>
                  {!image.is_main && (
                    <button
                      onClick={() => handleSetMain(image.id)}
                      className={styles.setMainBtn}
                      title="Сделать главным"
                    >
                      ⭐
                    </button>
                  )}
                  <button
                    onClick={() => handleDeleteImage(image.id)}
                    className={styles.deleteBtn}
                    title="Удалить"
                  >
                    🗑️
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ImageUploader;
