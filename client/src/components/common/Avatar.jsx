import React, { useMemo } from "react";
import styles from "./Avatar.module.css";

function buildDiceBearUrl(seed) {
  const safeSeed = seed && String(seed).trim() ? String(seed).trim() : "profile";
  return `https://api.dicebear.com/9.x/avataaars/svg?seed=${encodeURIComponent(
    safeSeed,
  )}&backgroundColor=b6e3f4,c0aede,d1d4f9,ffd5dc,fde68a&radius=50`;
}

const Avatar = ({ src, name, seed, size = 120, className = "" }) => {
  const fallbackSrc = useMemo(() => buildDiceBearUrl(seed || name), [seed, name]);
  const imageSrc = src || fallbackSrc;

  return (
    <div className={`${styles.wrap} ${className}`}>
      <img
        className={styles.image}
        src={imageSrc}
        alt={name ? `Аватар: ${name}` : "Аватар"}
        width={size}
        height={size}
        loading="lazy"
      />
      {name && <div className={styles.name}>{name}</div>}
    </div>
  );
};

export default Avatar;

