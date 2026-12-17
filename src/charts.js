import { condMean, condVar, normalPdf } from "./calc.js";
import { num, pct, token } from "./format.js";

function createPlot(canvas, xmin, xmax, ymin, ymax, xTitle, yTitle) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cssW = canvas.clientWidth || Number(canvas.getAttribute("width")) || 540;
  const cssH = Number(canvas.getAttribute("height")) || 280;
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const bg = token("--color-plot") || "#15171a";
  const rule = token("--color-rule") || "#2d3138";
  const ruleStrong = token("--color-rule-strong") || "#424852";
  const ink2 = token("--color-ink-2") || "#a0a4ac";
  const ink3 = token("--color-ink-3") || "#767b84";
  const mono = token("--font-mono") || "monospace";
  const sans = token("--font-sans") || "sans-serif";
  const padL = 54;
  const padR = 20;
  const padT = 18;
  const padB = 34;

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, cssW, cssH);
  ctx.strokeStyle = rule;
  ctx.lineWidth = 1;
  for (let g = 0; g <= 4; g += 1) {
    const gy = Math.round(padT + (cssH - padT - padB) * g / 4) + 0.5;
    ctx.beginPath();
    ctx.moveTo(padL, gy);
    ctx.lineTo(cssW - padR, gy);
    ctx.stroke();
  }
  ctx.strokeStyle = ruleStrong;
  ctx.beginPath();
  ctx.moveTo(padL + 0.5, padT);
  ctx.lineTo(padL + 0.5, cssH - padB + 0.5);
  ctx.lineTo(cssW - padR, cssH - padB + 0.5);
  ctx.stroke();

  ctx.fillStyle = ink2;
  ctx.font = "11px " + mono;
  ctx.textAlign = "right";
  ctx.fillText(num(ymax, 2), padL - 7, padT + 8);
  ctx.fillText(num((ymin + ymax) / 2, 2), padL - 7, padT + (cssH - padT - padB) / 2 + 4);
  ctx.fillText(num(ymin, 2), padL - 7, cssH - padB);
  ctx.textAlign = "left";
  ctx.fillText(num(xmin, 2), padL, cssH - padB + 14);
  ctx.textAlign = "right";
  ctx.fillText(num(xmax, 2), cssW - padR, cssH - padB + 14);
  if (xTitle) {
    ctx.fillStyle = ink3;
    ctx.textAlign = "center";
    ctx.font = "11px " + sans;
    ctx.fillText(xTitle, padL + (cssW - padL - padR) / 2, cssH - 6);
  }
  if (yTitle) {
    ctx.save();
    ctx.fillStyle = ink3;
    ctx.translate(13, padT + (cssH - padT - padB) / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = "center";
    ctx.font = "11px " + sans;
    ctx.fillText(yTitle, 0, 0);
    ctx.restore();
  }
  return {
    ctx,
    w: cssW,
    h: cssH,
    padL,
    padR,
    padT,
    padB,
    mapX(x) {
      return padL + (x - xmin) / (xmax - xmin || 1) * (cssW - padL - padR);
    },
    mapY(y) {
      return cssH - padB - (y - ymin) / (ymax - ymin || 1) * (cssH - padT - padB);
    }
  };
}

export function drawScatter(canvas, model, ds) {
  const xs = model.points.map((p) => p.x);
  const ys = model.points.map((p) => p.y);
  let xmin = Math.min(...xs);
  let xmax = Math.max(...xs);
  let ymin = Math.min(...ys, model.yGate);
  let ymax = Math.max(...ys, model.yGate);
  const px = (xmax - xmin) * 0.08 || 1;
  const py = (ymax - ymin) * 0.08 || 0.05;
  xmin -= px;
  xmax += px;
  ymin -= py;
  ymax += py;
  const plot = createPlot(canvas, xmin, xmax, ymin, ymax, ds.xLabel, ds.yLabel);
  const ctx = plot.ctx;
  const colPass = token("--color-pass") || "#7da9ba";
  const colFail = token("--color-fail") || "#d96242";
  const colAcc = token("--color-accent") || "#e58e26";
  const colInk = token("--color-ink") || "#eceae4";
  const mono = token("--font-mono") || "monospace";
  ctx.save();
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = colAcc;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  const gx = plot.mapX(model.best.gate);
  const gy = plot.mapY(model.yGate);
  ctx.moveTo(gx, plot.padT);
  ctx.lineTo(gx, plot.h - plot.padB);
  ctx.moveTo(plot.padL, gy);
  ctx.lineTo(plot.w - plot.padR, gy);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = colInk;
  ctx.font = "11px " + mono;
  ctx.textAlign = "left";
  ctx.fillText("Xкл " + num(model.best.gate, 2), Math.min(gx + 6, plot.w - 88), plot.padT + 12);
  ctx.fillText("Yгр " + num(model.yGate, 2), plot.padL + 6, Math.max(gy - 6, plot.padT + 14));
  model.points.forEach((p) => {
    ctx.fillStyle = p.y > model.yGate ? colPass : colFail;
    ctx.beginPath();
    ctx.arc(plot.mapX(p.x), plot.mapY(p.y), 3.3, 0, Math.PI * 2);
    ctx.fill();
  });
}

export function drawProbCurve(canvas, model) {
  const gates = model.table.map((row) => row.gate);
  const plot = createPlot(canvas, Math.min(...gates), Math.max(...gates), 0, 1, "Поріг Xкл", "Pвірн");
  const ctx = plot.ctx;
  const colPass = token("--color-pass") || "#7da9ba";
  const colAcc = token("--color-accent") || "#e58e26";
  const colInk = token("--color-ink") || "#eceae4";
  const mono = token("--font-mono") || "monospace";
  ctx.strokeStyle = colPass;
  ctx.lineWidth = 2;
  ctx.beginPath();
  model.table.forEach((row, i) => {
    const x = plot.mapX(row.gate);
    const y = plot.mapY(row.pCorrect);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
  const bx = plot.mapX(model.best.gate);
  const by = plot.mapY(model.best.pCorrect);
  ctx.fillStyle = colAcc;
  ctx.beginPath();
  ctx.arc(bx, by, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = colInk;
  ctx.font = "11px " + mono;
  ctx.textAlign = bx > plot.w - 130 ? "right" : "left";
  ctx.fillText(
    "max " + pct(model.best.pCorrect) + " @ " + num(model.best.gate, 2),
    bx + (bx > plot.w - 130 ? -8 : 8),
    Math.max(by - 6, plot.padT + 12)
  );
}

export function drawDensities(canvas, v, xVal) {
  const m1 = condMean(xVal, v, v.r1);
  const s1 = Math.sqrt(Math.max(condVar(v, v.r1), 0));
  const m2 = condMean(xVal, v, v.r2);
  const s2 = Math.sqrt(Math.max(condVar(v, v.r2), 0));
  const center = v.my;
  const span = Math.max(3.4 * v.sy, Math.abs(m1 - center) + 2.4 * v.sy, Math.abs(m2 - center) + 2.4 * v.sy);
  const ymin = center - span;
  const ymax = center + span;
  const ys = [];
  for (let i = 0; i <= 140; i += 1) ys.push(ymin + (ymax - ymin) * i / 140);
  const colInk3 = token("--color-ink-3") || "#767b84";
  const colPass = token("--color-pass") || "#7da9ba";
  const colAcc = token("--color-accent") || "#e58e26";
  const colInk = token("--color-ink") || "#eceae4";
  const mono = token("--font-mono") || "monospace";
  const curves = [
    { label: "W(y)", color: colInk3, peakY: v.my, values: ys.map((y) => normalPdf(y, v.my, v.sy) || 0) }
  ];
  if (s1 > 1e-6) curves.push({ label: "R1=" + num(v.r1, 2), color: colPass, peakY: m1, values: ys.map((y) => normalPdf(y, m1, s1) || 0) });
  if (s2 > 1e-6) curves.push({ label: "R2=" + num(v.r2, 2), color: colAcc, peakY: m2, values: ys.map((y) => normalPdf(y, m2, s2) || 0) });
  let wmax = 0;
  curves.forEach((curve) => curve.values.forEach((val) => { if (val > wmax) wmax = val; }));
  const plot = createPlot(canvas, ymin, ymax, 0, wmax * 1.12, "Значення параметра Y", "Густина W");
  const ctx = plot.ctx;
  curves.forEach((curve) => {
    ctx.strokeStyle = curve.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    let peakVal = 0;
    curve.values.forEach((val, idx) => {
      if (val > peakVal) peakVal = val;
      const x = plot.mapX(ys[idx]);
      const y = plot.mapY(val);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    const px = plot.mapX(curve.peakY);
    const py = plot.mapY(peakVal);
    ctx.fillStyle = colInk;
    ctx.font = "11px " + mono;
    ctx.textAlign = "center";
    ctx.fillText(curve.label, Math.max(plot.padL + 30, Math.min(plot.w - 40, px)), Math.max(py - 6, plot.padT + 10));
  });
}

export function drawBayesPlane(canvas, v, model) {
  const plot = createPlot(canvas, v.mx - 4 * v.sx, v.mx + 4 * v.sx, v.my - 4 * v.sy, v.my + 4 * v.sy, "Ознака X", "Параметр Y");
  const ctx = plot.ctx;
  const colPass = token("--color-pass") || "#7da9ba";
  const colRule = token("--color-rule-strong") || "#424852";
  const colAcc = token("--color-accent") || "#e58e26";
  const colInk = token("--color-ink") || "#eceae4";
  const mono = token("--font-mono") || "monospace";
  ctx.save();
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = colAcc;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  const gx = plot.mapX(model.xGate);
  const gy = plot.mapY(model.yGate);
  ctx.moveTo(gx, plot.padT);
  ctx.lineTo(gx, plot.h - plot.padB);
  ctx.moveTo(plot.padL, gy);
  ctx.lineTo(plot.w - plot.padR, gy);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = colInk;
  ctx.font = "11px " + mono;
  ctx.textAlign = "left";
  ctx.fillText("Yгр " + num(model.yGate, 2), plot.padL + 6, Math.max(gy - 6, plot.padT + 12));
  ctx.fillText("Xкл " + num(model.xGate, 2), Math.min(gx + 6, plot.w - 86), plot.padT + 14);
  const r = model.r;
  const cov = [[v.sx * v.sx, r * v.sx * v.sy], [r * v.sx * v.sy, v.sy * v.sy]];
  const tr = cov[0][0] + cov[1][1];
  const det = cov[0][0] * cov[1][1] - cov[0][1] * cov[1][0];
  const disc = Math.sqrt(Math.max(0, tr * tr / 4 - det));
  const l1 = tr / 2 + disc;
  const l2 = tr / 2 - disc;
  const angle = Math.atan2(l1 - cov[0][0], cov[0][1] || 1e-12);
  [2, 1].forEach((kSigma) => {
    ctx.strokeStyle = kSigma === 1 ? colPass : colRule;
    ctx.lineWidth = kSigma === 1 ? 2 : 1.2;
    ctx.beginPath();
    for (let t = 0; t <= 72; t += 1) {
      const ang = t / 72 * Math.PI * 2;
      const ex = kSigma * (Math.cos(angle) * Math.sqrt(l1) * Math.cos(ang) - Math.sin(angle) * Math.sqrt(Math.max(l2, 0)) * Math.sin(ang));
      const ey = kSigma * (Math.sin(angle) * Math.sqrt(l1) * Math.cos(ang) + Math.cos(angle) * Math.sqrt(Math.max(l2, 0)) * Math.sin(ang));
      const px = plot.mapX(v.mx + ex);
      const py = plot.mapY(v.my + ey);
      if (t === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
  });
}

export function drawGapChart(canvas, rows) {
  const vals = rows.map((row) => row.gap || 0);
  const plot = createPlot(canvas, 0.1, 1.0, 0, Math.max(...vals, 1) * 1.12, "Частка кореляції r", "|M1 − M2|");
  const ctx = plot.ctx;
  const colAcc = token("--color-accent") || "#e58e26";
  ctx.strokeStyle = colAcc;
  ctx.lineWidth = 2;
  ctx.beginPath();
  rows.forEach((row, i) => {
    const x = plot.mapX(row.f);
    const y = plot.mapY(row.gap || 0);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
  rows.forEach((row) => {
    ctx.fillStyle = colAcc;
    ctx.beginPath();
    ctx.arc(plot.mapX(row.f), plot.mapY(row.gap || 0), 3.5, 0, Math.PI * 2);
    ctx.fill();
  });
}

export function drawPotRisks(canvas, gates) {
  if (!gates.length) return;
  const xs = gates.map((g) => g.gate);
  let xmin = Math.min(...xs);
  let xmax = Math.max(...xs);
  if (xmin === xmax) {
    xmin -= 0.5;
    xmax += 0.5;
  }
  const plot = createPlot(canvas, xmin, xmax, 0, 1, "Поріг різниці потенціалів", "Ймовірність ризику");
  const ctx = plot.ctx;
  const colFail = token("--color-fail") || "#d96242";
  const colPass = token("--color-pass") || "#7da9ba";
  const colAcc = token("--color-accent") || "#e58e26";
  function trace(getter, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    let started = false;
    gates.forEach((row) => {
      const val = getter(row);
      if (val === null || !Number.isFinite(val)) return;
      const x = plot.mapX(row.gate);
      const y = plot.mapY(val);
      if (!started) {
        ctx.moveTo(x, y);
        started = true;
      } else ctx.lineTo(x, y);
    });
    ctx.stroke();
    gates.forEach((row) => {
      const val = getter(row);
      if (val === null || !Number.isFinite(val)) return;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(plot.mapX(row.gate), plot.mapY(val), 3.5, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  trace((row) => row.consumer, colFail);
  trace((row) => row.producer, colPass);
  trace((row) => row.pWrong, colAcc);
}

export function drawErrorSweep(canvas, sweep) {
  const vals = [];
  sweep.forEach((row) => vals.push(row.d1, row.d2, row.d4));
  const plot = createPlot(canvas, 0, 1, 0, Math.max(...vals, 0.01) * 1.12, "|r|", "Дисперсія помилки");
  const ctx = plot.ctx;
  const colFail = token("--color-fail") || "#d96242";
  const colPass = token("--color-pass") || "#7da9ba";
  const colAcc = token("--color-accent") || "#e58e26";
  function trace(key, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    sweep.forEach((row, i) => {
      const x = plot.mapX(row.r);
      const y = plot.mapY(row[key]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    sweep.forEach((row) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(plot.mapX(row.r), plot.mapY(row[key]), 3, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  trace("d1", colAcc);
  trace("d2", colPass);
  trace("d4", colFail);
}
