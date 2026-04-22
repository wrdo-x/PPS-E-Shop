import React from "react";
import { Link } from "react-router-dom";
import styles from "./SidebarMenu.module.css";

const SidebarMenu = ({ title, items = [], sticky = true, className = "" }) => {
  return (
    <aside
      className={`${styles.sidebar} ${sticky ? styles.sticky : ""} ${className}`.trim()}
    >
      {title ? <h3 className={styles.title}>{title}</h3> : null}
      <nav className={styles.nav}>
        {items.map((item) => {
          const commonClass = `${styles.item} ${item.isActive ? styles.itemActive : ""} ${
            item.variant === "danger" ? styles.itemDanger : ""
          }`.trim();

          if (item.to) {
            return (
              <Link key={item.key || item.to} to={item.to} className={commonClass}>
                {item.label}
              </Link>
            );
          }

          return (
            <button
              key={item.key || item.label}
              type="button"
              className={commonClass}
              onClick={item.onClick}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </aside>
  );
};

export default SidebarMenu;
