import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { getAccessToken } from "../../utils/authStorage";

const RequireAuth = ({ children }) => {
  const location = useLocation();
  const token = getAccessToken();
  if (!token) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: location.pathname,
          message: "Для доступа к этой странице нужно авторизоваться.",
        }}
      />
    );
  }
  return children;
};

export default RequireAuth;
