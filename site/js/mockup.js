// Aperçu à plat d'une image imprimée sur la pièce : forme du verre, chant, ombre douce.
import { printSize } from "./atelier/print.js";

export function mockup(img, product, size, S = 1200) {
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#f3f2ef";
  ctx.fillRect(0, 0, S, S);
  const ps = printSize(product, size);
  const type = product.model.type;
  const round = type === "table-round";
  const panels = type === "wall-triptych" ? 3 : 1;
  const gap = type === "wall-triptych" ? product.model.gap || 4 : 0;
  const k = Math.min((S * 0.82) / ps.cmW, (S * 0.82) / ps.cmH);
  const w = ps.cmW * k, h = ps.cmH * k;
  const x0 = (S - w) / 2, y0 = (S - h) / 2;
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const sc = Math.max(w / iw, h / ih);
  const pw = (ps.cmW - gap * (panels - 1)) / panels;
  for (let i = 0; i < panels; i++) {
    const px = x0 + i * (pw + gap) * k, ww = pw * k;
    const shape = () => {
      ctx.beginPath();
      if (round) ctx.arc(S / 2, S / 2, w / 2, 0, Math.PI * 2);
      else if (ctx.roundRect) ctx.roundRect(px, y0, ww, h, 5);
      else ctx.rect(px, y0, ww, h);
    };
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.2)"; ctx.shadowBlur = S * 0.04; ctx.shadowOffsetY = S * 0.017;
    shape(); ctx.fillStyle = "#cfd8d4"; ctx.fill();
    ctx.restore();
    ctx.save();
    shape(); ctx.clip();
    ctx.drawImage(img, x0 + (w - iw * sc) / 2, y0 + (h - ih * sc) / 2, iw * sc, ih * sc);
    const sheen = ctx.createLinearGradient(px, y0, px + ww, y0 + h);
    sheen.addColorStop(0, "rgba(255,255,255,0.14)"); sheen.addColorStop(0.45, "rgba(255,255,255,0)"); sheen.addColorStop(1, "rgba(255,255,255,0.06)");
    ctx.fillStyle = sheen; ctx.fillRect(px, y0, ww, h);
    ctx.restore();
    shape(); ctx.lineWidth = S * 0.0035; ctx.strokeStyle = "rgba(168,198,188,0.95)"; ctx.stroke();
    shape(); ctx.lineWidth = 1.2; ctx.strokeStyle = "rgba(255,255,255,0.7)"; ctx.stroke();
  }
  return c;
}
