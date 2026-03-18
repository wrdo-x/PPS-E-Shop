import React from "react";
import { Link } from "react-router-dom";
import Layout from "../components/layout/Layout";

const CheckoutPage = () => {
  return (
    <Layout>
      <div className="container" style={{ padding: "24px 0" }}>
        <h1 style={{ margin: 0 }}>Оформление заказа</h1>
        <p style={{ marginTop: 12, color: "var(--text-secondary)" }}>
          Эта страница пока в разработке.
        </p>
        <div style={{ marginTop: 12 }}>
          <Link className="btn btn-outline" to="/cart">
            Вернуться в корзину
          </Link>
        </div>
      </div>
    </Layout>
  );
};

export default CheckoutPage;

