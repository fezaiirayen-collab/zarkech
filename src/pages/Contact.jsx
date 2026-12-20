import { Icon } from "../components/ui.jsx";
import { settings, service } from "../lib/data.js";
import { whatsappLink, mailLink, channels } from "../lib/order.js";
import { toast } from "../lib/ui.js";
import { useTitle } from "../hooks.js";

export default function Contact() {
  useTitle("Contact");
  const s = settings(), c = s.contact || {}, shop = s.shop || {};
  const wa = String(c.whatsapp || "").replace(/[^\d]/g, "");
  const strip = (u) => u.replace(/^https?:\/\/(www\.)?/, "");
  const lines = [
    wa && ["whatsapp", "WhatsApp", <a href={`https://wa.me/${wa}`} rel="noopener">{c.whatsapp}</a>],
    c.phone && ["phone", "Téléphone", <a href={`tel:${c.phone.replace(/\s/g, "")}`}>{c.phone}</a>],
    c.email && ["mail", "E-mail", <a href={`mailto:${c.email}`}>{c.email}</a>],
    (shop.address || shop.city) && ["pin", "Atelier", <>{[shop.address, shop.city].filter(Boolean).join(", ")}{shop.mapUrl && <><br /><a href={shop.mapUrl} rel="noopener">Voir sur la carte</a></>}</>],
    shop.hours && ["clock", "Horaires", shop.hours],
    c.instagram && ["instagram", "Instagram", <a href={c.instagram} rel="noopener">{strip(c.instagram)}</a>],
    c.facebook && ["facebook", "Facebook", <a href={c.facebook} rel="noopener">{strip(c.facebook)}</a>],
  ].filter(Boolean);
  const svc = [service("pickup"), service("delivery"), service("installation")].filter(Boolean);
  const ch = channels();

  const submit = (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    if (!f.name.trim() || !f.message.trim()) { toast("Indiquez votre nom et votre message."); return; }
    const text = `Bonjour ${shop.name || "Zarkech"},\n\n${f.message.trim()}\n\n${f.name.trim()}${f.phone.trim() ? ` · ${f.phone.trim()}` : ""}`;
    const via = e.nativeEvent.submitter?.dataset.via || (ch.whatsapp ? "whatsapp" : "email");
    const link = via === "whatsapp" ? whatsappLink(text) : mailLink("Question depuis le site", text);
    if (via === "whatsapp") window.open(link, "_blank", "noopener"); else location.href = link;
    toast("Votre message est prêt : envoyez-le depuis l'application qui s'est ouverte.");
  };

  return (
    <div className="container">
      <header className="shop-head"><div className="shop-head-text">
        <h1 className="t-display">Contact</h1>
        <p className="muted measure">Une question sur un motif, une mesure, une pièce sur mesure ? Écrivez-nous.</p>
      </div></header>
      <div className="contact-grid">
        <div className="stack">
          <ul className="contact-lines">
            {lines.length ? lines.map(([ic, label, val]) => <li key={label}><Icon name={ic} /><div><strong>{label}</strong><br />{val}</div></li>)
              : <li><Icon name="info" /><div>Nos coordonnées seront bientôt en ligne.</div></li>}
          </ul>
          {svc.length > 0 && <><h2 className="t-sub" style={{ marginTop: 24 }}>Réception des commandes</h2>
            <ul className="contact-lines">{svc.map((x) => <li key={x.label}><Icon name={x.label.startsWith("Retrait") ? "store" : x.label.startsWith("Livraison") ? "truck" : "check"} /><div><strong>{x.label}</strong><br />{x.text}</div></li>)}</ul></>}
        </div>
        <form className="summary" noValidate onSubmit={submit} aria-labelledby="form-title">
          <h2 id="form-title" className="t-sub">Écrire un message</h2>
          {!ch.whatsapp && !ch.email ? <div className="notice"><Icon name="info" /><span>Le formulaire de contact ouvre bientôt.</span></div> : <>
            <div className="field"><label htmlFor="c-name">Nom</label><input className="input" id="c-name" name="name" autoComplete="name" required /></div>
            <div className="field"><label htmlFor="c-phone">Téléphone <span className="muted">(facultatif)</span></label><input className="input" id="c-phone" name="phone" type="tel" autoComplete="tel" /></div>
            <div className="field"><label htmlFor="c-msg">Message</label><textarea className="textarea" id="c-msg" name="message" required placeholder="Par exemple : je cherche une paroi de douche de 95 cm avec le motif Lagon." /></div>
            {ch.whatsapp && <button className="btn btn-primary" type="submit" data-via="whatsapp"><Icon name="whatsapp" />Envoyer sur WhatsApp</button>}
            {ch.email && <button className="btn btn-secondary" type="submit" data-via="email"><Icon name="mail" />Envoyer par e-mail</button>}
          </>}
        </form>
      </div>
    </div>
  );
}
