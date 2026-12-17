  var SQRT2PI = Math.sqrt(2 * Math.PI);
  var GRID = [0, 0.2, 0.4, 0.6, 0.8, 1, 2, 3];

  function erf(x) {
    var s = x < 0 ? -1 : 1;
    var a = Math.abs(x);
    var t = 1 / (1 + 0.3275911 * a);
    var y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a);
    return s * y;
  }

  function phi(z) {
    return Math.exp(-0.5 * z * z) / SQRT2PI;
  }

  function Phi(z) {
    return 0.5 * (1 + erf(z / Math.SQRT2));
  }

  function normalPdf(x, mean, sigma) {
    if (!(sigma > 0)) return null;
    var z = (x - mean) / sigma;
    return phi(z) / sigma;
  }

  function joint(x, y, v, r) {
    var rho = 1 - r * r;
    if (rho <= 0 || !(v.sx > 0) || !(v.sy > 0)) return null;
    var zx = (x - v.mx) / v.sx;
    var zy = (y - v.my) / v.sy;
    var q = (zx * zx + zy * zy - 2 * r * zx * zy) / rho;
    return Math.exp(-0.5 * q) / (2 * Math.PI * v.sx * v.sy * Math.sqrt(rho));
  }

  function condMean(x, v, r) {
    return v.my + r * (v.sy / v.sx) * (x - v.mx);
  }

  function condVar(v, r) {
    return v.sy * v.sy * (1 - r * r);
  }

  function errorVar(dy, r) {
    return dy * (1 - r * r);
  }

  function offsets(center, sigma) {
    var rows = [{ label: "0", y: center }];
    GRID.forEach(function (g) {
      if (g === 0) return;
      rows.push({ label: "+" + g, y: center + g * sigma });
      rows.push({ label: "−" + g, y: center - g * sigma });
    });
    return rows;
  }

  function halfInterval(fn, a, b, steps) {
    var left = a;
    var right = b;
    var i;
    for (i = 0; i < steps; i += 1) {
      var mid = (left + right) / 2;
      var lq = (left + mid) / 2;
      var rq = (mid + right) / 2;
      if (fn(lq) > fn(rq)) right = mid;
      else left = mid;
    }
    return (left + right) / 2;
  }

  function parabolaVertex(xs, ys) {
    var x1 = xs[0];
    var x2 = xs[1];
    var x3 = xs[2];
    var y1 = ys[0];
    var y2 = ys[1];
    var y3 = ys[2];
    var d = (x1 - x2) * (x1 - x3) * (x2 - x3);
    if (d === 0) return null;
    var a = (x3 * (y2 - y1) + x2 * (y1 - y3) + x1 * (y3 - y2)) / d;
    var b = (x3 * x3 * (y1 - y2) + x2 * x2 * (y3 - y1) + x1 * x1 * (y2 - y3)) / d;
    if (a === 0) return null;
    return -b / (2 * a);
  }

  function lab1(rows, variant, predictHighIsK1, options) {
    var scale = options && options.scale !== undefined ? options.scale : variant;
    var yGate = options && options.yGate !== undefined ? options.yGate : variant;
    var points = rows.map(function (row) {
      return { n: row.n, x: row.u * scale, y: row.a };
    });
    var xs = points.map(function (p) { return p.x; }).sort(function (a, b) { return a - b; });
    var xmin = xs[0];
    var xmax = xs[xs.length - 1];
    var grid = [xmin - 1e-9].concat(xs).concat([xmax + 1e-9]);
    var seen = {};
    grid = grid.filter(function (x) {
      var key = x.toFixed(8);
      if (seen[key]) return false;
      seen[key] = true;
      return true;
    });
    function truthK1(y) { return y > yGate; }
    function decisionK1(x, gate) {
      return predictHighIsK1 ? x > gate : x <= gate;
    }
    var table = grid.map(function (gate) {
      var n11 = 0;
      var n22 = 0;
      var n12 = 0;
      var n21 = 0;
      points.forEach(function (p) {
        var truth = truthK1(p.y);
        var decision = decisionK1(p.x, gate);
        if (decision && truth) n11 += 1;
        else if (!decision && !truth) n22 += 1;
        else if (decision && !truth) n12 += 1;
        else n21 += 1;
      });
      var n = points.length;
      var n1 = n11 + n12;
      var n2 = n22 + n21;
      var t1 = n11 + n21;
      var t2 = n22 + n12;
      function ratio(a, b) { return b === 0 ? null : a / b; }
      var pCorrect = (n11 + n22) / n;
      return {
        gate: gate,
        n11: n11, n22: n22, n12: n12, n21: n21,
        n1: n1, n2: n2,
        pCorrect: pCorrect,
        pWrong: 1 - pCorrect,
        pDec1: n1 / n,
        pDec2: n2 / n,
        pTruthGivenDec12: ratio(n21, n2),
        pTruthGivenDec21: ratio(n12, n1),
        pDecGivenTruth12: ratio(n12, t2),
        pDecGivenTruth21: ratio(n21, t1)
      };
    });
    var best = table[0].pCorrect;
    table.forEach(function (row) { if (row.pCorrect > best) best = row.pCorrect; });
    var winners = table.filter(function (row) { return row.pCorrect === best; });
    winners.sort(function (a, b) { return a.gate - b.gate; });
    var truths = points.filter(function (p) { return truthK1(p.y); }).length;
    return {
      points: points,
      yGate: yGate,
      table: table,
      best: winners[0],
      tieCount: winners.length,
      trueK1: truths,
      trueK2: points.length - truths,
      degenerate: truths === 0 || truths === points.length
    };
  }

  function densityAt(v, r, x, y) {
    var mean = condMean(x, v, r);
    var variance = condVar(v, r);
    if (variance <= 1e-15) return null;
    return normalPdf(y, mean, Math.sqrt(variance));
  }

  function lab2(v) {
    var rs = [];
    var i;
    for (i = 0; i <= 10; i += 1) rs.push(i / 10);
    var dy = v.sy * v.sy;
    var sweep = rs.map(function (absR) {
      return {
        r: absR,
        d1: errorVar(dy, absR),
        d2: errorVar(2 * dy, absR),
        d4: errorVar(4 * dy, absR)
      };
    });
    var marginal = offsets(v.my, v.sy).map(function (row) {
      return { label: row.label, y: row.y, w: normalPdf(row.y, v.my, v.sy) };
    });
    function curves(r) {
      return v.x.map(function (x, index) {
        var mean = condMean(x, v, r);
        var variance = condVar(v, r);
        var sigma = variance <= 0 ? 0 : Math.sqrt(variance);
        var rows = offsets(mean, v.sy).map(function (row) {
          return {
            label: row.label,
            y: row.y,
            w: sigma === 0 ? null : normalPdf(row.y, mean, sigma)
          };
        });
        return { index: index + 1, x: x, mean: mean, variance: variance, rows: rows };
      });
    }
    function search(r) {
      var x = v.x[1];
      var mean = condMean(x, v, r);
      var variance = condVar(v, r);
      if (variance <= 1e-15) {
        return { r: r, x: x, mean: mean, variance: variance, skipped: true };
      }
      var sigma = Math.sqrt(variance);
      function fn(y) { return normalPdf(y, mean, sigma); }
      var a = v.my - 10 * v.sy;
      var b = v.my + 10 * v.sy;
      var half = halfInterval(fn, a, b, 8);
      var newton = mean;
      var px = [v.my - v.sy, v.my, v.my + v.sy];
      var py = px.map(fn);
      var powell = parabolaVertex(px, py);
      function err(value) {
        if (value === null || !isFinite(value)) return null;
        var abs = Math.abs(value - mean);
        return { value: value, abs: abs, rel: mean === 0 ? null : abs / Math.abs(mean) };
      }
      return {
        r: r, x: x, mean: mean, variance: variance, skipped: false,
        interval: [a, b],
        half: err(half),
        newton: err(newton),
        powell: err(powell)
      };
    }
    var wyAtMean = normalPdf(v.my, v.my, v.sy);
    var check = 1 / (v.sy * SQRT2PI);
    var wx = offsets(v.mx, v.sx).map(function (row) {
      return { label: row.label, x: row.y, w: normalPdf(row.y, v.mx, v.sx) };
    });
    function jointGrid(r) {
      var xs = offsets(v.mx, v.sx);
      var ys = offsets(v.my, v.sy);
      return {
        r: r,
        xs: xs.map(function (row) { return { label: row.label, x: row.y }; }),
        rows: ys.map(function (yrow) {
          return {
            label: yrow.label,
            y: yrow.y,
            w: xs.map(function (xrow) { return joint(xrow.y, yrow.y, v, r); })
          };
        })
      };
    }
    return {
      sweep: sweep,
      marginal: marginal,
      wx: wx,
      joint1: jointGrid(v.r1),
      joint2: jointGrid(v.r2),
      curves1: curves(v.r1),
      curves2: curves(v.r2),
      search1: search(v.r1),
      search2: search(v.r2),
      check: { got: wyAtMean, expect: check, ok: Math.abs(wyAtMean - check) < 1e-9 }
    };
  }

  function simpson(fn, a, b, n) {
    var steps = n % 2 === 0 ? n : n + 1;
    var h = (b - a) / steps;
    var sum = fn(a) + fn(b);
    var i;
    for (i = 1; i < steps; i += 1) {
      sum += (i % 2 === 0 ? 2 : 4) * fn(a + i * h);
    }
    return sum * h / 3;
  }

  function lab3(v, options) {
    var r = options && options.r !== undefined ? options.r : -0.9;
    var yGate = options && options.yGate !== undefined ? options.yGate : (v.my - v.sx);
    var z = (yGate - v.my) / v.sy;
    var pK2 = Phi(z);
    var pK1 = 1 - pK2;
    var millsHigh = pK1 < 1e-12 ? null : phi(z) / pK1;
    var millsLow = pK2 < 1e-12 ? null : phi(z) / pK2;
    var meanX1 = millsHigh === null ? null : v.mx + r * v.sx * millsHigh;
    var meanX2 = millsLow === null ? null : v.mx - r * v.sx * millsLow;
    function wMarginalX(x) { return normalPdf(x, v.mx, v.sx); }
    function wGivenClass(x, klass) {
      var p = klass === 1 ? pK1 : pK2;
      if (!(p > 1e-12)) return null;
      var y0 = klass === 1 ? yGate : v.my - 12 * v.sy;
      var y1 = klass === 1 ? v.my + 12 * v.sy : yGate;
      var mass = simpson(function (y) { return joint(x, y, v, r) || 0; }, y0, y1, 240);
      return mass / p;
    }
    var xGrid = offsets(v.mx, v.sx).map(function (row) {
      return { label: row.label, x: row.y, w: wMarginalX(row.y) };
    });
    function classGrid(mean, klass) {
      if (mean === null) return [];
      return offsets(mean, v.sx).map(function (row) {
        return { label: row.label, x: row.y, w: wGivenClass(row.y, klass) };
      });
    }
    var scanA = v.mx - 8 * v.sx;
    var scanB = v.mx + 8 * v.sx;
    var samples = [];
    var s;
    for (s = 0; s <= 400; s += 1) {
      var x = scanA + (scanB - scanA) * s / 400;
      var w1 = wGivenClass(x, 1);
      var w2 = wGivenClass(x, 2);
      var lambda = w1 !== null && w2 !== null && w2 > 0 ? w1 / w2 : null;
      samples.push({ x: x, lambda: lambda });
    }
    var lambdaGate = pK1 > 1e-12 ? pK2 / pK1 : null;
    var cross = null;
    var highIsK1 = null;
    if (lambdaGate !== null) {
      for (s = 1; s < samples.length; s += 1) {
        var a = samples[s - 1];
        var b = samples[s];
        if (a.lambda === null || b.lambda === null) continue;
        if ((a.lambda - lambdaGate) * (b.lambda - lambdaGate) <= 0) {
          var t = (lambdaGate - a.lambda) / (b.lambda - a.lambda || 1);
          cross = a.x + t * (b.x - a.x);
          break;
        }
      }
      var tail = samples[samples.length - 1].lambda;
      highIsK1 = tail !== null && tail > lambdaGate;
    }
    function decisionK1(x) {
      if (cross === null) return null;
      return highIsK1 ? x > cross : x <= cross;
    }
    var four = v.x.map(function (x, index) {
      var w1 = wGivenClass(x, 1);
      var w2 = wGivenClass(x, 2);
      var lambda = w1 !== null && w2 !== null && w2 > 0 ? w1 / w2 : null;
      var byLambda = lambda === null || lambdaGate === null ? null : lambda > lambdaGate;
      var byGate = decisionK1(x);
      return {
        index: index + 1, x: x, lambda: lambda,
        byLambda: byLambda, byGate: byGate,
        differ: byLambda !== null && byGate !== null && byLambda !== byGate
      };
    });
    function meanYGivenDecision(isK1) {
      if (cross === null) return null;
      var zx = (cross - v.mx) / v.sx;
      var above = highIsK1 ? isK1 : !isK1;
      if (above) {
        var p = 1 - Phi(zx);
        if (p < 1e-12) return null;
        return v.my + r * v.sy * phi(zx) / p;
      }
      var q = Phi(zx);
      if (q < 1e-12) return null;
      return v.my - r * v.sy * phi(zx) / q;
    }
    function decisionGap(rr) {
      var local = [];
      var i;
      for (i = 0; i <= 200; i += 1) {
        var x = scanA + (scanB - scanA) * i / 200;
        var y0a = yGate;
        var y1a = v.my + 12 * v.sy;
        var y0b = v.my - 12 * v.sy;
        var y1b = yGate;
        var mass1 = pK1 < 1e-12 ? null : simpson(function (y) { return joint(x, y, v, rr) || 0; }, y0a, y1a, 80) / pK1;
        var mass2 = pK2 < 1e-12 ? null : simpson(function (y) { return joint(x, y, v, rr) || 0; }, y0b, y1b, 80) / pK2;
        var lambda = mass1 !== null && mass2 !== null && mass2 > 0 ? mass1 / mass2 : null;
        local.push({ x: x, lambda: lambda });
      }
      var found = null;
      var tailHigh = null;
      for (i = 1; i < local.length; i += 1) {
        var aa = local[i - 1];
        var bb = local[i];
        if (aa.lambda === null || bb.lambda === null || lambdaGate === null) continue;
        if ((aa.lambda - lambdaGate) * (bb.lambda - lambdaGate) <= 0 && bb.lambda !== aa.lambda) {
          var t = (lambdaGate - aa.lambda) / (bb.lambda - aa.lambda);
          found = aa.x + t * (bb.x - aa.x);
          break;
        }
      }
      var tail = local[local.length - 1].lambda;
      tailHigh = tail !== null && lambdaGate !== null && tail > lambdaGate;
      if (found === null) return { r: rr, gap: null };
      var zx = (found - v.mx) / v.sx;
      function meanY(above) {
        if (above) {
          var p = 1 - Phi(zx);
          if (p < 1e-12) return null;
          return v.my + rr * v.sy * phi(zx) / p;
        }
        var q = Phi(zx);
        if (q < 1e-12) return null;
        return v.my - rr * v.sy * phi(zx) / q;
      }
      var mDec1 = meanY(tailHigh);
      var mDec2 = meanY(!tailHigh);
      if (mDec1 === null || mDec2 === null) return { r: rr, gap: null, xGate: found };
      return { r: rr, gap: Math.abs(mDec1 - mDec2), xGate: found };
    }
    var spread = [1, 0.8, 0.6, 0.4, 0.2, 0.1].map(function (f) {
      var row = decisionGap(r * f);
      row.f = f;
      return row;
    });
    var pDec1 = null;
    var pDec2 = null;
    if (cross !== null && highIsK1 !== null) {
      var zxGate = (cross - v.mx) / v.sx;
      pDec1 = highIsK1 ? 1 - Phi(zxGate) : Phi(zxGate);
      pDec2 = 1 - pDec1;
    }
    var yGrid = offsets(v.my, v.sy).map(function (row) {
      return { label: row.label, y: row.y, w: normalPdf(row.y, v.my, v.sy) };
    });
    var meanYDec1 = meanYGivenDecision(true);
    var meanYDec2 = meanYGivenDecision(false);
    function wYGivenDecision(y, isK1) {
      if (cross === null || highIsK1 === null) return null;
      var p = isK1 ? pDec1 : pDec2;
      if (!(p > 1e-12)) return null;
      var regionHigh = highIsK1 ? isK1 : !isK1;
      var x0 = regionHigh ? cross : scanA;
      var x1 = regionHigh ? scanB : cross;
      if (!(x1 > x0)) return null;
      var mass = simpson(function (x) { return joint(x, y, v, r) || 0; }, x0, x1, 160);
      return mass / p;
    }
    function decisionYGrid(mean, isK1) {
      if (mean === null) return [];
      return offsets(mean, v.sy).map(function (row) {
        return { label: row.label, y: row.y, w: wYGivenDecision(row.y, isK1) };
      });
    }
    return {
      r: r,
      yGate: yGate,
      pK1: pK1,
      pK2: pK2,
      pDec1: pDec1,
      pDec2: pDec2,
      yGrid: yGrid,
      meanX1: meanX1,
      meanX2: meanX2,
      xGrid: xGrid,
      gridK1: classGrid(meanX1, 1),
      gridK2: classGrid(meanX2, 2),
      gridYDec1: decisionYGrid(meanYDec1, true),
      gridYDec2: decisionYGrid(meanYDec2, false),
      lambdaGate: lambdaGate,
      xGate: cross,
      highIsK1: highIsK1,
      four: four,
      meanYDec1: meanYDec1,
      meanYDec2: meanYDec2,
      spread: spread
    };
  }

  function solve(matrix, vector) {
    var n = vector.length;
    var m = matrix.map(function (row, i) { return row.concat([vector[i]]); });
    var eps = 1e-10;
    var col;
    var row;
    var c;
    for (col = 0; col < n; col += 1) {
      var pivot = col;
      for (row = col + 1; row < n; row += 1) {
        if (Math.abs(m[row][col]) > Math.abs(m[pivot][col])) pivot = row;
      }
      if (Math.abs(m[pivot][col]) < eps) return null;
      var tmp = m[col];
      m[col] = m[pivot];
      m[pivot] = tmp;
      var div = m[col][col];
      for (c = col; c <= n; c += 1) m[col][c] /= div;
      for (row = 0; row < n; row += 1) {
        if (row === col) continue;
        var factor = m[row][col];
        for (c = col; c <= n; c += 1) m[row][c] -= factor * m[col][c];
      }
    }
    return m.map(function (line) { return line[n]; });
  }

  function moments(rows, indexes) {
    var k = indexes.length;
    var n = rows.length;
    var mean = indexes.map(function (feature) {
      var s = 0;
      rows.forEach(function (row) { s += row.x[feature]; });
      return s / n;
    });
    var cov = indexes.map(function () { return indexes.map(function () { return 0; }); });
    rows.forEach(function (row) {
      indexes.forEach(function (feature, i) {
        indexes.forEach(function (other, j) {
          cov[i][j] += (row.x[feature] - mean[i]) * (row.x[other] - mean[j]);
        });
      });
    });
    var den = n - 1;
    if (den <= 0) return null;
    cov.forEach(function (line, i) {
      line.forEach(function (value, j) { cov[i][j] = value / den; });
    });
    var corr = cov.map(function (line, i) {
      return line.map(function (value, j) {
        var d = Math.sqrt(cov[i][i] * cov[j][j]);
        if (d < 1e-12) return null;
        return i === j ? 1 : value / d;
      });
    });
    return { n: n, mean: mean, cov: cov, corr: corr };
  }

  function lab4(train, test, enabled) {
    var indexes = [];
    enabled.forEach(function (on, i) { if (on) indexes.push(i); });
    var k1 = train.filter(function (row) { return row.rel === 1; });
    var k2 = train.filter(function (row) { return row.rel !== 1; });
    var m1 = moments(k1, indexes);
    var m2 = moments(k2, indexes);
    if (!m1 || !m2 || indexes.length === 0) {
      return { indexes: indexes, k1: k1.length, k2: k2.length, singular: true, reason: "порожній клас або немає ознак" };
    }
    function rankOf(cov) {
      var copy = cov.map(function (line) { return line.slice(); });
      var n = copy.length;
      var rank = 0;
      var col;
      var row;
      var eps = 1e-8;
      for (col = 0; col < n; col += 1) {
        var pivot = col;
        for (row = col; row < n; row += 1) {
          if (Math.abs(copy[row][col]) > Math.abs(copy[pivot][col])) pivot = row;
        }
        if (Math.abs(copy[pivot][col]) < eps) continue;
        var tmp = copy[col];
        copy[col] = copy[pivot];
        copy[pivot] = tmp;
        rank += 1;
        var div = copy[col][col];
        for (row = col + 1; row < n; row += 1) {
          var factor = copy[row][col] / div;
          var c;
          for (c = col; c < n; c += 1) copy[row][c] -= factor * copy[col][c];
        }
      }
      return rank;
    }
    var sum = m1.cov.map(function (line, i) {
      return line.map(function (value, j) { return value + m2.cov[i][j]; });
    });
    var delta = m1.mean.map(function (value, i) { return value - m2.mean[i]; });
    var coeff = solve(sum, delta);
    if (!coeff) {
      return {
        indexes: indexes, k1: k1.length, k2: k2.length,
        m1: m1, m2: m2, singular: true,
        rank1: rankOf(m1.cov), rank2: rankOf(m2.cov), rankSum: rankOf(sum),
        reason: "система вироджена: ранг суми коваріацій менший за число ознак"
      };
    }
    function gOf(row) {
      var g = 0;
      indexes.forEach(function (feature, i) { g += coeff[i] * row.x[feature]; });
      return g;
    }
    function meanG(block, means) {
      var g = 0;
      indexes.forEach(function (feature, i) { g += coeff[i] * means[i]; });
      return g;
    }
    var mg1 = meanG(k1, m1.mean);
    var mg2 = meanG(k2, m2.mean);
    var k1High = mg1 > mg2;
    var lo = Math.min(mg1, mg2);
    var hi = Math.max(mg1, mg2);
    var values = train.map(function (row) { return { row: row, g: gOf(row) }; });
    var candidates = [];
    values.forEach(function (item) {
      if (item.g > lo && item.g < hi) candidates.push(item.g);
    });
    candidates.push((lo + hi) / 2);
    var uniq = {};
    candidates = candidates.filter(function (g) {
      var key = g.toFixed(8);
      if (uniq[key]) return false;
      uniq[key] = true;
      return true;
    });
    function predict(g, gate) {
      if (k1High) return g >= gate ? 1 : 2;
      return g < gate ? 1 : 2;
    }
    function wrongRate(gate) {
      var wrong = 0;
      values.forEach(function (item) {
        var truth = item.row.rel === 1 ? 1 : 2;
        if (predict(item.g, gate) !== truth) wrong += 1;
      });
      return wrong / values.length;
    }
    var best = null;
    candidates.forEach(function (gate) {
      var rate = wrongRate(gate);
      if (!best || rate < best.rate - 1e-12 || (Math.abs(rate - best.rate) <= 1e-12 && Math.abs(gate - (lo + hi) / 2) < Math.abs(best.gate - (lo + hi) / 2))) {
        best = { gate: gate, rate: rate };
      }
    });
    var scored = values.map(function (item) {
      return {
        n: item.row.n,
        g: item.g,
        truth: item.row.rel === 1 ? 1 : 2,
        decision: predict(item.g, best.gate)
      };
    });
    var testOut = test.map(function (row) {
      var g = gOf(row);
      return { n: row.n, g: g, decision: predict(g, best.gate) };
    });
    function quadForm(vector, cov) {
      var total = 0;
      var i;
      var j;
      for (i = 0; i < vector.length; i += 1) {
        for (j = 0; j < vector.length; j += 1) total += vector[i] * cov[i][j] * vector[j];
      }
      return total;
    }
    return {
      indexes: indexes, k1: k1.length, k2: k2.length,
      m1: m1, m2: m2, coeff: coeff, singular: false,
      rank1: rankOf(m1.cov), rank2: rankOf(m2.cov), rankSum: rankOf(sum),
      mg1: mg1, mg2: mg2, dg1: quadForm(coeff, m1.cov), dg2: quadForm(coeff, m2.cov), k1High: k1High,
      gate: best.gate, pWrong: best.rate,
      scored: scored, test: testOut
    };
  }

  function normalizeTrain(train) {
    var k = train[0].x.length;
    var n = train.length;
    var mean = [];
    var sigma = [];
    var i;
    for (i = 0; i < k; i += 1) {
      var s = 0;
      train.forEach(function (row) { s += row.x[i]; });
      mean.push(s / n);
      var q = 0;
      train.forEach(function (row) {
        var d = row.x[i] - mean[i];
        q += d * d;
      });
      sigma.push(Math.sqrt(q / n));
    }
    return { mean: mean, sigma: sigma };
  }

  function lab5(train, test, alpha, beta, weights, thresholds) {
    var norm = normalizeTrain(train);
    if (norm.sigma.some(function (s) { return !(s > 0); })) {
      return { error: "дисперсія однієї з ознак на навчальній вибірці дорівнює нулю" };
    }
    var sumW = weights.reduce(function (a, b) { return a + b; }, 0);
    if (Math.abs(sumW - 1) > 1e-6) return { error: "сума ваг має бути 1" };
    if (!(alpha > 0) || !(beta > 0)) return { error: "коефіцієнти потенціалу мають бути більші за нуль" };
    function zOf(row) {
      return row.x.map(function (value, i) { return (value - norm.mean[i]) / norm.sigma[i]; });
    }
    var trainZ = train.map(function (row) {
      return { n: row.n, z: zOf(row), klass: row.rel === 1 ? 1 : 2, raw: row.x };
    });
    function distance(a, b) {
      var s = 0;
      a.forEach(function (value, i) {
        var d = Math.abs(value - b[i]);
        s += weights[i] * d * d;
      });
      return Math.sqrt(s);
    }
    function potential(dist) {
      return 1 / (1 + alpha * Math.pow(dist, beta));
    }
    function sumsFor(z, skipN) {
      var s1 = 0;
      var s2 = 0;
      trainZ.forEach(function (other) {
        if (other.n === skipN) return;
        var p = potential(distance(z, other.z));
        if (other.klass === 1) s1 += p;
        else s2 += p;
      });
      return { s1: s1, s2: s2, diff: s1 - s2 };
    }
    var rows = trainZ.map(function (row) {
      var sums = sumsFor(row.z, row.n);
      return { n: row.n, raw: row.raw, z: row.z, klass: row.klass, s1: sums.s1, s2: sums.s2, diff: sums.diff };
    });
    var gates = thresholds.map(function (gate) {
      var n1 = 0;
      var n2 = 0;
      var n21 = 0;
      var n12 = 0;
      rows.forEach(function (row) {
        var decision = row.diff >= gate ? 1 : 2;
        if (decision === 1) n1 += 1;
        else n2 += 1;
        if (decision === 1 && row.klass === 2) n21 += 1;
        if (decision === 2 && row.klass === 1) n12 += 1;
      });
      var n = rows.length;
      return {
        gate: gate, n1: n1, n2: n2, n21: n21, n12: n12,
        p1: n1 / n, p2: n2 / n,
        consumer: n1 === 0 ? null : n21 / n1,
        producer: n2 === 0 ? null : n12 / n2,
        pWrong: (n21 + n12) / n
      };
    });
    var testRows = test.map(function (row) {
      var z = zOf(row);
      var sums = sumsFor(z, null);
      return { n: row.n, diff: sums.diff };
    });
    var pairs = [];
    trainZ.forEach(function (left) {
      trainZ.forEach(function (right) {
        if (left.n >= right.n) return;
        var units = left.z.map(function (value, i) { return Math.abs(value - right.z[i]); });
        var dist = distance(left.z, right.z);
        pairs.push({
          a: left.n,
          ka: left.klass,
          b: right.n,
          kb: right.klass,
          units: units,
          dist: dist,
          pot: potential(dist)
        });
      });
    });
    return { norm: norm, rows: rows, gates: gates, test: testRows, pairs: pairs };
  }

  function scoreOneLab4(model, xVector) {
    if (!model || model.singular) return null;
    var g = 0;
    var contributions = [];
    model.indexes.forEach(function (feature, i) {
      var val = xVector[feature];
      g += model.coeff[i] * val;
      var mid = (model.m1.mean[i] + model.m2.mean[i]) / 2;
      var rawContrib = model.coeff[i] * (val - mid);
      var signed = model.k1High ? rawContrib : -rawContrib;
      contributions.push({
        feature: feature,
        coeff: model.coeff[i],
        value: val,
        mid: mid,
        towardK1: signed
      });
    });
    var decision = model.k1High ? (g >= model.gate ? 1 : 2) : (g < model.gate ? 1 : 2);
    var margin = model.k1High ? (g - model.gate) : (model.gate - g);
    return { g: g, decision: decision, margin: margin, contributions: contributions };
  }

  function scoreOneLab5(train, alpha, beta, weights, gate, xVector) {
    var norm = normalizeTrain(train);
    if (norm.sigma.some(function (s) { return !(s > 0); })) return null;
    var sumW = weights.reduce(function (a, b) { return a + b; }, 0);
    if (Math.abs(sumW - 1) > 1e-6 || !(alpha > 0) || !(beta > 0)) return null;
    var z = xVector.map(function (value, i) { return (value - norm.mean[i]) / norm.sigma[i]; });
    var s1 = 0;
    var s2 = 0;
    var neighbors = train.map(function (row) {
      var rz = row.x.map(function (value, i) { return (value - norm.mean[i]) / norm.sigma[i]; });
      var sq = 0;
      z.forEach(function (val, i) {
        var d = Math.abs(val - rz[i]);
        sq += weights[i] * d * d;
      });
      var dist = Math.sqrt(sq);
      var pot = 1 / (1 + alpha * Math.pow(dist, beta));
      var klass = row.rel === 1 ? 1 : 2;
      if (klass === 1) s1 += pot;
      else s2 += pot;
      return { n: row.n, klass: klass, dist: dist, pot: pot };
    });
    neighbors.sort(function (a, b) { return a.dist - b.dist; });
    var diff = s1 - s2;
    return {
      s1: s1,
      s2: s2,
      diff: diff,
      decision: diff >= gate ? 1 : 2,
      nearest: neighbors.slice(0, 3)
    };
  }

  function scoreOneForecast(v, r, xValue, yGate) {
    var mean = condMean(xValue, v, r);
    var variance = condVar(v, r);
    var sigma = variance > 0 ? Math.sqrt(variance) : 0;
    var pPass = sigma > 0 ? (1 - Phi((yGate - mean) / sigma)) : (mean > yGate ? 1 : 0);
    return { mean: mean, variance: variance, sigma: sigma, pPass: pPass };
  }

export {
  phi,
  Phi,
  normalPdf,
  joint,
  condMean,
  condVar,
  lab1,
  lab2,
  lab3,
  lab4,
  lab5,
  scoreOneLab4,
  scoreOneLab5,
  scoreOneForecast
};
