// Conditions de vente, saisies dans l'administration. Sans texte, la page n'existe pas.
import { settings } from "../lib/data.js";
import NotFound from "./NotFound.jsx";

export default function Terms() {
  const text = (settings().legal?.terms || "").trim();
  if (!text) return <NotFound />;
  return (
    <div className="container">
      <header className="page-head"><h1 className="t-h1">Conditions de vente</h1></header>
      <div className="prose">{text.split(/\n\s*\n|\n(?=#)/).map((b, i) => { const [first, ...rest] = b.trim().split("\n"); return first.startsWith("#") ? <div key={i}><h2>{first.replace(/^#+\s*/, "")}</h2>{rest.length > 0 && <p style={{ whiteSpace: "pre-line" }}>{rest.join("\n")}</p>}</div> : <p key={i} style={{ whiteSpace: "pre-line" }}>{b.trim()}</p>; })}</div>
    </div>
  );
}
