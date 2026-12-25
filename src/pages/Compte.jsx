// Mon compte : se connecter (Google, téléphone, e-mail) ou créer un compte, puis ses coordonnées, ses commandes, ses favoris et son panier.
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Field, Icon } from "../components/ui.jsx";
import { connecter, connecterGoogle, coordonneesConnues, creerCompte, deconnecter, envoyerCode, mettreAJour, motDePasseOublie, suivreCompte, supprimerCompte, verifier } from "../lib/compte.js";
import { STATUTS, suivreCommandes } from "../lib/commandes.js";
import { formatPrice } from "../lib/data.js";
import { disponible } from "../lib/firebase-config.js";
import { messageErreur } from "../lib/firebase.js";
import { toast } from "../lib/ui.js";
import { useCart, useCompte, useFavorites } from "../hooks.js";

const facultatif = (t) => <>{t} <span className="muted" style={{ fontWeight: 400 }}>(facultatif)</span></>;
const lire = (form) => Object.fromEntries(new FormData(form));
const premierChamp = (form, err) => form?.querySelector(`[name="${Object.keys(err)[0]}"]`)?.focus();
const enHaut = () => window.scrollTo({ top: 0 }); // la page change : on repart du haut (« Bonjour… » ou les onglets)
const bienvenue = (c) => { enHaut(); toast(c.name ? `Bonjour ${c.name}` : "Vous êtes connecté"); };

export default function Compte() {
  const moi = useCompte();
  useEffect(() => { suivreCompte(); }, []);
  return <div className="container espace">{moi ? <Espace key={moi.id} moi={moi} /> : <Entree />}</div>;
}

function Entree() {
  const [onglet, setOnglet] = useState("connexion"), [tel, setTel] = useState(false);
  return (
    <div className="espace-entree">
      <header className="page-head" style={{ marginBottom: 24 }}>
        <h1 className="t-h1">Mon compte</h1>
        <p className="muted measure">Vos coordonnées remplissent vos commandes, et vous suivez celles que vous avez envoyées, sur tous vos appareils.</p>
      </header>
      {!disponible ? <div className="notice"><Icon name="info" /><span>Les comptes ouvrent bientôt. Vous pouvez déjà remplir votre <Link to="/panier">panier</Link>.</span></div> : (
        <div className="espace-carte">
          {tel ? <Telephone retour={() => setTel(false)} /> : (
            <>
              <div className="connexions"><Google /><button className="btn btn-secondary btn-lg btn-block" type="button" onClick={() => setTel(true)}><Icon name="phone" />Continuer avec mon téléphone</button></div>
              <p className="ou"><span>ou avec votre e-mail</span></p>
              <div className="segment" role="tablist" aria-label="Compte">
                <button type="button" role="tab" id="t-connexion" aria-selected={onglet === "connexion"} aria-controls="p-compte" onClick={() => setOnglet("connexion")}>Se connecter</button>
                <button type="button" role="tab" id="t-creation" aria-selected={onglet === "creation"} aria-controls="p-compte" onClick={() => setOnglet("creation")}>Créer un compte</button>
              </div>
              <div id="p-compte" role="tabpanel" aria-labelledby={`t-${onglet}`}>{onglet === "connexion" ? <Connexion /> : <Creation />}</div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function Google() {
  const [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const ouvrir = async () => {
    setBusy(true); setErr("");
    try { bienvenue(await connecterGoogle()); } catch (x) { setErr(messageErreur(x)); setBusy(false); }
  };
  return (
    <>
      <button className="btn btn-secondary btn-lg btn-block" type="button" disabled={busy} onClick={ouvrir}>
        <svg className="icon" viewBox="0 0 48 48" aria-hidden="true" focusable="false"><path fill="#EA4335" stroke="none" d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.9-6.9C35.9 2.4 30.5 0 24 0 14.6 0 6.5 5.4 2.6 13.2l8 6.2C12.4 13.7 17.7 9.5 24 9.5z" /><path fill="#4285F4" stroke="none" d="M47 24.6c0-1.6-.2-3.1-.4-4.6H24v9h12.9c-.6 3-2.2 5.500-4.800 7.200l7.700 6C44.400 38 47 31.800 47 24.600z" /><path fill="#FBBC05" stroke="none" d="M10.500 28.600c-.5-1.500-.8-3-.8-4.600s.3-3.100.8-4.600l-8-6.200C.900 16.500 0 20.100 0 24s.9 7.500 2.600 10.800l7.900-6.200z" /><path fill="#34A853" stroke="none" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.700-6c-2.200 1.500-4.900 2.300-8.200 2.300-6.300 0-11.600-4.200-13.500-9.900l-8 6.200C6.500 42.600 14.600 48 24 48z" /></svg>
        {busy ? "Connexion…" : "Continuer avec Google"}
      </button>
      {err && <span className="error" role="alert">{err}</span>}
    </>
  );
}

function Telephone({ retour }) {
  const form = useRef(null), zone = useRef(null), [verifie, setVerifie] = useState(null), [numero, setNumero] = useState(""), [err, setErr] = useState({}), [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const f = lire(form.current), er = {};
    if (!verifie && (f.numero || "").replace(/[^\d]/g, "").length < 8) er.numero = "Indiquez un numéro complet, 8 chiffres au moins.";
    if (verifie && !/^\d{6}$/.test((f.code || "").replace(/\s/g, ""))) er.code = "Le code compte 6 chiffres.";
    setErr(er);
    if (Object.keys(er).length) return premierChamp(form.current, er);
    setBusy(true);
    try {
      if (verifie) bienvenue(await verifie(f.code));
      else { const v = await envoyerCode(f.numero, zone.current); setNumero(f.numero); setVerifie(() => v); }
    } catch (x) { const er2 = { [verifie ? "code" : "numero"]: messageErreur(x) }; setErr(er2); premierChamp(form.current, er2); } finally { setBusy(false); }
  };
  return (
    <form ref={form} className="stack" noValidate onSubmit={submit} aria-label="Connexion par téléphone">
      <h2 className="t-sub">Connexion par téléphone</h2>
      {verifie
        ? <><p className="t-small muted" role="status">Code envoyé par SMS au {numero}.</p><Field key="code" id="code" label="Code à 6 chiffres" inputMode="numeric" autoComplete="one-time-code" maxLength={7} autoFocus err={err.code} /></>
        : <><Field key="numero" id="numero" label="Téléphone" type="tel" inputMode="tel" autoComplete="tel" def={coordonneesConnues().phone} err={err.numero} /><p className="hint">Vous recevez un code par SMS. Hors de Tunisie, ajoutez l'indicatif : +33…</p></>}
      <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={busy}>{busy ? "Un instant…" : verifie ? "Valider le code" : "Recevoir le code"}</button>
      {verifie && <button className="lien-discret" type="button" onClick={() => { setVerifie(null); setErr({}); }}>Changer de numéro ou renvoyer un code</button>}
      <button className="lien-discret" type="button" onClick={retour}>Autres façons de se connecter</button>
      <div ref={zone} />
    </form>
  );
}

function MotDePasse({ label, auto, err, aide }) {
  const [voir, setVoir] = useState(false);
  return (
    <div className="field">
      <label htmlFor="f-password">{label}</label>
      <div className="mdp">
        <input className="input" id="f-password" name="password" type={voir ? "text" : "password"} autoComplete={auto} aria-invalid={err ? "true" : undefined} aria-describedby={err ? "e-password" : aide ? "a-password" : undefined} />
        <button className="mdp-voir" type="button" aria-pressed={voir} aria-label={voir ? "Masquer le mot de passe" : "Afficher le mot de passe"} onClick={() => setVoir((v) => !v)}>{voir ? "Masquer" : "Afficher"}</button>
      </div>
      {err ? <span className="error" id="e-password">{err}</span> : aide && <span className="hint" id="a-password">{aide}</span>}
    </div>
  );
}

function Connexion() {
  const form = useRef(null), [err, setErr] = useState({}), [busy, setBusy] = useState(false), [envoye, setEnvoye] = useState("");
  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const f = lire(form.current), er = {};
    if (!(f.email || "").trim()) er.email = "Indiquez votre e-mail.";
    if (!f.password) er.password = "Indiquez votre mot de passe.";
    setErr(er);
    if (Object.keys(er).length) return premierChamp(form.current, er);
    setBusy(true);
    try { bienvenue(await connecter(f.email, f.password)); }
    catch (x) { const er2 = { [x.code === "auth/invalid-email" ? "email" : "password"]: messageErreur(x) }; setErr(er2); premierChamp(form.current, er2); }
    finally { setBusy(false); }
  };
  const oubli = async () => {
    const email = (lire(form.current).email || "").trim();
    if (!email) { const er = { email: "Indiquez votre e-mail, puis touchez « Mot de passe oublié ? »." }; setErr(er); return premierChamp(form.current, er); }
    setErr({});
    try { await motDePasseOublie(email); setEnvoye(email); } catch (x) { if (x.code === "auth/user-not-found") setEnvoye(email); else setErr({ email: messageErreur(x) }); }
  };
  return (
    <form ref={form} className="stack" noValidate onSubmit={submit} aria-label="Se connecter">
      <Field id="email" label="E-mail" type="email" autoComplete="username" err={err.email} />
      <MotDePasse label="Mot de passe" auto="current-password" err={err.password} />
      <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={busy}>{busy ? "Connexion…" : "Se connecter"}</button>
      {envoye
        ? <div className="notice" role="status"><Icon name="mail" /><span>Si un compte existe avec {envoye}, un e-mail vient de partir pour choisir un nouveau mot de passe. Regardez aussi dans les indésirables.</span></div>
        : <button className="lien-discret" type="button" onClick={oubli}>Mot de passe oublié ?</button>}
    </form>
  );
}

function Creation() {
  const form = useRef(null), [err, setErr] = useState({}), [busy, setBusy] = useState(false), connu = useRef(coordonneesConnues()).current;
  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const f = lire(form.current), er = verifier(f);
    setErr(er);
    if (Object.keys(er).length) return premierChamp(form.current, er);
    setBusy(true);
    try { await creerCompte(f); enHaut(); toast("Compte créé"); }
    catch (x) { const er2 = { [x.code === "auth/weak-password" ? "password" : "email"]: messageErreur(x) }; setErr(er2); premierChamp(form.current, er2); }
    finally { setBusy(false); }
  };
  return (
    <form ref={form} className="stack" noValidate onSubmit={submit} aria-label="Créer un compte">
      <Field id="name" label="Nom et prénom" autoComplete="name" def={connu.name} err={err.name} />
      <Field id="phone" label="Téléphone" type="tel" inputMode="tel" autoComplete="tel" def={connu.phone} err={err.phone} />
      <Field id="email" label="E-mail" type="email" autoComplete="email" def={connu.email} err={err.email} />
      <Field id="city" label={facultatif("Ville")} autoComplete="address-level2" def={connu.city} />
      <Field id="address" label={facultatif("Adresse")} autoComplete="street-address" def={connu.address} />
      <MotDePasse label="Mot de passe" auto="new-password" err={err.password} aide="8 caractères au moins." />
      <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={busy}>{busy ? "Création…" : "Créer mon compte"}</button>
    </form>
  );
}

function Commandes() {
  const [liste, setListe] = useState(null), [err, setErr] = useState("");
  useEffect(() => suivreCommandes((l) => { setListe(l); setErr(""); }, (e) => setErr(messageErreur(e))), []);
  if (err) return <p className="t-small error" role="alert">{err}</p>;
  if (!liste) return <p className="t-small muted">Chargement…</p>;
  if (!liste.length) return <p className="t-small muted">Les commandes que vous envoyez apparaîtront ici.</p>;
  return (
    <ul className="liste-pieces">{liste.map((o) => (
      <li key={o.code} style={{ padding: "10px 0" }}>
        <strong className="num">{o.code}</strong> <span className="muted t-small">{new Date(o.date).toLocaleDateString("fr-FR")}, {STATUTS[o.status] || o.status}</span>
        <p className="t-small muted">{o.items.map((i) => `${i.qty} × ${i.name} (${[i.motif, i.size].filter(Boolean).join(", ")})`).join(" · ")}</p>
        <p className="t-small num">{o.total == null ? "Prix à confirmer" : formatPrice(o.total)}</p>
      </li>
    ))}</ul>
  );
}

function Espace({ moi }) {
  const form = useRef(null), [err, setErr] = useState({}), [busy, setBusy] = useState(false), favs = useFavorites(), articles = useCart().reduce((n, l) => n + l.qty, 0);
  const enregistrer = async (e) => {
    e.preventDefault();
    if (busy) return;
    const f = lire(form.current), er = verifier(f, { inscription: false });
    setErr(er);
    if (Object.keys(er).length) return premierChamp(form.current, er);
    setBusy(true);
    try { await mettreAJour({ name: f.name, phone: f.phone, email: f.email, city: f.city, address: f.address }); toast("Coordonnées enregistrées"); }
    catch (x) { toast(messageErreur(x)); } finally { setBusy(false); }
  };
  const sortir = async () => { try { await deconnecter(); enHaut(); toast("Vous êtes déconnecté"); } catch (x) { toast(messageErreur(x)); } };
  const supprimer = async () => {
    if (!confirm("Supprimer votre compte, vos coordonnées et vos favoris ? C'est définitif. Les commandes déjà envoyées restent chez Zarkesh.")) return;
    try { await supprimerCompte(); enHaut(); toast("Compte supprimé"); } catch (x) { toast(messageErreur(x)); }
  };
  return (
    <>
      <header className="page-head espace-tete">
        <div><h1 className="t-h1">Bonjour {moi.name}</h1>{moi.acces && <p className="muted">Connexion par {moi.acces}</p>}</div>
        <button className="btn btn-secondary" type="button" onClick={sortir}><Icon name="logout" />Se déconnecter</button>
      </header>
      <div className="espace-grille">
        <section className="espace-carte" aria-labelledby="coord-t">
          <div><h2 id="coord-t" className="t-sub">Mes coordonnées</h2><p className="t-small muted">{moi.name && moi.phone ? "Elles remplissent vos commandes." : "Complétez-les : elles rempliront vos commandes."}</p></div>
          <form ref={form} className="stack" noValidate onSubmit={enregistrer} aria-labelledby="coord-t">
            <Field id="name" label="Nom et prénom" autoComplete="name" def={moi.name} err={err.name} />
            <Field id="phone" label="Téléphone" type="tel" inputMode="tel" autoComplete="tel" def={moi.phone} err={err.phone} />
            <Field id="email" label={facultatif("E-mail de contact")} type="email" autoComplete="email" def={moi.email} err={err.email} />
            <Field id="city" label={facultatif("Ville")} autoComplete="address-level2" def={moi.city} />
            <Field id="address" label={facultatif("Adresse")} autoComplete="street-address" def={moi.address} />
            <button className="btn btn-ink" type="submit" disabled={busy}>{busy ? "Enregistrement…" : "Enregistrer"}</button>
          </form>
        </section>
        <div className="espace-cote">
          <section className="espace-carte" aria-labelledby="cmd-t"><h2 id="cmd-t" className="t-sub">Mes commandes</h2><Commandes /></section>
          <nav className="espace-liens" aria-label="Raccourcis du compte">
            <Link to="/favoris"><Icon name="heart" /><span>Mes favoris</span><span className="muted num">{favs.size}</span><Icon name="chevron-right" /></Link>
            <Link to="/panier"><Icon name="bag" /><span>Mon panier</span><span className="muted num">{articles}</span><Icon name="chevron-right" /></Link>
          </nav>
        </div>
      </div>
      <p style={{ marginTop: 32 }}><button className="lien-discret" type="button" onClick={supprimer}>Supprimer mon compte</button></p>
    </>
  );
}
