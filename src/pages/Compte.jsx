// Mon compte : se connecter ou créer un compte, puis ses coordonnées, ses commandes, ses favoris et son panier.
// Le compte est gardé sur l'appareil (pas de base de données pour le moment) : la page le dit clairement.
import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Field, Icon } from "../components/ui.jsx";
import { aDesComptes, connecter, creerCompte, deconnecter, mettreAJour, supprimerCompte, verifier } from "../lib/compte.js";
import { orders } from "../lib/store.js";
import { toast } from "../lib/ui.js";
import { useCart, useCompte, useFavorites } from "../hooks.js";

const facultatif = (t) => <>{t} <span className="muted" style={{ fontWeight: 400 }}>(facultatif)</span></>;
const lire = (form) => Object.fromEntries(new FormData(form));
const premierChamp = (form, err) => form.querySelector(`[name="${Object.keys(err)[0]}"]`)?.focus();
const enHaut = () => window.scrollTo({ top: 0 }); // la page change : on repart du haut (« Bonjour… » ou les onglets)

export default function Compte() {
  const moi = useCompte();
  return <div className="container espace">{moi ? <Espace key={moi.id} moi={moi} /> : <Entree />}</div>;
}

function Entree() {
  const [onglet, setOnglet] = useState(aDesComptes() ? "connexion" : "creation");
  return (
    <div className="espace-entree">
      <header className="page-head" style={{ marginBottom: 24 }}>
        <h1 className="t-h1">Mon compte</h1>
        <p className="muted measure">Vos coordonnées remplissent vos commandes, et vous retrouvez celles que vous avez envoyées.</p>
      </header>
      <div className="espace-carte">
        <div className="segment" role="tablist" aria-label="Compte">
          <button type="button" role="tab" id="t-connexion" aria-selected={onglet === "connexion"} aria-controls="p-compte" onClick={() => setOnglet("connexion")}>Se connecter</button>
          <button type="button" role="tab" id="t-creation" aria-selected={onglet === "creation"} aria-controls="p-compte" onClick={() => setOnglet("creation")}>Créer un compte</button>
        </div>
        <div id="p-compte" role="tabpanel" aria-labelledby={`t-${onglet}`}>
          {onglet === "connexion" ? <Connexion versCreation={() => setOnglet("creation")} /> : <Creation />}
        </div>
        <div className="notice"><Icon name="info" /><span>Votre compte est gardé sur cet appareil : il ne se retrouve pas sur un autre téléphone ou ordinateur. Rien n'est envoyé à Zarkesh avant une commande.</span></div>
      </div>
    </div>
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

function Connexion({ versCreation }) {
  const form = useRef(null), [err, setErr] = useState({}), [busy, setBusy] = useState(false), [oubli, setOubli] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const f = lire(form.current), er = {};
    if (!(f.identifiant || "").trim()) er.identifiant = "Indiquez votre e-mail ou votre numéro.";
    if (!f.password) er.password = "Indiquez votre mot de passe.";
    setErr(er);
    if (Object.keys(er).length) return premierChamp(form.current, er);
    setBusy(true);
    try { const c = await connecter(f.identifiant, f.password); enHaut(); toast(`Bonjour ${c.name}`); }
    catch (x) { const er2 = { [x.champ || "password"]: x.message }; setErr(er2); if (x.oubli) setOubli(true); premierChamp(form.current, er2); }
    finally { setBusy(false); }
  };
  const effacer = () => {
    const id = lire(form.current).identifiant;
    if (!id || !confirm("Effacer ce compte et ses commandes de cet appareil ? Vous pourrez ensuite en créer un nouveau.")) return;
    supprimerCompte(id); toast("Compte effacé de cet appareil"); versCreation();
  };
  return (
    <form ref={form} className="stack" noValidate onSubmit={submit} aria-label="Se connecter">
      <Field id="identifiant" label="E-mail ou téléphone" autoComplete="username" err={err.identifiant} />
      <MotDePasse label="Mot de passe" auto="current-password" err={err.password} />
      <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={busy}>{busy ? "Connexion…" : "Se connecter"}</button>
      {oubli ? (
        <div className="notice" role="status"><Icon name="info" /><span>Mot de passe oublié ? Votre compte est gardé sur cet appareil : il ne peut pas vous être renvoyé par e-mail. Vous pouvez l'effacer d'ici, puis en créer un nouveau. <button className="lien-discret" type="button" onClick={effacer}>Effacer ce compte</button></span></div>
      ) : <button className="lien-discret" type="button" onClick={() => setOubli(true)}>Mot de passe oublié ?</button>}
    </form>
  );
}

function Creation() {
  const form = useRef(null), [err, setErr] = useState({}), [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const f = lire(form.current), er = verifier(f);
    setErr(er);
    if (Object.keys(er).length) return premierChamp(form.current, er);
    setBusy(true);
    try { await creerCompte(f); enHaut(); toast("Compte créé"); }
    catch (x) { const er2 = { phone: x.message }; setErr(er2); premierChamp(form.current, er2); }
    finally { setBusy(false); }
  };
  return (
    <form ref={form} className="stack" noValidate onSubmit={submit} aria-label="Créer un compte">
      <Field id="name" label="Nom et prénom" autoComplete="name" err={err.name} />
      <Field id="phone" label="Téléphone" type="tel" inputMode="tel" autoComplete="tel" err={err.phone} />
      <Field id="email" label={facultatif("E-mail")} type="email" autoComplete="email" err={err.email} />
      <Field id="city" label={facultatif("Ville")} autoComplete="address-level2" />
      <Field id="address" label={facultatif("Adresse")} autoComplete="street-address" />
      <MotDePasse label="Mot de passe" auto="new-password" err={err.password} aide="8 caractères au moins." />
      <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={busy}>{busy ? "Création…" : "Créer mon compte"}</button>
    </form>
  );
}

function Espace({ moi }) {
  const form = useRef(null), [err, setErr] = useState({}), favs = useFavorites(), articles = useCart().reduce((n, l) => n + l.qty, 0);
  const commandes = orders().filter((o) => o.compte === moi.id);
  const enregistrer = (e) => {
    e.preventDefault();
    const f = lire(form.current), er = verifier(f, { motDePasse: false });
    setErr(er);
    if (Object.keys(er).length) return premierChamp(form.current, er);
    try { mettreAJour({ name: f.name.trim(), phone: f.phone.trim(), email: (f.email || "").trim(), city: (f.city || "").trim(), address: (f.address || "").trim() }); toast("Coordonnées enregistrées"); }
    catch (x) { setErr({ phone: x.message }); }
  };
  const supprimer = () => { if (confirm("Supprimer votre compte et ses commandes de cet appareil ? C'est définitif.")) { supprimerCompte(); enHaut(); toast("Compte supprimé"); } };
  return (
    <>
      <header className="page-head espace-tete">
        <div><h1 className="t-h1">Bonjour {moi.name}</h1><p className="muted">Votre compte, sur cet appareil.</p></div>
        <button className="btn btn-secondary" type="button" onClick={() => { deconnecter(); enHaut(); toast("Vous êtes déconnecté"); }}><Icon name="logout" />Se déconnecter</button>
      </header>
      <div className="espace-grille">
        <section className="espace-carte" aria-labelledby="coord-t">
          <div><h2 id="coord-t" className="t-sub">Mes coordonnées</h2><p className="t-small muted">Elles remplissent vos commandes.</p></div>
          <form ref={form} className="stack" noValidate onSubmit={enregistrer} aria-labelledby="coord-t">
            <Field id="name" label="Nom et prénom" autoComplete="name" def={moi.name} err={err.name} />
            <Field id="phone" label="Téléphone" type="tel" inputMode="tel" autoComplete="tel" def={moi.phone} err={err.phone} />
            <Field id="email" label={facultatif("E-mail")} type="email" autoComplete="email" def={moi.email} err={err.email} />
            <Field id="city" label={facultatif("Ville")} autoComplete="address-level2" def={moi.city} />
            <Field id="address" label={facultatif("Adresse")} autoComplete="street-address" def={moi.address} />
            <button className="btn btn-ink" type="submit">Enregistrer</button>
          </form>
        </section>
        <div className="espace-cote">
          <section className="espace-carte" aria-labelledby="cmd-t">
            <h2 id="cmd-t" className="t-sub">Mes commandes</h2>
            {commandes.length ? (
              <ul className="liste-pieces">{commandes.map((o) => <li key={o.code} style={{ padding: "10px 0" }}><strong className="num">{o.code}</strong> <span className="muted t-small">{new Date(o.date).toLocaleDateString("fr-FR")}, {o.channel}</span><p className="t-small muted">{o.items.join(" · ")}</p></li>)}</ul>
            ) : <p className="t-small muted">Les commandes que vous envoyez apparaîtront ici.</p>}
          </section>
          <nav className="espace-liens" aria-label="Raccourcis du compte">
            <Link to="/favoris"><Icon name="heart" /><span>Mes favoris</span><span className="muted num">{favs.size}</span><Icon name="chevron-right" /></Link>
            <Link to="/panier"><Icon name="bag" /><span>Mon panier</span><span className="muted num">{articles}</span><Icon name="chevron-right" /></Link>
          </nav>
        </div>
      </div>
      <p style={{ marginTop: 32 }}><button className="lien-discret" type="button" onClick={supprimer}>Supprimer mon compte de cet appareil</button></p>
    </>
  );
}
