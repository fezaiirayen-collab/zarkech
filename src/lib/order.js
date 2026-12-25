// Préparation de la commande : récapitulatif lisible, envoyé sur WhatsApp ou par e-mail.
// Le format est aussi relu par l'administration (« Importer une commande »).
import { product, motif, imageUnique, verreTeinte, sizeOf, priceOf, formatPrice, settings, currency } from "./data.js";
import { disponible } from "./firebase-config.js";

export function orderCode() {
  const d = new Date();
  const ymd = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const rand = Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => alphabet[b % alphabet.length]).join("");
  return `ZK-${ymd}-${rand}`;
}

export function lineDetails(l) {
  const p = product(l.product);
  if (!p) return null;
  const s = sizeOf(p, l.size);
  const m = l.perso ? { name: `Votre image${l.persoName ? ` (${l.persoName})` : ""}` } : motif(l.motif) || { name: l.motif };
  const sizeLabel = l.custom ? `Sur mesure ${l.custom.w} × ${l.custom.h} cm` : s.label;
  const unit = l.custom ? null : priceOf(p, s.id), unique = imageUnique(p); // image unique : le nom du produit suffit, sans motif
  return { p, s, m, unique, sizeLabel, detail: unique ? sizeLabel : `${m.name}, ${sizeLabel}`, unit, total: unit == null ? null : unit * l.qty };
}

export function totals(lines) {
  const det = lines.map(lineDetails).filter(Boolean);
  const known = det.every((d) => d.total != null);
  const sum = det.reduce((t, d) => t + (d.total || 0), 0);
  return { det, known, sum, count: lines.reduce((n, l) => n + l.qty, 0) };
}

/** Texte de la commande (WhatsApp, e-mail, administration) */
export function orderText(code, lines, customer, reception) {
  const { det, known, sum } = totals(lines);
  const out = [`Bonjour ${settings().shop?.name || "Zarkesh"}, voici ma commande :`, `Commande ${code}`, ""];
  det.forEach((d, i) => {
    const l = lines[i];
    out.push(`${i + 1}) ${d.p.name}`);
    if (!d.unique) out.push(`   ${verreTeinte(d.p) ? "Finition" : "Motif"} : ${d.m.name}`);
    out.push(`   Taille : ${d.sizeLabel}`);
    if (l.options && l.options.pose) out.push("   Pose : oui");
    out.push(`   Quantité : ${l.qty}`);
    out.push(`   Prix : ${d.unit == null ? "à confirmer" : formatPrice(d.total)}`);
  });
  out.push("");
  out.push(`Réception : ${reception}`);
  out.push(`Nom : ${customer.name}`);
  out.push(`Téléphone : ${customer.phone}`);
  if (customer.city) out.push(`Ville : ${customer.city}`);
  if (customer.address) out.push(`Adresse : ${customer.address}`);
  if (customer.email) out.push(`E-mail : ${customer.email}`);
  if (customer.message) out.push(`Message : ${customer.message}`);
  out.push("");
  out.push(known ? `Total : ${formatPrice(sum)}` : `Total : à confirmer (${currency()})`);
  if (lines.some((l) => l.perso)) out.push("Je vous envoie mon image juste après ce message.");
  return out.join("\n").replace(/\u00a0/g, " "); // espaces simples : le message est relu par l'administration
}

export function whatsappLink(text) {
  const num = String(settings().contact?.whatsapp || "").replace(/[^\d]/g, "");
  return num ? `https://wa.me/${num}?text=${encodeURIComponent(text)}` : null;
}

export function mailLink(subject, text) {
  const to = settings().contact?.email;
  return to ? `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}` : null;
}

export async function postOrder(payload) {
  const endpoint = settings().ordering?.endpoint;
  if (!endpoint) return false;
  const res = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(payload) });
  if (!res.ok) throw new Error(`Envoi refusé (${res.status})`);
  return true;
}

export function channels() {
  const s = settings();
  return {
    site: disponible && s.ordering?.online !== false, // enregistrée dans la base, visible dans l'administration
    whatsapp: !!(s.ordering?.whatsapp && String(s.contact?.whatsapp || "").replace(/[^\d]/g, "")),
    email: !!(s.ordering?.email && s.contact?.email),
    endpoint: !!s.ordering?.endpoint,
  };
}
