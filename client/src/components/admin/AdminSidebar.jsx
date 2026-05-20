import React from "react";
import { useLocation } from "react-router-dom";
import SidebarMenu from "../common/SidebarMenu";

const links = [
  { to: "/admin", label: "Дашборд" },
  { to: "/admin/products", label: "Управление товарами" },
  { to: "/admin/discounts", label: "Скидки" },
  { to: "/admin/categories", label: "Категории и бренды" },
  { to: "/admin/orders", label: "Управление заказами" },
  { to: "/admin/hero", label: "HeroBanner" },
];

const AdminSidebar = () => {
  const location = useLocation();
  const items = links.map((l) => ({
    key: l.to,
    to: l.to,
    label: l.label,
    isActive:
      location.pathname === l.to ||
      (l.to !== "/admin" && location.pathname.startsWith(l.to)),
  }));

  return (
    <SidebarMenu title="Админ панель" items={items} />
  );
};

export default AdminSidebar;
