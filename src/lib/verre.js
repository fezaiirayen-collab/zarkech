// Vrai verre teinté pour les modèles 3D.
// Un fichier GLB ne sait que superposer une couleur à demi opaque. Ici, chaque vitre multiplie ce qui est derrière elle par sa teinte,
// puis pose ses reflets : deux épaisseurs foncent comme dans la réalité, et l'ordre d'affichage ne compte plus.
// La fonction clone les matières du modèle sans importer three : elle sert donc aussi dans la scène de model-viewer.
// Le fond de la scène doit être opaque : il n'y a rien à multiplier devant un fond transparent.

// numéros de three.js : 5 = mélange libre, 100 = addition, 200 = zéro, 201 = un, 202 = couleur de la source, 203 = un moins cette couleur
const MULTIPLIE = { blending: 5, blendEquation: 100, blendSrc: 200, blendDst: 202, blendSrcAlpha: 200, blendDstAlpha: 201 };
const POSE = { blending: 5, blendEquation: 100, blendSrc: 201, blendDst: 203, blendSrcAlpha: 200, blendDstAlpha: 201 };

const TEINTE = `#include <dithering_fragment>
{
  float ci = abs( dot( normalize( vNormal ), normalize( vViewPosition ) ) );
  float ct = sqrt( 1.0 - ( 1.0 - ci * ci ) / 2.31 ); // de biais, la lumière traverse plus de verre
  float encre = clamp( ( diffuseColor.a - uOpacite ) / ( 1.0 - uOpacite ), 0.0, 1.0 );
  gl_FragColor = vec4( pow( uTeinte, vec3( uFilm / ( 2.2 * ct ) ) ) * ( 1.0 - 0.94 * encre ), 1.0 );
}`;

// L'écran code la lumière en gamma : y ajouter un faible reflet tel quel voilerait le verre de blanc. On ajoute ce qu'il faut pour
// obtenir la bonne somme sur un ton moyen (0,45 à l'écran, soit 0,1726 en lumière).
const REFLET = `{
  vec3 lumiere = max( gl_FragColor.rgb, vec3( 0.0 ) );
  gl_FragColor.rgb = clamp( ( pow( lumiere + 0.1726, vec3( 0.4545 ) ) - 0.45 ) / 0.55, 0.0, 1.0 );
}`;

/**
 * Remplace les vitres d'un modèle (matières qui portent une « teinte ») par du vrai verre.
 * film : contraste du décor quand ses images sont déjà développées comme une photo (1 = aucun) ; la teinte suit la même courbe.
 * @returns {{ nombre: number, remettre: () => void }} nombre de vitres traitées (0 pour un modèle sans verre teinté) ; remettre() rend les matières du fichier
 */
export function vraiVerre(racine, { reflets = 1.7, env = null, film = 1 } = {}) { // 1,7 : le verre a deux faces, chacune renvoie un reflet
  const vitres = [], defaire = [];
  racine.traverse((o) => { if (o.isMesh && o.material?.userData?.teinte && !o.userData.verre) vitres.push(o); });
  for (const o of vitres) {
    const origine = { material: o.material, renderOrder: o.renderOrder, castShadow: o.castShadow, receiveShadow: o.receiveShadow, userData: o.userData };
    const { teinte, opacite } = o.material.userData;
    const dessus = /plateau/.test(o.name) || /plateau/.test(o.parent?.name) ? 2 : 0; // le plateau se pose après les pieds
    const t = o.material.clone(), r = o.material.clone();
    Object.assign(t, MULTIPLIE, { transparent: true, depthWrite: false, toneMapped: false, name: `${o.material.name}-teinte` });
    t.onBeforeCompile = (s) => {
      s.uniforms.uTeinte = { value: teinte };
      s.uniforms.uOpacite = { value: opacite };
      s.uniforms.uFilm = { value: film };
      s.fragmentShader = `uniform vec3 uTeinte;\nuniform float uOpacite, uFilm;\n${s.fragmentShader.replace("#include <dithering_fragment>", TEINTE)}`;
    };
    t.customProgramCacheKey = () => "zarkesh-verre";
    Object.assign(r, POSE, { transparent: true, depthWrite: false, opacity: 1, map: null, roughness: 0.03, envMapIntensity: reflets, toneMapped: false, name: `${o.material.name}-reflets` });
    r.color.setRGB(0, 0, 0);
    r.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace("#include <colorspace_fragment>", REFLET); };
    r.customProgramCacheKey = () => "zarkesh-reflet";
    if (env) r.envMap = env;
    const reflet = o.clone(false);
    o.material = t; reflet.material = r;
    o.renderOrder = 1 + dessus; reflet.renderOrder = 2 + dessus;
    for (const m of [o, reflet]) { m.castShadow = m.receiveShadow = false; m.userData = { ...m.userData, verre: true }; }
    o.parent.add(reflet);
    defaire.push(() => { reflet.removeFromParent(); Object.assign(o, origine); t.dispose(); r.dispose(); });
  }
  return { nombre: vitres.length, remettre: () => defaire.splice(0).forEach((f) => f()) };
}
