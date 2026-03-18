import { API_ORIGIN } from "../services/api";

/**
 * Получить полный URL изображения
 * @param {string} imagePath - путь к изображению из базы данных
 * @returns {string} полный URL
 */
export const getImageUrl = (imagePath) => {
  if (!imagePath) {
    return `${API_ORIGIN}/uploads/placeholder.png`;
  }

  // Если уже полный URL
  if (imagePath.startsWith("http")) {
    return imagePath;
  }

  // Убеждаемся, что путь начинается с /
  const normalizedPath = imagePath.startsWith("/")
    ? imagePath
    : `/${imagePath}`;

  return `${API_ORIGIN}${normalizedPath}`;
};

/**
 * Обработчик ошибки загрузки изображения
 * @param {Event} e - событие ошибки
 */
export const handleImageError = (e) => {
  // Защита от бесконечного цикла
  if (!e.target.dataset.error) {
    e.target.dataset.error = "true";
    e.target.src = `${API_ORIGIN}/uploads/placeholder.png`;
  } else {
    // Если даже placeholder не грузится - скрываем или показываем заглушку
    e.target.style.display = "none";
    // Можно добавить div с иконкой
    const parent = e.target.parentNode;
    if (parent && !parent.querySelector(".image-error-fallback")) {
      const fallback = document.createElement("div");
      fallback.className = "image-error-fallback";
      fallback.innerHTML = "📸";
      fallback.style.cssText = `
        width: 100%;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        background: var(--light-gray);
        color: var(--text-light);
        font-size: 1.5rem;
      `;
      parent.appendChild(fallback);
    }
  }
};
