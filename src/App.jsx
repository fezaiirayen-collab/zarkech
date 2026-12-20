import { Routes, Route } from "react-router-dom";
import Layout from "./components/Layout.jsx";
import Home from "./pages/Home.jsx";
import Shop from "./pages/Shop.jsx";
import Product from "./pages/Product.jsx";
import Cart from "./pages/Cart.jsx";
import Favorites from "./pages/Favorites.jsx";
import Customize from "./pages/Customize.jsx";
import Showroom from "./pages/Showroom.jsx";
import Contact from "./pages/Contact.jsx";
import Craft from "./pages/Craft.jsx";
import Legal from "./pages/Legal.jsx";
import NotFound from "./pages/NotFound.jsx";

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="boutique" element={<Shop />} />
        <Route path="produit/:id" element={<Product />} />
        <Route path="panier" element={<Cart />} />
        <Route path="favoris" element={<Favorites />} />
        <Route path="personnaliser" element={<Customize />} />
        <Route path="showroom" element={<Showroom />} />
        <Route path="contact" element={<Contact />} />
        <Route path="savoir-faire" element={<Craft />} />
        <Route path="mentions-legales" element={<Legal />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
