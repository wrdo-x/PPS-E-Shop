import React from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import HomePage from "./pages/HomePage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import ProfilePage from "./pages/ProfilePage";
import CartPage from "./pages/CartPage";
import CheckoutPage from "./pages/CheckoutPage";
import CatalogPage from "./pages/CatalogPage";
import ProductPage from "./pages/ProductPage";
import AdminDashboard from "./pages/admin/AdminDashboard";
import ProductsPage from "./pages/admin/ProductsPage";
import AddProductPage from "./pages/admin/AddProductPage";
import EditProductPage from "./pages/admin/EditProductPage";
import CategoriesAdminPage from "./pages/admin/CategoriesAdminPage";
import OrdersPage from "./pages/admin/OrdersPage";
import HeroAdminPage from "./pages/admin/HeroAdminPage";
import DiscountsAdminPage from "./pages/admin/DiscountsAdminPage";
import RequireAuth from "./components/auth/RequireAuth";
import FavoritesBootstrap from "./features/favorites/FavoritesBootstrap";
import ToastContainer from "./components/toast/ToastContainer";

import "./styles/global.css";

function App() {
  return (
    <Router>
      <FavoritesBootstrap />
      <ToastContainer />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/catalog" element={<CatalogPage />} />
        <Route path="/catalog/:categorySlug" element={<CatalogPage />} />
        <Route path="/product/:id" element={<ProductPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route
          path="/profile"
          element={
            <RequireAuth>
              <ProfilePage />
            </RequireAuth>
          }
        />
        <Route
          path="/cart"
          element={
            <RequireAuth>
              <CartPage />
            </RequireAuth>
          }
        />
        <Route
          path="/checkout"
          element={
            <RequireAuth>
              <CheckoutPage />
            </RequireAuth>
          }
        />
        <Route path="/admin" element={<AdminDashboard />} />
        <Route path="/admin/products" element={<ProductsPage />} />
        <Route path="/admin/products/add" element={<AddProductPage />} />
        <Route path="/admin/products/edit/:id" element={<EditProductPage />} />
        <Route path="/admin/categories" element={<CategoriesAdminPage />} />
        <Route path="/admin/orders" element={<OrdersPage />} />
        <Route path="/admin/hero" element={<HeroAdminPage />} />
        <Route path="/admin/discounts" element={<DiscountsAdminPage />} />
      </Routes>
    </Router>
  );
}

export default App;
