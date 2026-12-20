import { lazy, Suspense } from "react";
import { Routes, Route } from "react-router-dom";
import Layout from "./components/Layout.jsx";
import Seo from "./components/Seo.jsx";
import Home from "./pages/Home.jsx";

// chaque page est chargée à la demande ; l'accueil s'affiche tout de suite
const page = (load, name = "default") => lazy(() => load().then((m) => ({ default: m[name] })));
const Shop = page(() => import("./pages/Shop.jsx")), Product = page(() => import("./pages/Product.jsx")), Cart = page(() => import("./pages/Cart.jsx")), Favorites = page(() => import("./pages/Favorites.jsx"));
const Pieces = page(() => import("./pages/Pieces.jsx"), "Pieces"), Piece = page(() => import("./pages/Pieces.jsx"), "Piece"), Motifs = page(() => import("./pages/Motifs.jsx")), Conseils = page(() => import("./pages/Conseils.jsx"));
const Customize = page(() => import("./pages/Customize.jsx")), Showroom = page(() => import("./pages/Showroom.jsx")), Contact = page(() => import("./pages/Contact.jsx")), Craft = page(() => import("./pages/Craft.jsx")), Legal = page(() => import("./pages/Legal.jsx")), Terms = page(() => import("./pages/Terms.jsx")), NotFound = page(() => import("./pages/NotFound.jsx"));
const wait = (el) => <Suspense fallback={<div style={{ minHeight: "100vh" }} />}>{el}</Suspense>;

export default function App() {
  return (
    <>
      <Seo />
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="boutique" element={wait(<Shop />)} />
          <Route path="produit/:id" element={wait(<Product />)} />
          <Route path="pieces" element={wait(<Pieces />)} />
          <Route path="pieces/:id" element={wait(<Piece />)} />
          <Route path="motifs" element={wait(<Motifs />)} />
          <Route path="conseils" element={wait(<Conseils />)} />
          <Route path="panier" element={wait(<Cart />)} />
          <Route path="favoris" element={wait(<Favorites />)} />
          <Route path="personnaliser" element={wait(<Customize />)} />
          <Route path="showroom" element={wait(<Showroom />)} />
          <Route path="contact" element={wait(<Contact />)} />
          <Route path="savoir-faire" element={wait(<Craft />)} />
          <Route path="mentions-legales" element={wait(<Legal />)} />
          <Route path="conditions-de-vente" element={wait(<Terms />)} />
          <Route path="*" element={wait(<NotFound />)} />
        </Route>
      </Routes>
    </>
  );
}
