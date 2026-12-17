(function () {
  var TABS = [
    { id: "threshold", label: "Поріг" },
    { id: "forecast", label: "Прогноз Y" },
    { id: "bayes", label: "Оптимальна класифікація" },
    { id: "discriminant", label: "Дискримінантні функції" },
    { id: "potential", label: "Потенціальні функції" },
    { id: "inspect", label: "Поза вибіркою" }
  ];

  var state = {
    tab: "threshold",
    forecastXIdx: 1,
    enabled: [true, true, true, true, true, true, true, true, true],
    pot: { alpha: "1", beta: "2", gates: "0, 0.5, 1", calculated: true },
    inspect: {
      selected: 0,
      custom: null,
      noiseX: null
    }
  };

  var screen = document.getElementById("screen");
  var navEl = document.getElementById("nav");
  var redrawCharts = function () {};

  function token(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  function num(value, digits) {
    if (value === null || value === undefined || !isFinite(value)) return "не визначено";
    return Number(value).toLocaleString("uk-UA", { maximumFractionDigits: digits === undefined ? 4 : digits });
  }

  function pct(value) {
    if (value === null || value === undefined || !isFinite(value)) return "не визначено";
    return (value * 100).toLocaleString("uk-UA", { maximumFractionDigits: 1 }) + "%";
  }

  function mark(klass, text) {
    return "<span class=\"mark\"><span class=\"mark-box " + klass + "\"></span>" + text + "</span>";
  }

  function table(headers, rows, numericCols) {
    var html = "<div class=\"table-wrap\"><table><thead><tr>"
      + headers.map(function (h, i) { return "<th" + (i === 0 ? " class=\"l\"" : "") + ">" + h + "</th>"; }).join("")
      + "</tr></thead><tbody>";
    rows.forEach(function (row) {
      html += "<tr>" + row.map(function (cell, i) {
        var cls = i === 0 ? "l" : (numericCols && numericCols[i] === false ? "" : "num");
        return "<td" + (cls ? " class=\"" + cls + "\"" : "") + ">" + cell + "</td>";
      }).join("") + "</tr>";
    });
    return html + "</tbody></table></div>";
  }

  function densityTable(title, series, axisKey) {
    if (!series.length || !series[0].rows || !series[0].rows.length) return "";
    var order = series[0].rows.slice().sort(function (a, b) { return a[axisKey] - b[axisKey]; });
    var headers = ["Зсув, σ"];
    series.forEach(function (seriesItem) {
      headers.push(seriesItem.title);
      headers.push("W");
    });
    var body = order.map(function (sample) {
      var line = [sample.label];
      series.forEach(function (seriesItem) {
        var row = null;
        seriesItem.rows.forEach(function (item) {
          if (item.label === sample.label) row = item;
        });
        line.push(row ? num(row[axisKey], 4) : "немає");
        line.push(row ? num(row.w, 6) : "немає");
      });
      return line;
    });
    return "<section class=\"band\"><div class=\"band-head\"><h3>" + title + "</h3><span class=\"band-meta\">0, ±0,2, ±0,4, ±0,6, ±0,8, ±1, ±2, ±3 σ</span></div>"
      + table(headers, body)
      + "</section>";
  }

  function getDataset() {
    return {
      xLabel: VOLTQC_DATA.xLabel,
      yLabel: VOLTQC_DATA.yLabel,
      rows1d: VOLTQC_DATA.cells60,
      lab1Opts: { scale: 1, yGate: VOLTQC_DATA.yGate },
      predictHighIsK1: VOLTQC_DATA.predictHighIsK1,
      normal: VOLTQC_DATA.normalModel,
      lab3Opts: { r: VOLTQC_DATA.normalModel.rClass, yGate: VOLTQC_DATA.normalModel.yGate },
      train: VOLTQC_DATA.train,
      test: VOLTQC_DATA.test,
      features: VOLTQC_DATA.features
    };
  }

  function createPlot(canvas, xmin, xmax, ymin, ymax, xTitle, yTitle) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var cssW = canvas.clientWidth || Number(canvas.getAttribute("width")) || 540;
    var cssH = Number(canvas.getAttribute("height")) || 280;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    var bg = token("--color-plot") || "#15171a";
    var rule = token("--color-rule") || "#2d3138";
    var ruleStrong = token("--color-rule-strong") || "#424852";
    var ink2 = token("--color-ink-2") || "#a0a4ac";
    var ink3 = token("--color-ink-3") || "#767b84";
    var mono = token("--font-mono") || "monospace";
    var sans = token("--font-sans") || "sans-serif";

    var padL = 54;
    var padR = 20;
    var padT = 18;
    var padB = 34;

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, cssW, cssH);

    ctx.strokeStyle = rule;
    ctx.lineWidth = 1;
    var g;
    for (g = 0; g <= 4; g += 1) {
      var gy = Math.round(padT + (cssH - padT - padB) * g / 4) + 0.5;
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
      ctx: ctx,
      w: cssW, h: cssH,
      padL: padL, padR: padR, padT: padT, padB: padB,
      mapX: function (x) {
        return padL + (x - xmin) / (xmax - xmin || 1) * (cssW - padL - padR);
      },
      mapY: function (y) {
        return cssH - padB - (y - ymin) / (ymax - ymin || 1) * (cssH - padT - padB);
      }
    };
  }

  function drawScatter(canvas, model, ds) {
    var xs = model.points.map(function (p) { return p.x; });
    var ys = model.points.map(function (p) { return p.y; });
    var xmin = Math.min.apply(null, xs);
    var xmax = Math.max.apply(null, xs);
    var ymin = Math.min.apply(null, ys.concat([model.yGate]));
    var ymax = Math.max.apply(null, ys.concat([model.yGate]));
    var px = (xmax - xmin) * 0.08 || 1;
    var py = (ymax - ymin) * 0.08 || 0.05;
    xmin -= px; xmax += px; ymin -= py; ymax += py;

    var plot = createPlot(canvas, xmin, xmax, ymin, ymax, ds.xLabel, ds.yLabel);
    var ctx = plot.ctx;
    var colPass = token("--color-pass") || "#7da9ba";
    var colFail = token("--color-fail") || "#d96242";
    var colAcc = token("--color-accent") || "#e58e26";
    var colInk = token("--color-ink") || "#eceae4";
    var mono = token("--font-mono") || "monospace";

    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = colAcc;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    var gx = plot.mapX(model.best.gate);
    var gy = plot.mapY(model.yGate);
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

    model.points.forEach(function (p) {
      ctx.fillStyle = p.y > model.yGate ? colPass : colFail;
      ctx.beginPath();
      ctx.arc(plot.mapX(p.x), plot.mapY(p.y), 3.3, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawProbCurve(canvas, model) {
    var gates = model.table.map(function (row) { return row.gate; });
    var g0 = Math.min.apply(null, gates);
    var g1 = Math.max.apply(null, gates);
    var plot = createPlot(canvas, g0, g1, 0, 1, "Поріг Xкл", "Pвірн");
    var ctx = plot.ctx;
    var colPass = token("--color-pass") || "#7da9ba";
    var colAcc = token("--color-accent") || "#e58e26";
    var colInk = token("--color-ink") || "#eceae4";
    var mono = token("--font-mono") || "monospace";

    ctx.strokeStyle = colPass;
    ctx.lineWidth = 2;
    ctx.beginPath();
    model.table.forEach(function (row, i) {
      var x = plot.mapX(row.gate);
      var y = plot.mapY(row.pCorrect);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    var bx = plot.mapX(model.best.gate);
    var by = plot.mapY(model.best.pCorrect);
    ctx.fillStyle = colAcc;
    ctx.beginPath();
    ctx.arc(bx, by, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = colInk;
    ctx.font = "11px " + mono;
    ctx.textAlign = bx > plot.w - 130 ? "right" : "left";
    ctx.fillText("max " + pct(model.best.pCorrect) + " @ " + num(model.best.gate, 2), bx + (bx > plot.w - 130 ? -8 : 8), Math.max(by - 6, plot.padT + 12));
  }

  function drawDensities(canvas, v, xVal) {
    var m1 = TPRCalc.condMean(xVal, v, v.r1);
    var s1 = Math.sqrt(Math.max(TPRCalc.condVar(v, v.r1), 0));
    var m2 = TPRCalc.condMean(xVal, v, v.r2);
    var s2 = Math.sqrt(Math.max(TPRCalc.condVar(v, v.r2), 0));

    var center = v.my;
    var span = Math.max(3.4 * v.sy, Math.abs(m1 - center) + 2.4 * v.sy, Math.abs(m2 - center) + 2.4 * v.sy);
    var ymin = center - span;
    var ymax = center + span;
    var ys = [];
    var i;
    for (i = 0; i <= 140; i += 1) ys.push(ymin + (ymax - ymin) * i / 140);

    var colInk3 = token("--color-ink-3") || "#767b84";
    var colPass = token("--color-pass") || "#7da9ba";
    var colAcc = token("--color-accent") || "#e58e26";
    var colInk = token("--color-ink") || "#eceae4";
    var mono = token("--font-mono") || "monospace";

    var curves = [
      { label: "W(y)", color: colInk3, peakY: v.my, values: ys.map(function (y) { return TPRCalc.normalPdf(y, v.my, v.sy) || 0; }) }
    ];
    if (s1 > 1e-6) {
      curves.push({ label: "R1=" + num(v.r1, 2), color: colPass, peakY: m1, values: ys.map(function (y) { return TPRCalc.normalPdf(y, m1, s1) || 0; }) });
    }
    if (s2 > 1e-6) {
      curves.push({ label: "R2=" + num(v.r2, 2), color: colAcc, peakY: m2, values: ys.map(function (y) { return TPRCalc.normalPdf(y, m2, s2) || 0; }) });
    }

    var wmax = 0;
    curves.forEach(function (c) {
      c.values.forEach(function (val) { if (val > wmax) wmax = val; });
    });

    var plot = createPlot(canvas, ymin, ymax, 0, wmax * 1.12, "Значення параметра Y", "Густина W");
    var ctx = plot.ctx;

    curves.forEach(function (curve) {
      ctx.strokeStyle = curve.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      var peakVal = 0;
      curve.values.forEach(function (val, idx) {
        if (val > peakVal) peakVal = val;
        var x = plot.mapX(ys[idx]);
        var y = plot.mapY(val);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();

      var px = plot.mapX(curve.peakY);
      var py = plot.mapY(peakVal);
      ctx.fillStyle = colInk;
      ctx.font = "11px " + mono;
      ctx.textAlign = "center";
      ctx.fillText(curve.label, Math.max(plot.padL + 30, Math.min(plot.w - 40, px)), Math.max(py - 6, plot.padT + 10));
    });
  }

  function drawBayesPlane(canvas, v, model) {
    var xmin = v.mx - 4 * v.sx;
    var xmax = v.mx + 4 * v.sx;
    var ymin = v.my - 4 * v.sy;
    var ymax = v.my + 4 * v.sy;
    var plot = createPlot(canvas, xmin, xmax, ymin, ymax, "Ознака X", "Параметр Y");
    var ctx = plot.ctx;

    var colPass = token("--color-pass") || "#7da9ba";
    var colRule = token("--color-rule-strong") || "#424852";
    var colAcc = token("--color-accent") || "#e58e26";
    var colInk = token("--color-ink") || "#eceae4";
    var mono = token("--font-mono") || "monospace";

    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = colAcc;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    var gx = plot.mapX(model.xGate);
    var gy = plot.mapY(model.yGate);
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

    var r = model.r;
    var cov = [[v.sx * v.sx, r * v.sx * v.sy], [r * v.sx * v.sy, v.sy * v.sy]];
    var tr = cov[0][0] + cov[1][1];
    var det = cov[0][0] * cov[1][1] - cov[0][1] * cov[1][0];
    var disc = Math.sqrt(Math.max(0, tr * tr / 4 - det));
    var l1 = tr / 2 + disc;
    var l2 = tr / 2 - disc;
    var angle = Math.atan2(l1 - cov[0][0], cov[0][1] || 1e-12);

    [2, 1].forEach(function (kSigma) {
      ctx.strokeStyle = kSigma === 1 ? colPass : colRule;
      ctx.lineWidth = kSigma === 1 ? 2 : 1.2;
      ctx.beginPath();
      var t;
      for (t = 0; t <= 72; t += 1) {
        var ang = t / 72 * Math.PI * 2;
        var ex = kSigma * (Math.cos(angle) * Math.sqrt(l1) * Math.cos(ang) - Math.sin(angle) * Math.sqrt(Math.max(l2, 0)) * Math.sin(ang));
        var ey = kSigma * (Math.sin(angle) * Math.sqrt(l1) * Math.cos(ang) + Math.cos(angle) * Math.sqrt(Math.max(l2, 0)) * Math.sin(ang));
        var px = plot.mapX(v.mx + ex);
        var py = plot.mapY(v.my + ey);
        if (t === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    });
  }

  function drawGapChart(canvas, rows) {
    var vals = rows.map(function (row) { return row.gap || 0; });
    var ymax = Math.max.apply(null, vals.concat([1])) * 1.12;
    var plot = createPlot(canvas, 0.1, 1.0, 0, ymax, "Частка кореляції r", "|M1 − M2|");
    var ctx = plot.ctx;
    var colAcc = token("--color-accent") || "#e58e26";

    ctx.strokeStyle = colAcc;
    ctx.lineWidth = 2;
    ctx.beginPath();
    rows.forEach(function (row, i) {
      var x = plot.mapX(row.f);
      var y = plot.mapY(row.gap || 0);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    rows.forEach(function (row) {
      ctx.fillStyle = colAcc;
      ctx.beginPath();
      ctx.arc(plot.mapX(row.f), plot.mapY(row.gap || 0), 3.5, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawPotRisks(canvas, gates) {
    if (!gates.length) return;
    var xs = gates.map(function (g) { return g.gate; });
    var xmin = Math.min.apply(null, xs);
    var xmax = Math.max.apply(null, xs);
    if (xmin === xmax) { xmin -= 0.5; xmax += 0.5; }
    var plot = createPlot(canvas, xmin, xmax, 0, 1, "Поріг різниці потенціалів", "Ймовірність ризику");
    var ctx = plot.ctx;

    var colFail = token("--color-fail") || "#d96242";
    var colPass = token("--color-pass") || "#7da9ba";
    var colAcc = token("--color-accent") || "#e58e26";

    function trace(getter, color) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      var started = false;
      gates.forEach(function (row) {
        var val = getter(row);
        if (val === null || !isFinite(val)) return;
        var x = plot.mapX(row.gate);
        var y = plot.mapY(val);
        if (!started) { ctx.moveTo(x, y); started = true; }
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      gates.forEach(function (row) {
        var val = getter(row);
        if (val === null || !isFinite(val)) return;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(plot.mapX(row.gate), plot.mapY(val), 3.5, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    trace(function (r) { return r.consumer; }, colFail);
    trace(function (r) { return r.producer; }, colPass);
    trace(function (r) { return r.pWrong; }, colAcc);
  }

  function drawErrorSweep(canvas, sweep) {
    var vals = [];
    sweep.forEach(function (row) { vals.push(row.d1, row.d2, row.d4); });
    var ymax = Math.max.apply(null, vals.concat([0.01])) * 1.12;
    var plot = createPlot(canvas, 0, 1, 0, ymax, "|r|", "Дисперсія помилки");
    var ctx = plot.ctx;
    var colFail = token("--color-fail") || "#d96242";
    var colPass = token("--color-pass") || "#7da9ba";
    var colAcc = token("--color-accent") || "#e58e26";

    function trace(key, color) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      sweep.forEach(function (row, i) {
        var x = plot.mapX(row.r);
        var y = plot.mapY(row[key]);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      sweep.forEach(function (row) {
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

  function renderChrome() {
    navEl.innerHTML = TABS.map(function (t) {
      return "<button type=\"button\" data-tab=\"" + t.id + "\" class=\"" + (t.id === state.tab ? "on" : "") + "\">" + t.label + "</button>";
    }).join("");
  }

  function runPotentialModel(ds) {
    var pState = state.pot;
    if (!pState.calculated) return { idle: true };
    var alpha = Number(pState.alpha);
    var beta = Number(pState.beta);
    var gates = String(pState.gates).split(/[,;\s]+/).filter(Boolean).map(Number);
    if (!gates.length || gates.some(function (g) { return !isFinite(g); })) {
      return { error: "Список порогів порожній або містить некоректне число." };
    }
    var weights = [];
    var i;
    for (i = 0; i < 9; i += 1) weights.push(1 / 9);
    return TPRCalc.lab5(ds.train, ds.test, alpha, beta, weights, gates);
  }

  function renderForecast(ds) {
    var v = ds.normal;
    var model = TPRCalc.lab2(v);
    var xIdx = Math.min(state.forecastXIdx, v.x.length - 1);
    var curX = v.x[xIdx];
    var yGate = v.yGate;
    var pred1 = TPRCalc.scoreOneForecast(v, v.r1, curX, yGate);
    var pred2 = TPRCalc.scoreOneForecast(v, v.r2, curX, yGate);

    function searchBlock(block) {
      if (block.skipped) {
        return "<p class=\"notice\">Для r = " + num(block.r) + " умовна дисперсія нульова, пошук не запускався. Мода = " + num(block.mean) + ".</p>";
      }
      return "<p style=\"margin:12px 0 6px;font-size:13px;color:var(--color-ink-2)\">r = <strong style=\"color:var(--color-ink)\">" + num(block.r) + "</strong>, X(2) = " + num(block.x) + ", умовне середнє = <strong style=\"color:var(--color-ink)\">" + num(block.mean) + "</strong> (σ = " + num(Math.sqrt(block.variance)) + ")</p>"
        + table(["Метод пошуку моди", "Оцінка", "Абс. помилка", "Відн. помилка"], [
          ["Ділення навпіл (My ± 10σy, 8 кроків)", num(block.half.value), num(block.half.abs), num(block.half.rel)],
          ["Ньютон-Рафсон (з точки My)", num(block.newton.value), num(block.newton.abs), num(block.newton.rel)],
          ["Парабола / Пауелл (My−σy, My, My+σy)", num(block.powell.value), num(block.powell.abs), num(block.powell.rel)]
        ]);
    }

    var xButtons = v.x.map(function (val, idx) {
      return "<button type=\"button\" data-xidx=\"" + idx + "\" class=\"" + (idx === xIdx ? "on" : "") + "\">X(" + (idx + 1) + ") = " + num(val) + "</button>";
    }).join("");

    screen.innerHTML = ""
      + "<div class=\"page-bar\"><div>"
      + "<h1>Прогноз Y</h1>"
      + "</div></div>"
      + "<div class=\"notice\">"
      + "Mx = " + num(v.mx) + ", σx = " + num(v.sx) + ", My = " + num(v.my) + ", σy = " + num(v.sy) + ". R1 = " + num(v.r1) + ", R2 = " + num(v.r2) + "."
      + " Перевірка W(My) = 1/(σy√(2π)): <strong>" + num(model.check.got) + "</strong> проти <strong>" + num(model.check.expect) + "</strong>.</div>"
      + "<div class=\"readout-strip\">"
      + "<div class=\"readout-cell\"><div class=\"readout-label\">X</div><div class=\"readout-val\">" + num(curX) + "</div><div class=\"readout-sub\">X(" + (xIdx + 1) + ")</div></div>"
      + "<div class=\"readout-cell\"><div class=\"readout-label\">M[Y|X], R1 = " + num(v.r1) + "</div><div class=\"readout-val\">" + num(pred1.mean, 2) + "</div><div class=\"readout-sub\">σ помилки: " + num(pred1.sigma, 3) + "</div></div>"
      + "<div class=\"readout-cell\"><div class=\"readout-label\">M[Y|X], R2 = " + num(v.r2) + "</div><div class=\"readout-val\">" + num(pred2.mean, 2) + "</div><div class=\"readout-sub\">σ помилки: " + num(pred2.sigma, 3) + "</div></div>"
      + "<div class=\"readout-cell\"><div class=\"readout-label\">Ймовірність Y &gt; Yгр (R2)</div><div class=\"readout-val\">" + pct(pred2.pPass) + "</div><div class=\"readout-sub\">Поріг Yгр = " + num(yGate, 2) + "</div></div>"
      + "</div>"
      + "<div class=\"subnav noprint\">" + xButtons + "</div>"
      + "<section class=\"band\"><div class=\"band-head\"><h3>Апріорна W(y) та умовні густини W(y|x)</h3></div>"
      + "<canvas id=\"fc-dens\" width=\"1180\" height=\"290\"></canvas>"
      + "</section>"
      + densityTable("Таблиця W(y)", [{ title: "y", rows: model.marginal }], "y")
      + densityTable("W(y|x) при R1 = " + num(v.r1), model.curves1.map(function (curve) {
        return { title: "X(" + curve.index + ")", rows: curve.rows };
      }), "y")
      + densityTable("W(y|x) при R2 = " + num(v.r2), model.curves2.map(function (curve) {
        return { title: "X(" + curve.index + ")", rows: curve.rows };
      }), "y")
      + "<div class=\"split-2\">"
      + "<section class=\"pane\"><h3>Пошук моди при X(2) = " + num(v.x[1]) + "</h3>"
      + "<p style=\"margin:0 0 8px;font-size:12px;color:var(--color-ink-2)\">Ділення навпіл іде відрізком My ± 10σy за 8 кроків. Парабола проходить через My−σy, My і My+σy.</p>"
      + searchBlock(model.search1)
      + searchBlock(model.search2)
      + "</section>"
      + "<section class=\"pane\"><h3>Дисперсія помилки прогнозу від |r|</h3>"
      + table(["|r|", "D[y] = " + num(v.sy * v.sy, 2), "2·D[y]", "4·D[y]"], model.sweep.map(function (row) {
        return [num(row.r), num(row.d1), num(row.d2), num(row.d4)];
      }))
      + "<canvas id=\"fc-err\" width=\"580\" height=\"240\"></canvas>"
      + "<div class=\"plot-legend\"><span>" + mark("cur", "D[y]") + "</span><span>" + mark("k1", "2·D[y]") + "</span><span>" + mark("k2", "4·D[y]") + "</span></div>"
      + "</section></div>";

    drawDensities(document.getElementById("fc-dens"), v, curX);
    drawErrorSweep(document.getElementById("fc-err"), model.sweep);
    redrawCharts = function () {
      var dens = document.getElementById("fc-dens");
      var err = document.getElementById("fc-err");
      if (dens) drawDensities(dens, v, curX);
      if (err) drawErrorSweep(err, model.sweep);
    };
    screen.querySelectorAll("[data-xidx]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.forecastXIdx = Number(btn.getAttribute("data-xidx"));
        render();
      });
    });
  }

  function renderModelThreshold(host, ds) {
    var model = TPRCalc.lab1(ds.rows1d, 1, ds.predictHighIsK1, ds.lab1Opts);
    host.innerHTML = ""
      + "<div class=\"page-bar\"><h1>Поріг ознаки Xкл</h1></div>"
      + "<div class=\"notice\">"
      + "Факт К1: Y > Yгр. Рішення К1: X ≤ Xкл. Yгр = " + num(model.yGate) + "."
      + "</div>"
      + "<div class=\"readout-strip\">"
      + "<div class=\"readout-cell\"><div class=\"readout-label\">Xкл</div><div class=\"readout-val\">" + num(model.best.gate, 3) + "</div><div class=\"readout-sub\">Yгр = " + num(model.yGate, 2) + "</div></div>"
      + "<div class=\"readout-cell\"><div class=\"readout-label\">Рвірн</div><div class=\"readout-val\">" + pct(model.best.pCorrect) + "</div><div class=\"readout-sub\">Рпом = " + pct(model.best.pWrong) + "</div></div>"
      + "<div class=\"readout-cell\"><div class=\"readout-label\">Ризик споживача</div><div class=\"readout-val\">" + pct(model.best.pTruthGivenDec21) + "</div><div class=\"readout-sub\">P(К2 | ріш К1), n12 = " + model.best.n12 + "</div></div>"
      + "<div class=\"readout-cell\"><div class=\"readout-label\">Ризик виробника</div><div class=\"readout-val\">" + pct(model.best.pTruthGivenDec12) + "</div><div class=\"readout-sub\">P(К1 | ріш К2), n21 = " + model.best.n21 + "</div></div>"
      + "</div>"
      + "<div class=\"split-2\">"
      + "<section class=\"pane\"><h3>Розсіювання (X, Y) і межі</h3><canvas id=\"m1-scatter\" width=\"580\" height=\"290\"></canvas></section>"
      + "<section class=\"pane\"><h3>Залежність Pвірн від порога Xкл</h3><canvas id=\"m1-probs\" width=\"580\" height=\"290\"></canvas></section>"
      + "</div>"
      + "<section class=\"band\"><div class=\"band-head\"><h3>Таблиця перебору порогів</h3><span class=\"band-meta\">" + model.table.length + " точок сітки</span></div>"
      + table(["Xкл", "n(ріш К1)", "n(ріш К2)", "n11", "n22", "n12", "n21", "P(ріш К1)", "P(ріш К2)", "Pвірн", "Pпом", "P(К2|ріш К1)", "P(К1|ріш К2)", "P(ріш К1|К2)", "P(ріш К2|К1)"], model.table.map(function (r) {
        return [
          num(r.gate, 3), r.n1, r.n2, r.n11, r.n22, r.n12, r.n21,
          num(r.pDec1), num(r.pDec2), num(r.pCorrect), num(r.pWrong),
          num(r.pTruthGivenDec21), num(r.pTruthGivenDec12), num(r.pDecGivenTruth12), num(r.pDecGivenTruth21)
        ];
      }))
      + "</section>";

    drawScatter(document.getElementById("m1-scatter"), model, ds);
    drawProbCurve(document.getElementById("m1-probs"), model);
    redrawCharts = function () {
      var scatter = document.getElementById("m1-scatter");
      var probs = document.getElementById("m1-probs");
      if (scatter) drawScatter(scatter, model, ds);
      if (probs) drawProbCurve(probs, model);
    };
  }

  function renderModelBayes(host, ds) {
    var model = TPRCalc.lab3(ds.normal, ds.lab3Opts);
    var side = model.highIsK1 ? "К1 при X > Xкл" : "К1 при X ≤ Xкл";

    host.innerHTML = ""
      + "<div class=\"page-bar\"><h1>Оптимальна класифікація</h1></div>"
      + "<div class=\"notice\">"
      + "Рівні ціни помилок. r = " + num(model.r) + ", Yгр = " + num(model.yGate) + ". λ = P(К2)/P(К1)."
      + "</div>"
      + "<div class=\"readout-strip\">"
      + "<div class=\"readout-cell\"><div class=\"readout-label\">Апріорна P(К1)</div><div class=\"readout-val\">" + pct(model.pK1) + "</div><div class=\"readout-sub\">P(К2) = " + pct(model.pK2) + ", Yгр = " + num(model.yGate, 2) + "</div></div>"
      + "<div class=\"readout-cell\"><div class=\"readout-label\">P(ріш К1)</div><div class=\"readout-val\">" + pct(model.pDec1) + "</div><div class=\"readout-sub\">P(ріш К2) = " + pct(model.pDec2) + "</div></div>"
      + "<div class=\"readout-cell\"><div class=\"readout-label\">Поріг ознаки Xкл</div><div class=\"readout-val\">" + num(model.xGate, 4) + "</div><div class=\"readout-sub\">" + side + ", λ = " + num(model.lambdaGate, 4) + "</div></div>"
      + "<div class=\"readout-cell\"><div class=\"readout-label\">M[x|К1] / M[x|К2]</div><div class=\"readout-val\">" + num(model.meanX1, 3) + "</div><div class=\"readout-sub\">M[x|К2] = " + num(model.meanX2, 3) + "</div></div>"
      + "<div class=\"readout-cell\"><div class=\"readout-label\">M[y|ріш К1] / M[y|ріш К2]</div><div class=\"readout-val\">" + num(model.meanYDec1, 3) + "</div><div class=\"readout-sub\">M[y|ріш К2] = " + num(model.meanYDec2, 3) + "</div></div>"
      + "</div>"
      + "<div class=\"split-2\">"
      + "<section class=\"pane\"><h3>Еліпс розсіювання (1σ, 2σ) і межі</h3><canvas id=\"m3-plane\" width=\"580\" height=\"320\"></canvas></section>"
      + "<section class=\"pane\"><h3>Чутливість |M1 − M2| до кореляції</h3><canvas id=\"m3-gap\" width=\"580\" height=\"320\"></canvas></section>"
      + "</div>"
      + "<div class=\"split-2\">"
      + "<section class=\"pane\"><h3>Контрольні точки X(1)…X(4)</h3>"
      + table(["X", "λ(X)", "За λ", "За Xкл", "Розбіжність"], model.four.map(function (row) {
        return [
          num(row.x),
          row.lambda !== null && row.lambda > 1e6 ? row.lambda.toExponential(2) : num(row.lambda),
          row.byLambda === null ? "немає" : mark(row.byLambda ? "k1" : "k2", row.byLambda ? "К1" : "К2"),
          row.byGate === null ? "немає" : mark(row.byGate ? "k1" : "k2", row.byGate ? "К1" : "К2"),
          row.differ ? "так" : "ні"
        ];
      }), { 2: false, 3: false, 4: false })
      + "</section>"
      + "<section class=\"pane\"><h3>Таблиця чутливості |M[y|ріш К1] − M[y|ріш К2]|</h3>"
      + table(["Частка r", "r", "|M1 − M2|", "Поріг Xкл"], model.spread.map(function (row) {
        return [num(row.f), num(row.r), num(row.gap), num(row.xGate)];
      }))
      + "</section></div>"
      + densityTable("W(x)", [{ title: "x", rows: model.xGrid }], "x")
      + densityTable("W(x|К1)", [{ title: "x", rows: model.gridK1 }], "x")
      + densityTable("W(x|К2)", [{ title: "x", rows: model.gridK2 }], "x")
      + densityTable("W(y)", [{ title: "y", rows: model.yGrid }], "y");

    if (model.xGate !== null) drawBayesPlane(document.getElementById("m3-plane"), ds.normal, model);
    drawGapChart(document.getElementById("m3-gap"), model.spread);
    redrawCharts = function () {
      var plane = document.getElementById("m3-plane");
      var gap = document.getElementById("m3-gap");
      if (plane && model.xGate !== null) drawBayesPlane(plane, ds.normal, model);
      if (gap) drawGapChart(gap, model.spread);
    };
  }

  function renderModelDiscriminant(host, ds) {
    var model = TPRCalc.lab4(ds.train, ds.test, state.enabled);
    var chips = state.enabled.map(function (on, i) {
      var f = ds.features[i];
      var lbl = f.id;
      return "<label class=\"chip\"><input type=\"checkbox\" data-feat=\"" + i + "\"" + (on ? " checked" : "") + ">" + lbl + "</label>";
    }).join("");

    var rankText = "";
    if (model.rank2 !== undefined) {
      rankText = "Ранг коваріації К1: " + model.rank1 + ", К2: " + model.rank2 + ", суми (Σ1+Σ2): " + model.rankSum + " з " + model.indexes.length + ".";
    }

    var body = ""
      + "<div class=\"page-bar\"><h1>Дискримінантні функції</h1></div>"
      + "<div class=\"notice\">1: К1. 0 і 0,5: К2.</div>"
      + "<section class=\"band\"><div class=\"band-head\"><h3>Відбір ознак</h3><span class=\"band-meta\">Активно " + model.indexes.length + " з 9</span></div>"
      + "<div class=\"chips noprint\">" + chips + "</div>"
      + "<p style=\"margin:0;font-size:12px;color:var(--color-ink-2)\">" + rankText + "</p></section>";

    if (model.m1 && model.m2) {
      function corrSection(title, corr) {
        var headers = ["Ознака"].concat(model.indexes.map(function (feat) { return ds.features[feat].id; }));
        var corrRows = model.indexes.map(function (feat, i) {
          return [ds.features[feat].id].concat(corr[i].map(function (value) { return num(value, 3); }));
        });
        return "<section class=\"pane\"><h3>" + title + "</h3>" + table(headers, corrRows) + "</section>";
      }
      body += "<section class=\"band\"><div class=\"band-head\"><h3>Середні і дисперсії ознак</h3><span class=\"band-meta\">D</span></div>"
        + table(["Ознака", "M[К1]", "D[К1]", "M[К2]", "D[К2]"], model.indexes.map(function (feat, i) {
          return [
            ds.features[feat].id,
            num(model.m1.mean[i], 4),
            num(model.m1.cov[i][i], 4),
            num(model.m2.mean[i], 4),
            num(model.m2.cov[i][i], 4)
          ];
        }))
        + "</section>"
        + "<div class=\"split-2\">"
        + corrSection("Кореляції К1", model.m1.corr)
        + corrSection("Кореляції К2", model.m2.corr)
        + "</div>";
    }

    if (model.singular) {
      body += "<div class=\"notice-warn\">" + model.reason + ". Коефіцієнти і поріг не видаються. Змініть набір увімкнених ознак.</div>";
    } else {
      body += ""
        + "<div class=\"readout-strip\">"
        + "<div class=\"readout-cell\"><div class=\"readout-label\">M[G | К1]</div><div class=\"readout-val\">" + num(model.mg1, 3) + "</div><div class=\"readout-sub\">К1: " + model.k1 + " шт.</div></div>"
        + "<div class=\"readout-cell\"><div class=\"readout-label\">M[G | К2]</div><div class=\"readout-val\">" + num(model.mg2, 3) + "</div><div class=\"readout-sub\">К2: " + model.k2 + " шт.</div></div>"
        + "<div class=\"readout-cell\"><div class=\"readout-label\">Поріг Пg</div><div class=\"readout-val\">" + num(model.gate, 3) + "</div><div class=\"readout-sub\">Перебір між середніми</div></div>"
        + "<div class=\"readout-cell\"><div class=\"readout-label\">Рпом</div><div class=\"readout-val\">" + pct(model.pWrong) + "</div><div class=\"readout-sub\">Рвірн = " + pct(1 - model.pWrong) + "</div></div>"
        + "</div>"
        + "<div class=\"split-2\">"
        + "<section class=\"pane\"><h3>Коефіцієнти функції G</h3>"
        + table(["Ознака", "Коефіцієнт a"], model.indexes.map(function (feat, i) {
          return [ds.features[feat].id, num(model.coeff[i])];
        }))
        + "</section>"
        + "<section class=\"pane\"><h3>Поза навчальною вибіркою</h3>"
        + table(["№", "Скор G", "Рішення"], model.test.map(function (row) {
          return ["#" + row.n, num(row.g, 3), mark(row.decision === 1 ? "k1" : "k2", "К" + row.decision)];
        }), { 2: false })
        + "</section></div>"
        + "<section class=\"band\"><details><summary>Деталізація навчальної вибірки (24 шт.)</summary>"
        + table(["№", "Скор G", "Факт", "Рішення"], model.scored.map(function (row) {
          return [
            "#" + row.n,
            num(row.g, 3),
            mark(row.truth === 1 ? "k1" : "k2", "К" + row.truth),
            mark(row.decision === 1 ? "k1" : "k2", "К" + row.decision)
          ];
        }), { 2: false, 3: false })
        + "</details></section>";
    }

    host.innerHTML = body;
    host.querySelectorAll("[data-feat]").forEach(function (box) {
      box.addEventListener("change", function () {
        state.enabled[Number(box.getAttribute("data-feat"))] = box.checked;
        render();
      });
    });
  }

  function renderModelPotential(host, ds) {
    var pState = state.pot;
    var result = runPotentialModel(ds);

    host.innerHTML = ""
      + "<div class=\"page-bar\"><h1>Потенціальні функції</h1></div>"
      + "<div class=\"notice\">"
      + "R = √(Σ μᵢ dᵢ²), потенціал 1/(1 + α·R^β). Рішення К1, якщо (Σ К1 − Σ К2) ≥ поріг."
      + "</div>"
      + "<section class=\"band\"><div class=\"band-head\"><h3>Параметри потенціальної функції</h3><span class=\"band-meta\">Рівні ваги μᵢ = 1/9</span></div>"
      + "<div class=\"form-row\">"
      + "<label class=\"field\"><span>Коефіцієнт α</span><input id=\"pot-alpha\" type=\"number\" step=\"0.1\" value=\"" + pState.alpha + "\" style=\"width:104px\"></label>"
      + "<label class=\"field\"><span>Степінь β</span><input id=\"pot-beta\" type=\"number\" step=\"0.1\" value=\"" + pState.beta + "\" style=\"width:104px\"></label>"
      + "<label class=\"field\"><span>Пороги через кому</span><input id=\"pot-gates\" type=\"text\" value=\"" + pState.gates + "\" style=\"width:240px\" placeholder=\"0, 0.5, 1\"></label>"
      + "<button type=\"button\" class=\"btn-primary\" id=\"pot-run\">Порахувати</button>"
      + "<button type=\"button\" class=\"btn-flat\" id=\"pot-fill\">α = 1, β = 2</button>"
      + "</div></section>"
      + "<div id=\"pot-out\"></div>";

    var out = document.getElementById("pot-out");
    if (result.idle) {
      out.innerHTML = "<div class=\"notice-warn\">Введіть α, β та список порогів і натисніть «Порахувати».</div>";
    } else if (result.error) {
      out.innerHTML = "<div class=\"notice-warn\">" + result.error + "</div>";
    } else {
      out.innerHTML = ""
        + "<div class=\"split-2\">"
        + "<section class=\"pane\"><h3>Ризики та точність за порогами</h3>"
        + table(["Поріг", "n(ріш К1)", "n(ріш К2)", "P(ріш К1)", "P(ріш К2)", "Ризик споживача", "Ризик виробника", "Pпом"], result.gates.map(function (r) {
          return [num(r.gate), r.n1, r.n2, pct(r.p1), pct(r.p2), pct(r.consumer), pct(r.producer), pct(r.pWrong)];
        }))
        + "</section>"
        + "<section class=\"pane\"><h3>Криві ризиків від порога</h3><canvas id=\"m5-risks\" width=\"580\" height=\"270\"></canvas>"
        + "<div class=\"plot-legend\"><span>" + mark("k2", "Ризик споживача") + "</span><span>" + mark("k1", "Ризик виробника") + "</span><span>" + mark("cur", "Загальна Pпом") + "</span></div></section>"
        + "</div>"
        + "<div class=\"split-2\">"
        + "<section class=\"pane\"><h3>Поза навчальною вибіркою</h3>"
        + table(["№", "Σ К1 − Σ К2", "Рішення (поріг " + num(result.gates[0].gate) + ")"], result.test.map(function (r) {
          var dec = r.diff >= result.gates[0].gate ? 1 : 2;
          return ["#" + r.n, num(r.diff, 3), mark(dec === 1 ? "k1" : "k2", "К" + dec)];
        }), { 2: false })
        + "</section>"
        + "<section class=\"pane\"><h3>Моменти ознак на навчальній вибірці</h3>"
        + table(["Ознака", "M", "σ"], ds.features.map(function (f, i) {
          return [f.id, num(result.norm.mean[i], 4), num(result.norm.sigma[i], 4)];
        }), { 0: false })
        + "</section></div>"
        + "<section class=\"band\"><details open><summary>Навчальна вибірка: ознаки, нормовані z, суми потенціалів</summary>"
        + table(["№"].concat(ds.features.map(function (f) { return f.id; })).concat(ds.features.map(function (f) { return "z" + f.id.slice(1); })).concat(["Σ К1", "Σ К2", "Різниця", "Факт"]), result.rows.map(function (r) {
          return ["#" + r.n]
            .concat(r.raw.map(function (value) { return num(value, 3); }))
            .concat(r.z.map(function (value) { return num(value, 3); }))
            .concat([num(r.s1, 3), num(r.s2, 3), num(r.diff, 3), mark(r.klass === 1 ? "k1" : "k2", "К" + r.klass)]);
        }), (function () {
          var skip = { 0: false };
          skip[1 + ds.features.length * 2 + 3] = false;
          return skip;
        })())
        + "</details></section>";

      drawPotRisks(document.getElementById("m5-risks"), result.gates);
      redrawCharts = function () {
        var risks = document.getElementById("m5-risks");
        if (risks) drawPotRisks(risks, result.gates);
      };
    }

    document.getElementById("pot-fill").addEventListener("click", function () {
      pState.alpha = "1";
      pState.beta = "2";
      pState.gates = "0, 0.5, 1";
      document.getElementById("pot-alpha").value = pState.alpha;
      document.getElementById("pot-beta").value = pState.beta;
      document.getElementById("pot-gates").value = pState.gates;
    });

    document.getElementById("pot-run").addEventListener("click", function () {
      pState.alpha = document.getElementById("pot-alpha").value;
      pState.beta = document.getElementById("pot-beta").value;
      pState.gates = document.getElementById("pot-gates").value;
      pState.calculated = true;
      render();
    });
  }

  function renderInspect(ds) {
    var selIdx = Math.min(state.inspect.selected, ds.test.length - 1);
    var baseRow = ds.test[selIdx];
    var xVec = state.inspect.custom && state.inspect.custom.length === 9 ? state.inspect.custom : baseRow.x.slice();
    var noiseVal = state.inspect.noiseX !== null ? state.inspect.noiseX : (ds.normal ? ds.normal.x[1] : xVec[8]);

    var l4 = TPRCalc.lab4(ds.train, ds.test, state.enabled);
    var one4 = TPRCalc.scoreOneLab4(l4, xVec);

    var pState = state.pot;
    var w9 = [1/9, 1/9, 1/9, 1/9, 1/9, 1/9, 1/9, 1/9, 1/9];
    var potAlpha = Number(pState.alpha) || 1;
    var potBeta = Number(pState.beta) || 2;
    var potGateList = String(pState.gates).split(/[,;\s]+/).filter(Boolean).map(Number);
    var potGate = potGateList.length && isFinite(potGateList[0]) ? potGateList[0] : 0;
    var one5 = TPRCalc.scoreOneLab5(ds.train, potAlpha, potBeta, w9, potGate, xVec);

    var fc = TPRCalc.scoreOneForecast(ds.normal, ds.normal.r2, noiseVal, ds.normal.yGate);

    var optionsHtml = ds.test.map(function (row, idx) {
      return "<option value=\"" + idx + "\"" + (idx === selIdx ? " selected" : "") + ">№ " + row.n + "</option>";
    }).join("");

    var sensorInputs = ds.features.map(function (f, i) {
      return "<label class=\"field\"><span>" + f.id + "</span>"
        + "<input type=\"number\" step=\"0.05\" data-sensor=\"" + i + "\" value=\"" + xVec[i] + "\"></label>";
    }).join("");

    var gHtml = "<p class=\"notice-warn\">Коефіцієнти G не обчислені.</p>";
    if (one4) {
      gHtml = "<p style=\"margin:0;font-size:13px;color:var(--color-ink-2)\">G = <strong style=\"color:var(--color-ink)\">" + num(one4.g, 3) + "</strong>, Пg = <strong style=\"color:var(--color-ink)\">" + num(l4.gate, 3) + "</strong> " + mark(one4.decision === 1 ? "k1" : "k2", "К" + one4.decision) + "</p>";
    }

    var potHtml = "<p class=\"notice\">Задайте α, β і поріг у розділі «Потенціальні функції».</p>";
    if (one5) {
      potHtml = "<p style=\"margin:0;font-size:13px;color:var(--color-ink-2)\">Σ К1 = <strong style=\"color:var(--color-ink)\">" + num(one5.s1, 3) + "</strong>, Σ К2 = <strong style=\"color:var(--color-ink)\">" + num(one5.s2, 3) + "</strong>, Σ К1 − Σ К2 = <strong style=\"color:var(--color-ink)\">" + num(one5.diff, 3) + "</strong>, поріг " + num(potGate) + " " + mark(one5.decision === 1 ? "k1" : "k2", "К" + one5.decision) + "</p>";
    }

    var fcHtml = "<div class=\"readout-strip\" style=\"border-bottom:0;padding-top:0\">"
        + "<div class=\"readout-cell\"><div class=\"readout-label\">M[Y|X]</div><div class=\"readout-val\">" + num(fc.mean, 2) + "</div><div class=\"readout-sub\">σ = " + num(fc.sigma, 2) + ", r = " + num(ds.normal.r2) + "</div></div>"
        + "<div class=\"readout-cell\"><div class=\"readout-label\">P(Y &gt; Yгр)</div><div class=\"readout-val\">" + pct(fc.pPass) + "</div><div class=\"readout-sub\">X = " + num(noiseVal, 2) + ", Yгр = " + num(ds.normal.yGate, 2) + "</div></div>"
        + "</div>";

    screen.innerHTML = ""
      + "<div class=\"page-bar\"><h1>Екземпляр поза навчальною вибіркою</h1></div>"
      + "<div class=\"inspect-split\">"
      + "<aside class=\"inspect-left\">"
      + "<div class=\"form-row\">"
      + "<label class=\"field\" style=\"flex:1;min-width:0\"><span>№</span><select id=\"insp-select\">" + optionsHtml + "</select></label>"
      + "<button type=\"button\" class=\"btn-flat\" id=\"insp-reset\">Скинути</button>"
      + "</div>"
      + "<div class=\"sensor-grid\">" + sensorInputs + "</div>"
      + "<div class=\"form-row\" style=\"margin-top:12px;margin-bottom:0\">"
      + "<label class=\"field\" style=\"flex:1;min-width:0\"><span>X для прогнозу Y</span><input id=\"insp-noise\" type=\"number\" step=\"0.1\" value=\"" + noiseVal + "\"></label>"
      + "</div></aside>"
      + "<section class=\"inspect-right\">"
      + "<div class=\"sub-block\" style=\"border-top:0;padding-top:0\"><h3>Прогноз Y</h3>" + fcHtml + "</div>"
      + "<div class=\"sub-block\"><h3>G і Пg</h3>" + gHtml + "</div>"
      + "<div class=\"sub-block\"><h3>Потенціали</h3>" + potHtml + "</div>"
      + "</section></div>";

    document.getElementById("insp-select").addEventListener("change", function (e) {
      state.inspect.selected = Number(e.target.value);
      state.inspect.custom = null;
      state.inspect.noiseX = null;
      render();
    });
    document.getElementById("insp-reset").addEventListener("click", function () {
      state.inspect.custom = null;
      state.inspect.noiseX = null;
      render();
    });
    screen.querySelectorAll("[data-sensor]").forEach(function (inp) {
      inp.addEventListener("change", function () {
        var next = xVec.slice();
        var v = Number(inp.value);
        if (isFinite(v)) next[Number(inp.getAttribute("data-sensor"))] = v;
        state.inspect.custom = next;
        render();
      });
    });
    var noiseInp = document.getElementById("insp-noise");
    if (noiseInp) {
      noiseInp.addEventListener("change", function () {
        var v = Number(noiseInp.value);
        if (isFinite(v)) {
          state.inspect.noiseX = v;
          render();
        }
      });
    }
  }

  function render() {
    redrawCharts = function () {};
    var ds = getDataset();
    renderChrome();
    if (state.tab === "forecast") renderForecast(ds);
    else if (state.tab === "bayes") renderModelBayes(screen, ds);
    else if (state.tab === "discriminant") renderModelDiscriminant(screen, ds);
    else if (state.tab === "potential") renderModelPotential(screen, ds);
    else if (state.tab === "inspect") renderInspect(ds);
    else renderModelThreshold(screen, ds);
  }

  navEl.addEventListener("click", function (event) {
    var btn = event.target.closest("[data-tab]");
    if (!btn) return;
    state.tab = btn.getAttribute("data-tab");
    render();
  });

  window.addEventListener("resize", function () {
    redrawCharts();
  });

  render();
}());
