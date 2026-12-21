// Les quatre façons de voir un produit : une ligne d'icônes au trait, juste sous la grande photo.
// « Photos » et « 3D » changent ce que montre le cadre ; « Chez moi » et « VR » ouvrent une visite.
import { Icon } from "./ui.jsx";

export default function Vues({ vue, onPhotos, on3d, onChezMoi, onVR }) {
  const liste = [
    { id: "photos", nom: "Photos", icone: "photos", action: onPhotos },
    { id: "3d", nom: "3D", icone: "tour", action: on3d },
    { nom: "Chez moi", icone: "ar", action: onChezMoi },
    { nom: "VR", icone: "vr", action: onVR },
  ];
  return (
    <div className="vues" role="group" aria-label="Voir le produit">
      {liste.map(({ id, nom, icone, action }) => (
        <button key={nom} type="button" className="vue" aria-pressed={id ? vue === id : undefined} onClick={action}><Icon name={icone} /><span>{nom}</span></button>
      ))}
    </div>
  );
}
