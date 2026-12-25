// Surface imprimée de chaque produit, en centimètres (sans dépendance 3D).
export const FRAME = 0.0122; // largeur du cadre d'un tableau encadré, en mètres
export function printSize(product, size) {
  const type = product.model.type;
  if (type === "table-rect" || type === "table-dining") return { cmW: size.w, cmH: size.d };
  if (type === "table-round" || type === "chessboard") return { cmW: size.w, cmH: size.w };
  if (type === "wall-triptych") return { cmW: size.w * 3 + (product.model.gap || 4) * 2, cmH: size.h };
  if (type === "wall-frame") return { cmW: size.w - FRAME * 200, cmH: size.h - FRAME * 200 };
  return { cmW: size.w, cmH: size.h };
}
