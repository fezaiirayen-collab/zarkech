// Panier et commande : récapitulatif complet envoyé sur WhatsApp, par e-mail ou vers un formulaire en ligne.
import { ready } from "../app.js";
import { $, $$, esc, icon, toast } from "../ui.js";
import { url, product, cardImage, service, settings, formatPrice, productUrl } from "../data.js";
import { cart, cartKey, setQty, removeLine, clearCart, saveOrder, orders } from "../store.js";
import { totals, orderCode, orderText, whatsappLink, mailLink, postOrder, channels } from "../order.js";
import { getImage } from "../perso.js";

await ready;

const root = $("[data-root]");
const CUSTOMER = "zk-customer";
const savedCustomer = (() => { try { return JSON.parse(localStorage.getItem(CUSTOMER)) || {}; } catch { return {}; } })();
let sent = null; // { code, text, links }

function receptionOptions() {
  return [service("pickup") && { id: "pickup", ...service("pickup") }, service("delivery") && { id: "delivery", ...service("delivery") }].filter(Boolean);
}

async function thumbFor(l) {
  if (l.perso) {
    const img = await getImage(l.perso);
    if (img) return img.url;
  }
  const p = product(l.product);
  return cardImage(p, l.motif === "perso" ? p.defaultMotif : l.motif).src;
}

async function render() {
  const lines = cart().filter((l) => product(l.product));
  const { det, known, sum, count } = totals(lines);
  $("[data-count]").textContent = count ? `${count} pièce${count > 1 ? "s" : ""}` : "";
  if (sent) return renderSent();
  if (!lines.length) return renderEmpty();
  const thumbs = await Promise.all(lines.map(thumbFor));
  const rec = receptionOptions();
  const ch = channels();
  const anyChannel = ch.whatsapp || ch.email || ch.endpoint;
  const c = savedCustomer;
  root.innerHTML = `
  <div class="cart-layout">
    <section aria-label="Articles">
      <ul class="cart-items">
        ${lines.map((l, i) => {
          const d = det[i];
          const key = cartKey(l);
          return `<li class="cart-item">
            <a href="${url(productUrl(d.p, l.motif === "perso" ? "perso" : l.motif, l.size))}"><img src="${thumbs[i]}" alt="" width="120" height="120" loading="lazy"></a>
            <div>
              <h3><a href="${url(productUrl(d.p, l.motif === "perso" ? "perso" : l.motif, l.size))}">${esc(d.p.name)}</a></h3>
              <p class="ci-meta">${esc(d.m.name)} · ${esc(d.sizeLabel)}${l.options && l.options.pose ? " · Pose" : ""}</p>
              <p class="t-small"><strong>${d.unit == null ? (l.custom ? "Sur devis" : "Prix sur demande") : formatPrice(d.total)}</strong>${d.unit != null && l.qty > 1 ? ` <span class="muted">(${l.qty} × ${formatPrice(d.unit)})</span>` : ""}</p>
              <div class="ci-row">
                <div class="stepper" aria-label="Quantité de ${esc(d.p.name)}"><button type="button" data-step="-1" data-key="${esc(key)}" aria-label="Retirer une pièce">${icon("minus")}</button><output>${l.qty}</output><button type="button" data-step="1" data-key="${esc(key)}" aria-label="Ajouter une pièce">${icon("plus")}</button></div>
                <button class="btn btn-ghost btn-sm" type="button" data-remove="${esc(key)}">${icon("trash")}Retirer</button>
              </div>
            </div>
          </li>`;
        }).join("")}
      </ul>
      <p class="t-small muted" style="margin-top:16px">Votre panier reste enregistré sur cet appareil.</p>
    </section>

    <form class="summary" novalidate data-form aria-labelledby="sum-title">
      <h2 id="sum-title" class="t-sub">Votre commande</h2>
      <div class="sum-line"><span>${count} pièce${count > 1 ? "s" : ""}</span><span>${known ? formatPrice(sum) : "à confirmer"}</span></div>
      <div class="sum-line sum-total"><span>Total</span><span>${known ? formatPrice(sum) : "à confirmer"}</span></div>
      ${!known ? `<p class="hint">Certains prix sont confirmés avec la commande (sur demande ou sur mesure).</p>` : ""}

      ${rec.length ? `<fieldset style="border:0;padding:0;margin:0" class="stack">
        <legend class="t-small" style="font-weight:700;margin-bottom:8px">Réception</legend>
        <div class="radio-cards">${rec.map((r, i) => `<label class="radio-card"><input type="radio" name="reception" value="${r.id}" ${(c.reception ? c.reception === r.id : i === 0) ? "checked" : ""}><strong>${esc(r.label)}</strong><span>${esc(r.text)}</span></label>`).join("")}</div>
      </fieldset>` : ""}

      <div class="form-grid">
        <div class="field"><label for="f-name">Nom et prénom</label><input class="input" id="f-name" name="name" autocomplete="name" required value="${esc(c.name || "")}"><span class="error" hidden></span></div>
        <div class="field"><label for="f-phone">Téléphone</label><input class="input" id="f-phone" name="phone" type="tel" autocomplete="tel" inputmode="tel" required value="${esc(c.phone || "")}"><span class="error" hidden></span></div>
        <div class="field"><label for="f-city">Ville</label><input class="input" id="f-city" name="city" autocomplete="address-level2" required value="${esc(c.city || "")}"><span class="error" hidden></span></div>
        <div class="field" data-address-field><label for="f-address">Adresse de livraison</label><input class="input" id="f-address" name="address" autocomplete="street-address" value="${esc(c.address || "")}"><span class="error" hidden></span></div>
        <div class="field"><label for="f-email">E-mail <span class="muted">(facultatif)</span></label><input class="input" id="f-email" name="email" type="email" autocomplete="email" value="${esc(c.email || "")}"><span class="error" hidden></span></div>
        <div class="field"><label for="f-msg">Message <span class="muted">(facultatif)</span></label><textarea class="textarea" id="f-msg" name="message" placeholder="Une précision sur les mesures, la couleur, la date…"></textarea></div>
      </div>

      ${settings().ordering?.note ? `<div class="notice">${icon("info")}<span>${esc(settings().ordering.note)}</span></div>` : ""}
      ${lines.some((l) => l.perso) ? `<div class="notice">${icon("image")}<span>Votre image : envoyez le fichier original juste après votre message, pour une impression nette.</span></div>` : ""}

      <div class="stack">
        ${ch.endpoint ? `<button class="btn btn-primary btn-block" type="submit" data-send="endpoint">Envoyer la commande</button>` : ""}
        ${ch.whatsapp ? `<button class="btn ${ch.endpoint ? "btn-secondary" : "btn-primary"} btn-block" type="submit" data-send="whatsapp">${icon("whatsapp")}Envoyer sur WhatsApp</button>` : ""}
        ${ch.email ? `<button class="btn btn-secondary btn-block" type="submit" data-send="email">${icon("mail")}Envoyer par e-mail</button>` : ""}
        ${!anyChannel ? `<div class="notice">${icon("info")}<span>La commande en ligne ouvre bientôt. En attendant, <a href="${url("contact.html")}">contactez-nous</a> avec le récapitulatif ci-dessus.</span></div>` : ""}
      </div>
    </form>
  </div>`;
  toggleAddress();
}

function toggleAddress() {
  const r = $('input[name="reception"]:checked');
  const f = $("[data-address-field]");
  if (!f) return;
  const delivery = r ? r.value === "delivery" : !service("pickup");
  f.hidden = !delivery;
  f.querySelector("input").required = delivery;
}

function renderEmpty() {
  const past = orders();
  root.innerHTML = `
    <div class="empty">
      <p class="t-sub">Votre panier est vide</p>
      <p>Choisissez une pièce, un motif et une taille, puis ajoutez-la ici.</p>
      <a class="btn btn-primary" href="${url("boutique.html")}">Voir la boutique</a>
    </div>
    ${past.length ? `<section class="section" aria-labelledby="past-title"><h2 id="past-title" class="t-sub" style="margin-bottom:12px">Commandes préparées sur cet appareil</h2>
      <ul class="cart-items">${past.map((o) => `<li class="cart-item" style="grid-template-columns:1fr"><div><strong>${esc(o.code)}</strong> <span class="muted t-small">· ${new Date(o.date).toLocaleDateString("fr-FR")} · ${esc(o.channel)}</span><p class="ci-meta">${o.items.map((i) => esc(i)).join(" · ")}</p></div></li>`).join("")}</ul></section>` : ""}`;
}

function renderSent() {
  const { code, links, persos } = sent;
  root.innerHTML = `
    <div class="order-done" role="status">
      <p class="t-small muted">Commande</p>
      <p class="order-code">${esc(code)}</p>
      <h2 class="t-sub">Votre message est prêt</h2>
      <p class="measure">${sent.channel === "endpoint" ? "Votre commande a été transmise." : `Il s'est ouvert dans ${sent.channel === "whatsapp" ? "WhatsApp" : "votre messagerie"}. Envoyez-le pour que nous la recevions.`} ${esc(settings().ordering?.note || "")}</p>
      ${persos.length ? `<div class="notice">${icon("image")}<span>Pensez à joindre votre image dans la conversation. ${persos.map((p) => `<a href="${p.url}" download="${esc(p.name)}.jpg">Enregistrer « ${esc(p.name)} »</a>`).join(" · ")}</span></div>` : ""}
      <div class="stack">
        ${links.again ? `<a class="btn btn-secondary" href="${esc(links.again)}" target="_blank" rel="noopener">${icon(sent.channel === "whatsapp" ? "whatsapp" : "mail")}Rouvrir le message</a>` : ""}
        <button class="btn btn-primary" type="button" data-done>J'ai envoyé ma commande : vider le panier</button>
        <button class="btn btn-ghost" type="button" data-back-cart>Revenir au panier</button>
      </div>
    </div>`;
}

function validate(form) {
  let first = null;
  const set = (input, msg) => {
    const err = input.parentElement.querySelector(".error");
    input.setAttribute("aria-invalid", msg ? "true" : "false");
    if (err) { err.hidden = !msg; err.textContent = msg || ""; }
    if (msg && !first) first = input;
  };
  const v = (n) => form.elements[n]?.value.trim() || "";
  set(form.elements.name, v("name").length < 2 ? "Indiquez votre nom." : "");
  set(form.elements.phone, v("phone").replace(/[^\d]/g, "").length < 8 ? "Indiquez un numéro de téléphone complet." : "");
  set(form.elements.city, v("city") ? "" : "Indiquez votre ville.");
  const addr = form.elements.address;
  set(addr, addr.required && !v("address") ? "Indiquez l'adresse de livraison." : "");
  const email = v("email");
  set(form.elements.email, email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? "Vérifiez l'adresse e-mail." : "");
  if (first) first.focus();
  return !first;
}

root.addEventListener("click", async (e) => {
  const step = e.target.closest("[data-step]");
  if (step) {
    const l = cart().find((x) => cartKey(x) === step.dataset.key);
    if (l) setQty(step.dataset.key, l.qty + Number(step.dataset.step));
    return;
  }
  const rm = e.target.closest("[data-remove]");
  if (rm) { removeLine(rm.dataset.remove); toast("Article retiré"); return; }
  if (e.target.closest("[data-done]")) { clearCart(); sent = null; render(); toast("Panier vidé. Merci !"); return; }
  if (e.target.closest("[data-back-cart]")) { sent = null; render(); }
});

root.addEventListener("change", (e) => { if (e.target.name === "reception") toggleAddress(); });

root.addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.target;
  const channel = e.submitter?.dataset.send || (channels().whatsapp ? "whatsapp" : channels().email ? "email" : "endpoint");
  if (!validate(form)) return;
  const f = Object.fromEntries(new FormData(form));
  const rec = receptionOptions().find((r) => r.id === f.reception);
  const customer = { name: f.name.trim(), phone: f.phone.trim(), city: f.city.trim(), address: rec?.id === "delivery" ? (f.address || "").trim() : "", email: (f.email || "").trim(), message: (f.message || "").trim(), reception: f.reception || "" };
  localStorage.setItem(CUSTOMER, JSON.stringify({ ...customer, message: "" }));
  const lines = cart();
  const code = orderCode();
  const text = orderText(code, lines, customer, rec ? rec.label : "à convenir");
  const { det } = totals(lines);
  let again = null;
  if (channel === "endpoint") {
    const btn = e.submitter; btn.disabled = true; btn.textContent = "Envoi en cours…";
    try {
      await postOrder({ code, text, customer, items: lines, date: new Date().toISOString() });
    } catch (err) {
      btn.disabled = false; btn.textContent = "Envoyer la commande";
      toast(`La commande n'est pas partie : ${err.message}. Réessayez ou utilisez WhatsApp.`);
      return;
    }
  } else {
    again = channel === "whatsapp" ? whatsappLink(text) : mailLink(`Commande ${code}`, text);
    if (!again) { toast("Ce moyen d'envoi n'est pas configuré."); return; }
    if (channel === "whatsapp") window.open(again, "_blank", "noopener"); else location.href = again;
  }
  // les images du client sont relues après l'ouverture de WhatsApp (sinon le navigateur bloque la fenêtre)
  const persos = (await Promise.all(lines.filter((l) => l.perso).map((l) => getImage(l.perso)))).filter(Boolean);
  saveOrder({ code, date: Date.now(), channel: channel === "endpoint" ? "formulaire" : channel === "whatsapp" ? "WhatsApp" : "e-mail", items: det.map((d, i) => `${lines[i].qty} × ${d.p.name} (${d.m.name}, ${d.sizeLabel})`) });
  sent = { code, text, channel, links: { again }, persos };
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
});

window.addEventListener("zk:cart", () => { if (!sent) render(); });
render();
