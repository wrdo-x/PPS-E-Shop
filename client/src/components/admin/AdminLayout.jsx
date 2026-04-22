import React from "react";
import Layout from "../layout/Layout";
import AdminSidebar from "./AdminSidebar";
import styles from "../../pages/admin/Admin.module.css";

/**
 * Общая оболочка админки: левое меню + область контента.
 * Сайдбар липкий через общий SidebarMenu, чтобы навигация была всегда под рукой.
 */
const AdminLayout = ({ children }) => (
  <Layout>
    <div className={styles.adminContainer}>
      <div className={styles.adminLayout}>
        <AdminSidebar />
        <div className={styles.adminMain}>{children}</div>
      </div>
    </div>
  </Layout>
);

export default AdminLayout;
