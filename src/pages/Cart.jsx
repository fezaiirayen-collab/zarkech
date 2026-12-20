// Panier et commande : récapitulatif complet envoyé sur WhatsApp, par e-mail ou vers un formulaire en ligne.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Icon } from "../components/ui.jsx";
import { product, cardImage, service, settings, formatPrice, productUrl } from "../lib/data.js";
import { cartKey, setQty, removeLine, clearCart, saveOrder, orders } from "../lib/store.js";
import { totals, orderCode, orderText, whatsappLink, mailLink, postOrder, channels } from "../lib/order.js";
import { getImage } from "../lib/perso.js";
import { toast } from "../lib/ui.js";
import { useCart, useTitle } from "../hooks.js";

const CUSTOMER = "zk-customer";
const readCustomer = () => { try { return JSON.parse(localStorage.getItem(CUSTOMER)) || {}; } catch { return {}; } };

export default function Cart() {
  useTitle("Panier");
  const lines = useCart().filter((l) => product(l.product));
  const { det, known, sum, count } = totals(lines);
  const [thumbs, setThumbs] = useState({});
  const [sent, setSent] = useState(null);
  const [errors, setErrors] = useState({});
  const rec = [service("pickup") && { id: "pickup", ...service("pickup") }, service("delivery") && { id: "delivery", ...service("delivery") }].filter(Boolean);
  const saved = readCustomer();
  const [reception, setReception] = useState(saved.reception && rec.some((r) => r.id === saved.reception) ? saved.reception : rec[0]?.id || "");
  const ch = channels();
  const any = ch.whatsapp || ch.email || ch.endpoint;
  const delivery = reception === "delivery" || (!rec.length && false);

  useEffect(() => {
    let alive = true;
    Promise.all(lines.filter((l) => l.perso).map(async (l) => [l.perso, (await getImage(l.perso))?.url])).then((pairs) => { if (alive) setThumbs(Object.fromEntries(pairs.filter(([, u]) => u))); });
    return () => { alive = false; };
  }, [lines.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (e) => {
    e.preventDefault();
    const channel = e.nativeEvent.submitter?.dataset.send || (ch.whatsapp ? "whatsapp" : ch.email ? "email" : "endpoint");
    const f = Object.fromEntries(new FormData(e.currentTarget));
    const err = {};
    if ((f.name || "").trim().length < 2) err.name = "Indiquez votre nom.";
    if ((f.phone || "").replace(/[^\d]/g, "").length < 8) err.phone = "Indiquez un numéro de téléphone complet.";
    if (!(f.city || "").trim()) err.city = "Indiquez votre ville.";
    if (delivery && !(f.address || "").trim()) err.address = "Indiquez l'adresse de livraison.";
    if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) err.email = "Vérifiez l'adresse e-mail.";
    setErrors(err);
    if (Object.keys(err).length) { e.currentTarget.querySelector(`[name="${Object.keys(err)[0]}"]`)?.focus(); return; }
    const r = rec.find((x) => x.id === reception);
    const customer = { name: f.name.trim(), phone: f.phone.trim(), city: f.city.trim(), address: delivery ? (f.address || "").trim() : "", email: (f.email || "").trim(), message: (f.message || "").trim(), reception };
    localStorage.setItem(CUSTOMER, JSON.stringify({ ...customer, message: "" }));
    const code = orderCode();
    const text = orderText(code, lines, customer, r ? r.label : "à convenir");
    let again = null;
    if (channel === "endpoint") {
      try { await postOrder({ code, text, customer, items: lines, date: new Date().toISOString() }); }
      catch (x) { toast(`La commande n'est pas partie : ${x.message}. Réessayez ou utilisez WhatsApp.`); return; }
    } else {
      again = channel === "whatsapp" ? whatsappLink(text) : mailLink(`Commande ${code}`, text);
      if (!again) { toast("Ce moyen d'envoi n'est pas configuré."); return; }
      if (channel === "whatsapp") window.open(again, "_blank", "noopener"); else location.href = again;
    }
    const persos = (await Promise.all(lines.filter((l) => l.perso).map((l) => getImage(l.perso)))).filter(Boolean);
    saveOrder({ code, date: Date.now(), channel: channel === "endpoint" ? "formulaire" : channel === "whatsapp" ? "WhatsApp" : "e-mail", items: det.map((d, i) => `${lines[i].qty} × ${d.p.name} (${d.m.name}, ${d.sizeLabel})`) });
    setSent({ code, channel, again, persos });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="container">
      <header className="shop-head"><div className="shop-head-text"><h1 className="t-display">Panier</h1>{count > 0 && <p className="muted">{count} pièce{count > 1 ? "s" : ""}</p>}</div></header>

      {sent ? (
        <div className="order-done" role="status">
          <p className="t-small muted">Commande</p>
          <p className="order-code">{sent.code}</p>
          <h2 className="t-sub">Votre message est prêt</h2>
          <p className="measure">{sent.channel === "endpoint" ? "Votre commande a été transmise." : `Il s'est ouvert dans ${sent.channel === "whatsapp" ? "WhatsApp" : "votre messagerie"}. Envoyez-le pour que nous la recevions.`} {settings().ordering?.note}</p>
          {sent.persos.length > 0 && <div className="notice"><Icon name="image" /><span>Pensez à joindre votre image dans la conversation. {sent.persos.map((x) => <a key={x.id} href={x.url} download={`${x.name}.jpg`}>Enregistrer « {x.name} » </a>)}</span></div>}
          <div className="stack">
            {sent.again && <a className="btn btn-secondary" href={sent.again} target="_blank" rel="noopener"><Icon name={sent.channel === "whatsapp" ? "whatsapp" : "mail"} />Rouvrir le message</a>}
            <button className="btn btn-primary" type="button" onClick={() => { clearCart(); setSent(null); toast("Panier vidé. Merci !"); }}>J'ai envoyé ma commande : vider le panier</button>
            <button className="btn btn-ghost" type="button" onClick={() => setSent(null)}>Revenir au panier</button>
          </div>
        </div>
      ) : !lines.length ? (
        <>
          <div className="empty"><p className="t-sub">Votre panier est vide</p><p>Choisissez une pièce, un motif et une taille, puis ajoutez-la ici.</p><Link className="btn btn-primary" to="/boutique">Voir la boutique</Link></div>
          {orders().length > 0 && (
            <section className="section" aria-labelledby="past-title"><h2 id="past-title" className="t-sub" style={{ marginBottom: 12 }}>Commandes préparées sur cet appareil</h2>
              <ul className="cart-items">{orders().map((o) => <li key={o.code} className="cart-item" style={{ gridTemplateColumns: "1fr" }}><div><strong>{o.code}</strong> <span className="muted t-small">· {new Date(o.date).toLocaleDateString("fr-FR")} · {o.channel}</span><p className="ci-meta">{o.items.join(" · ")}</p></div></li>)}</ul></section>
          )}
        </>
      ) : (
        <div className="cart-layout">
          <section aria-label="Articles">
            <ul className="cart-items">
              {lines.map((l, i) => {
                const d = det[i], key = cartKey(l);
                const to = productUrl(d.p, l.motif === "perso" ? "perso" : l.motif, l.size);
                const img = (l.perso && thumbs[l.perso]) || cardImage(d.p, l.motif === "perso" ? d.p.defaultMotif : l.motif).src;
                return (
                  <li key={key} className="cart-item">
                    <Link to={to}><img src={img} alt="" width="120" height="120" loading="lazy" /></Link>
                    <div>
                      <h3><Link to={to}>{d.p.name}</Link></h3>
                      <p className="ci-meta">{d.m.name} · {d.sizeLabel}{l.options?.pose ? " · Pose" : ""}</p>
                      <p className="t-small"><strong>{d.unit == null ? (l.custom ? "Sur devis" : "Prix sur demande") : formatPrice(d.total)}</strong>{d.unit != null && l.qty > 1 && <span className="muted"> ({l.qty} × {formatPrice(d.unit)})</span>}</p>
                      <div className="ci-row">
                        <div className="stepper" aria-label={`Quantité de ${d.p.name}`}>
                          <button type="button" onClick={() => setQty(key, l.qty - 1)} aria-label="Retirer une pièce"><Icon name="minus" /></button>
                          <output>{l.qty}</output>
                          <button type="button" onClick={() => setQty(key, l.qty + 1)} aria-label="Ajouter une pièce"><Icon name="plus" /></button>
                        </div>
                        <button className="btn btn-ghost btn-sm" type="button" onClick={() => { removeLine(key); toast("Article retiré"); }}><Icon name="trash" />Retirer</button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
            <p className="t-small muted" style={{ marginTop: 16 }}>Votre panier reste enregistré sur cet appareil.</p>
          </section>

          <form className="summary" noValidate onSubmit={submit} aria-labelledby="sum-title">
            <h2 id="sum-title" className="t-sub">Votre commande</h2>
            <div className="sum-line"><span>{count} pièce{count > 1 ? "s" : ""}</span><span>{known ? formatPrice(sum) : "à confirmer"}</span></div>
            <div className="sum-line sum-total"><span>Total</span><span>{known ? formatPrice(sum) : "à confirmer"}</span></div>
            {!known && <p className="hint">Certains prix sont confirmés avec la commande (sur demande ou sur mesure).</p>}
            {rec.length > 0 && (
              <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0 }}>
                <legend className="t-small" style={{ fontWeight: 700, marginBottom: 8 }}>Réception</legend>
                <div className="radio-cards">{rec.map((r) => <label key={r.id} className="radio-card"><input type="radio" name="reception" value={r.id} checked={reception === r.id} onChange={() => setReception(r.id)} /><strong>{r.label}</strong><span>{r.text}</span></label>)}</div>
              </fieldset>
            )}
            <div className="form-grid">
              <Field id="name" label="Nom et prénom" autoComplete="name" def={saved.name} err={errors.name} />
              <Field id="phone" label="Téléphone" type="tel" inputMode="tel" autoComplete="tel" def={saved.phone} err={errors.phone} />
              <Field id="city" label="Ville" autoComplete="address-level2" def={saved.city} err={errors.city} />
              {delivery && <Field id="address" label="Adresse de livraison" autoComplete="street-address" def={saved.address} err={errors.address} />}
              <Field id="email" label={<>E-mail <span className="muted">(facultatif)</span></>} type="email" autoComplete="email" def={saved.email} err={errors.email} />
              <div className="field"><label htmlFor="f-message">Message <span className="muted">(facultatif)</span></label><textarea className="textarea" id="f-message" name="message" placeholder="Une précision sur les mesures, la couleur, la date…" /></div>
            </div>
            {settings().ordering?.note && <div className="notice"><Icon name="info" /><span>{settings().ordering.note}</span></div>}
            {lines.some((l) => l.perso) && <div className="notice"><Icon name="image" /><span>Votre image : envoyez le fichier original juste après votre message, pour une impression nette.</span></div>}
            <div className="stack">
              {ch.endpoint && <button className="btn btn-primary btn-block" type="submit" data-send="endpoint">Envoyer la commande</button>}
              {ch.whatsapp && <button className={`btn ${ch.endpoint ? "btn-secondary" : "btn-primary"} btn-block`} type="submit" data-send="whatsapp"><Icon name="whatsapp" />Envoyer sur WhatsApp</button>}
              {ch.email && <button className="btn btn-secondary btn-block" type="submit" data-send="email"><Icon name="mail" />Envoyer par e-mail</button>}
              {!any && <div className="notice"><Icon name="info" /><span>La commande en ligne ouvre bientôt. En attendant, <Link to="/contact">contactez-nous</Link> avec le récapitulatif ci-dessus.</span></div>}
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function Field({ id, label, def, err, type = "text", ...rest }) {
  return (
    <div className="field">
      <label htmlFor={`f-${id}`}>{label}</label>
      <input className="input" id={`f-${id}`} name={id} type={type} defaultValue={def || ""} aria-invalid={err ? "true" : "false"} {...rest} />
      {err && <span className="error">{err}</span>}
    </div>
  );
}
