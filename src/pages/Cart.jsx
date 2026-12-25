// Panier et commande : récapitulatif complet envoyé sur WhatsApp, par e-mail ou vers un formulaire en ligne.
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Field, Icon, Stepper } from "../components/ui.jsx";
import { product, categories, cardImage, service, settings, formatPrice, productUrl } from "../lib/data.js";
import { cartKey, setQty, removeLine, clearCart, saveOrder, orders, toggleFavorite } from "../lib/store.js";
import { totals, orderCode, orderText, whatsappLink, mailLink, postOrder, channels } from "../lib/order.js";
import { compteActif, mettreAJour } from "../lib/compte.js";
import { getImage } from "../lib/perso.js";
import { toast } from "../lib/ui.js";
import { useCart, useCompte, useFavorites } from "../hooks.js";

const CUSTOMER = "zk-customer";
const readCustomer = () => { try { return JSON.parse(localStorage.getItem(CUSTOMER)) || {}; } catch { return {}; } };
const s = (n) => (n > 1 ? "s" : "");

export default function Cart() {
  const lines = useCart().filter((l) => product(l.product)), favs = useFavorites();
  const { det, known, sum, count } = totals(lines), ch = channels(), any = ch.whatsapp || ch.email || ch.endpoint, moi = useCompte();
  const passees = orders().filter((o) => (o.compte || null) === (moi?.id || null));
  const [thumbs, setThumbs] = useState({}), [sent, setSent] = useState(null), [errors, setErrors] = useState({}), [busy, setBusy] = useState(false);
  const rec = [service("pickup") && { id: "pickup", ...service("pickup") }, service("delivery") && { id: "delivery", ...service("delivery") }].filter(Boolean), saved = useRef(readCustomer()).current;
  const [reception, setReception] = useState(saved.reception && rec.some((r) => r.id === saved.reception) ? saved.reception : rec[0]?.id || ""), delivery = reception === "delivery", form = useRef(null);

  const persoKey = lines.map((l) => l.perso || "").join();
  useEffect(() => {
    let alive = true;
    Promise.all(lines.filter((l) => l.perso).map(async (l) => [l.perso, (await getImage(l.perso))?.url])).then((pairs) => { if (alive) setThumbs(Object.fromEntries(pairs.filter(([, u]) => u))); });
    return () => { alive = false; };
  }, [persoKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const channel = e.nativeEvent.submitter?.dataset.send || (ch.endpoint ? "endpoint" : ch.whatsapp ? "whatsapp" : "email"), f = Object.fromEntries(new FormData(form.current)), err = {};
    if ((f.name || "").trim().length < 2) err.name = "Indiquez votre nom.";
    if ((f.phone || "").replace(/[^\d]/g, "").length < 8) err.phone = "Indiquez un numéro complet, 8 chiffres au moins.";
    if (!(f.city || "").trim()) err.city = "Indiquez votre ville.";
    if (delivery && !(f.address || "").trim()) err.address = "Indiquez l'adresse de livraison.";
    if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) err.email = "Vérifiez l'adresse e-mail.";
    setErrors(err);
    if (Object.keys(err).length) { form.current.querySelector(`[name="${Object.keys(err)[0]}"]`)?.focus(); return; }
    const r = rec.find((x) => x.id === reception), customer = { name: f.name.trim(), phone: f.phone.trim(), city: f.city.trim(), address: delivery ? (f.address || "").trim() : "", email: (f.email || "").trim(), message: (f.message || "").trim(), reception };
    try { localStorage.setItem(CUSTOMER, JSON.stringify({ ...customer, message: "" })); } catch { /* stockage bloqué */ }
    // connecté : le compte garde les coordonnées de cette commande (l'adresse seulement en livraison)
    if (compteActif()) try { mettreAJour({ name: customer.name, phone: customer.phone, city: customer.city, email: customer.email, reception, ...(delivery ? { address: customer.address } : {}) }); } catch { /* numéro pris par un autre compte : la commande part quand même */ }
    const code = orderCode(), text = orderText(code, lines, customer, r ? r.label : "à convenir");
    let again = null;
    if (channel === "endpoint") {
      setBusy(true);
      try { await postOrder({ code, text, customer, items: lines, date: new Date().toISOString() }); } catch (x) { toast(`La commande n'est pas partie : ${x.message}. Réessayez${ch.whatsapp ? " ou utilisez WhatsApp" : ""}.`); return; } finally { setBusy(false); }
    } else {
      again = channel === "whatsapp" ? whatsappLink(text) : mailLink(`Commande ${code}`, text);
      if (!again) { toast("Ce moyen d'envoi n'est pas configuré."); return; }
      if (channel === "whatsapp") window.open(again, "_blank", "noopener"); else location.href = again;
    }
    const persos = (await Promise.all(lines.filter((l) => l.perso).map((l) => getImage(l.perso)))).filter(Boolean);
    saveOrder({ code, compte: compteActif()?.id || null, date: Date.now(), channel: channel === "endpoint" ? "formulaire" : channel === "whatsapp" ? "WhatsApp" : "e-mail", items: det.map((d, i) => `${lines[i].qty} × ${d.p.name} (${d.detail})`) });
    setSent({ code, channel, again, persos });
    window.scrollTo({ top: 0 });
  };
  const copy = () => navigator.clipboard?.writeText(orderText(orderCode(), lines, { name: "", phone: "" }, rec.find((x) => x.id === reception)?.label || "à convenir")).then(() => toast("Récapitulatif copié"));

  return (
    <div className="container">
      <header className="page-head" style={{ marginBottom: 24 }}><h1 className="t-h1">Panier</h1>{count > 0 && !sent && <p className="muted num">{count} article{s(count)}</p>}</header>
      {sent ? (
        <div className="merci" role="status">
          <h2 className="t-h2">{sent.channel === "endpoint" ? "Votre commande est transmise" : "Votre message est prêt"}</h2>
          <p className="code num">{sent.code}</p>
          <p className="measure">{sent.channel === "endpoint" ? "" : `Il s'est ouvert dans ${sent.channel === "whatsapp" ? "WhatsApp" : "votre messagerie"}. Envoyez-le pour que nous recevions la commande. `}{settings().ordering?.note}</p>
          {sent.persos.length > 0 && <div className="notice" style={{ background: "var(--blanc)" }}><Icon name="image" /><span>Joignez votre image dans la conversation. {sent.persos.map((x) => <a key={x.id} href={x.url} download={`${x.name}.jpg`}>Enregistrer « {x.name} » </a>)}</span></div>}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <button className="btn btn-ink" type="button" onClick={() => { clearCart(); setSent(null); toast("Panier vidé. Merci !"); }}>Commande envoyée, vider le panier</button>
            {sent.again && <a className="btn btn-secondary" href={sent.again} target="_blank" rel="noopener"><Icon name={sent.channel === "whatsapp" ? "whatsapp" : "mail"} />Rouvrir le message</a>}
            <button className="btn btn-ghost" type="button" onClick={() => setSent(null)}>Revenir au panier</button>
          </div>
        </div>
      ) : !lines.length ? (
        <>
          <div className="vide">
            <Icon name="bag" />
            <h2 className="t-sub">Votre panier est vide</h2>
            <p>Choisissez un produit, un motif et une taille, puis ajoutez-le ici.</p>
            <Link className="btn btn-ink" to="/boutique">Voir les produits</Link>
            <div className="vide-liens">{categories().map((c) => <Link key={c.id} className="chip" to={`/boutique?cat=${c.id}`}>{c.short || c.name}</Link>)}</div>
          </div>
          {passees.length > 0 && <section className="section" aria-labelledby="past-t"><h2 id="past-t" className="t-h2" style={{ marginBottom: 16 }}>Commandes préparées sur cet appareil</h2><ul className="liste-pieces">{passees.map((o) => <li key={o.code} style={{ padding: "16px 0" }}><strong>{o.code}</strong> <span className="muted t-small">{new Date(o.date).toLocaleDateString("fr-FR")}, {o.channel}</span><p className="t-small muted">{o.items.join(" · ")}</p></li>)}</ul></section>}
        </>
      ) : (
        <div className="panier">
          <section aria-label="Articles">
            <ul className="articles">
              {lines.map((l, i) => {
                const d = det[i], key = cartKey(l), to = productUrl(d.p, l.motif === "perso" ? "perso" : l.motif, l.size), img = (l.perso && thumbs[l.perso]) || cardImage(d.p, l.motif === "perso" ? d.p.defaultMotif : l.motif).src, on = favs.has(d.p.id);
                return (
                  <li key={key} className="article">
                    <Link to={to} tabIndex={-1} aria-hidden="true"><img src={img} alt="" width="148" height="148" loading="lazy" /></Link>
                    <div>
                      <h3><Link to={to}>{d.p.name}</Link></h3>
                      <p className="t-small muted">{d.detail}{l.options?.pose ? ", pose demandée" : ""}</p>
                      <p className="t-small num" style={{ marginTop: 4 }}>{d.unit == null ? (l.custom ? "Sur devis" : "Prix sur demande") : formatPrice(d.total)}{d.unit != null && l.qty > 1 && <span className="muted t-small" style={{ fontWeight: 400 }}> ({l.qty} × {formatPrice(d.unit)})</span>}</p>
                      <div className="rangee">
                        <Stepper value={l.qty} onChange={(v) => setQty(key, v)} label={`Quantité de ${d.p.name}`} />
                        <button className="icon-btn coeur" type="button" aria-pressed={on} aria-label={on ? "Retirer des favoris" : "Garder en favori"} onClick={() => toast(toggleFavorite(d.p.id) ? "Ajouté aux favoris" : "Retiré des favoris")}><Icon name="heart" /></button>
                        <button className="icon-btn" type="button" aria-label={`Retirer ${d.p.name} du panier`} onClick={() => { removeLine(key); toast("Article retiré"); }}><Icon name="trash" /></button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
            <p className="t-small muted" style={{ marginTop: 16 }}>Votre panier reste enregistré sur cet appareil.</p>
          </section>

          <form className="resume colle" ref={form} noValidate onSubmit={submit} aria-labelledby="sum-t">
            <h2 id="sum-t" className="t-h2">Votre commande</h2>
            <div className="compte num"><span>Articles</span><span>{count}</span></div>
            <div className="compte total num"><span>Total</span><span>{known ? formatPrice(sum) : "à confirmer"}</span></div>
            {!known && <p className="hint">Les prix sur demande et sur mesure sont confirmés avec la commande.</p>}
            {rec.length > 0 && (
              <fieldset style={{ border: 0, padding: 0 }}>
                <legend style={{ marginBottom: 8, padding: 0 }}>Réception</legend>
                <div className="radio-cards">{rec.map((r) => <label key={r.id} className="radio-card"><input type="radio" name="reception" value={r.id} checked={reception === r.id} onChange={() => setReception(r.id)} /><strong>{r.label}</strong><span>{r.text}</span></label>)}</div>
              </fieldset>
            )}
            <p className="t-small muted">{moi ? <>Connecté : {moi.name}. <Link to="/compte">Mon compte</Link></> : <><Link to="/compte">Connectez-vous</Link> pour retrouver vos coordonnées et vos commandes.</>}</p>
            <div className="form-grid">
              <Field id="name" label="Nom et prénom" autoComplete="name" def={saved.name} err={errors.name} />
              <Field id="phone" label="Téléphone" type="tel" inputMode="tel" autoComplete="tel" def={saved.phone} err={errors.phone} />
              <Field id="city" label="Ville" autoComplete="address-level2" def={saved.city} err={errors.city} />
              {delivery && <Field id="address" label="Adresse de livraison" autoComplete="street-address" def={saved.address} err={errors.address} />}
              <Field id="email" label={<>E-mail <span className="muted" style={{ fontWeight: 400 }}>(facultatif)</span></>} type="email" autoComplete="email" def={saved.email} err={errors.email} />
              <div className="field"><label htmlFor="f-message">Message <span className="muted" style={{ fontWeight: 400 }}>(facultatif)</span></label><textarea className="textarea" id="f-message" name="message" placeholder="Une précision sur les mesures, la couleur, la date…" /></div>
            </div>
            {settings().ordering?.note && <div className="notice"><Icon name="info" /><span>{settings().ordering.note}</span></div>}
            {lines.some((l) => l.perso) && <div className="notice"><Icon name="image" /><span>Envoyez le fichier original de votre image juste après votre message, pour une impression nette.</span></div>}
            <div style={{ display: "grid", gap: 10 }}>
              {any && settings().legal?.terms && <p className="hint">En envoyant la commande, vous acceptez nos <Link to="/conditions-de-vente">conditions de vente</Link>.</p>}
              {ch.endpoint && <button className="btn btn-ink btn-lg btn-block" type="submit" data-send="endpoint" disabled={busy}>{busy ? "Envoi en cours…" : "Envoyer la commande"}</button>}
              {ch.whatsapp && <button className={`btn btn-block ${ch.endpoint ? "btn-secondary" : "btn-ink btn-lg"}`} type="submit" data-send="whatsapp"><Icon name="whatsapp" />Envoyer sur WhatsApp</button>}
              {ch.email && <button className={`btn btn-block ${ch.endpoint || ch.whatsapp ? "btn-secondary" : "btn-ink btn-lg"}`} type="submit" data-send="email"><Icon name="mail" />Envoyer par e-mail</button>}
              {!any && <><div className="notice"><Icon name="info" /><span>La commande en ligne ouvre bientôt. Copiez le récapitulatif et <Link to="/contact">contactez-nous</Link>.</span></div><button className="btn btn-secondary btn-block" type="button" onClick={copy}>Copier le récapitulatif</button></>}
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

