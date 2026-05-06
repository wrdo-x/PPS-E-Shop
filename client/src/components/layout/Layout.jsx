import React, { useState } from "react";
import Header from "./Header";
import Footer from "./Footer";
import ProductSearchModal from "../products/ProductSearchModal";

const Layout = ({ children }) => {
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [catalogSearchQuery, setCatalogSearchQuery] = useState("");

  return (
    <>
      <Header
        onOpenCatalog={() => {
          setCatalogSearchQuery("");
          setCatalogOpen(true);
        }}
        onSearchCatalog={(query) => {
          setCatalogSearchQuery(query || "");
          setCatalogOpen(true);
        }}
      />
      <main>{children}</main>
      <Footer />
      <ProductSearchModal
        isOpen={catalogOpen}
        onClose={() => setCatalogOpen(false)}
        title="Каталог"
        initialSearchQuery={catalogSearchQuery}
      />
    </>
  );
};

export default Layout;
