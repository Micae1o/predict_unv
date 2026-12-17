import { useMemo } from "react";
import { lab5 } from "../calc.js";
import { drawPotRisks } from "../charts.js";
import { num, pct } from "../format.js";
import { Mark, Plot, Table } from "../ui.jsx";

const WEIGHTS = [1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9];

function parseGates(text) {
  const gates = String(text).split(/[,;\s]+/).filter(Boolean).map(Number);
  if (!gates.length || gates.some((gate) => !Number.isFinite(gate))) return null;
  return gates;
}

function lowestErrorGates(gates) {
  let best = Infinity;
  gates.forEach((row) => {
    if (row.pWrong < best) best = row.pWrong;
  });
  return gates.filter((row) => Math.abs(row.pWrong - best) <= 1e-12);
}

export function PotentialScreen({ ds, draft, onDraft, applied, onApply }) {
  const result = useMemo(() => {
    if (!applied.calculated) return { idle: true };
    const alpha = Number(applied.alpha);
    const beta = Number(applied.beta);
    const gates = parseGates(applied.gates);
    if (!gates) return { error: "Список порогів порожній або містить некоректне число." };
    return lab5(ds.train, ds.test, alpha, beta, WEIGHTS, gates);
  }, [applied, ds]);

  const chosen = result.gates ? lowestErrorGates(result.gates) : [];
  const textSkip = { 0: true };
  if (result.rows) textSkip[1 + ds.features.length * 2 + 3] = true;

  return (
    <>
      <div className="page-bar"><h1>Потенціальні функції</h1></div>
      <div className="notice">
        R = √(Σ μᵢ dᵢ²), потенціал 1/(1 + α·R^β). Рішення К1, якщо (Σ К1 − Σ К2) ≥ поріг.
        Рядки поза вибіркою рахуються за першим порогом зі списку.
      </div>
      <section className="band">
        <div className="band-head">
          <h3>Параметри потенціальної функції</h3>
          <span className="band-meta">Рівні ваги μᵢ = 1/9</span>
        </div>
        <div className="form-row">
          <label className="field">
            <span>Коефіцієнт α</span>
            <input type="number" step="0.1" value={draft.alpha} style={{ width: 104 }} onChange={(event) => onDraft({ ...draft, alpha: event.target.value })} />
          </label>
          <label className="field">
            <span>Степінь β</span>
            <input type="number" step="0.1" value={draft.beta} style={{ width: 104 }} onChange={(event) => onDraft({ ...draft, beta: event.target.value })} />
          </label>
          <label className="field">
            <span>Пороги через кому</span>
            <input type="text" value={draft.gates} style={{ width: 240 }} placeholder="0, 0.5, 1" onChange={(event) => onDraft({ ...draft, gates: event.target.value })} />
          </label>
          <button type="button" className="btn-primary" onClick={() => onApply(draft)}>Порахувати</button>
          <button type="button" className="btn-flat" onClick={() => {
            const next = { alpha: "1", beta: "2", gates: "0, 0.5, 1" };
            onDraft(next);
            onApply(next);
          }}>α = 1, β = 2</button>
        </div>
      </section>
      {result.idle ? <div className="notice-warn">Введіть α, β та список порогів і натисніть «Порахувати».</div> : null}
      {result.error ? <div className="notice-warn">{result.error}</div> : null}
      {result.gates ? (
        <>
          <div className="notice">
            Найменша Pпом серед уведених порогів: {chosen.map((row) => num(row.gate)).join(", ")} ({pct(chosen[0].pWrong)}).
          </div>
          <div className="split-2">
            <section className="pane">
              <h3>Ризики та точність за порогами</h3>
              <Table
                headers={["Поріг", "n(ріш К1)", "n(ріш К2)", "P(ріш К1)", "P(ріш К2)", "Ризик споживача", "Ризик виробника", "Pпом"]}
                rows={result.gates.map((row) => [
                  num(row.gate), row.n1, row.n2, pct(row.p1), pct(row.p2), pct(row.consumer), pct(row.producer), pct(row.pWrong)
                ])}
              />
            </section>
            <section className="pane">
              <h3>Криві ризиків від порога</h3>
              <Plot width={580} height={270} draw={(canvas) => drawPotRisks(canvas, result.gates)} />
              <div className="plot-legend">
                <span><Mark kind="k2">Ризик споживача</Mark></span>
                <span><Mark kind="k1">Ризик виробника</Mark></span>
                <span><Mark kind="cur">Загальна Pпом</Mark></span>
              </div>
            </section>
          </div>
          <div className="split-2">
            <section className="pane">
              <h3>Поза навчальною вибіркою</h3>
              <Table
                headers={["№", "Σ К1 − Σ К2", "Рішення (поріг " + num(result.gates[0].gate) + ")"]}
                textCols={{ 2: true }}
                rows={result.test.map((row) => {
                  const decision = row.diff >= result.gates[0].gate ? 1 : 2;
                  return [
                    "#" + row.n,
                    num(row.diff, 3),
                    <Mark kind={decision === 1 ? "k1" : "k2"}>{"К" + decision}</Mark>
                  ];
                })}
              />
            </section>
            <section className="pane">
              <h3>Моменти ознак на навчальній вибірці</h3>
              <Table
                headers={["Ознака", "M", "σ"]}
                rows={ds.features.map((feature, i) => [feature.id, num(result.norm.mean[i], 4), num(result.norm.sigma[i], 4)])}
              />
            </section>
          </div>
          <section className="band">
            <details open>
              <summary>Навчальна вибірка: ознаки, нормовані z, суми потенціалів</summary>
              <Table
                headers={["№"].concat(ds.features.map((feature) => feature.id)).concat(ds.features.map((feature) => "z" + feature.id.slice(1))).concat(["Σ К1", "Σ К2", "Різниця", "Факт"])}
                textCols={textSkip}
                rows={result.rows.map((row) => ["#" + row.n]
                  .concat(row.raw.map((value) => num(value, 3)))
                  .concat(row.z.map((value) => num(value, 3)))
                  .concat([
                    num(row.s1, 3),
                    num(row.s2, 3),
                    num(row.diff, 3),
                    <Mark kind={row.klass === 1 ? "k1" : "k2"}>{"К" + row.klass}</Mark>
                  ]))}
              />
            </details>
          </section>
          <section className="band">
            <details>
              <summary>Пари навчальної вибірки: одиничні відстані, R і потенціал ({result.pairs.length})</summary>
              <Table
                headers={["Пара", "Класи"].concat(ds.features.map((feature) => "d" + feature.id.slice(1))).concat(["R", "Потенціал"])}
                textCols={{ 0: true, 1: true }}
                rows={result.pairs.map((pair) => [
                  "#" + pair.a + " / #" + pair.b,
                  "К" + pair.ka + ", К" + pair.kb
                ].concat(pair.units.map((value) => num(value, 3))).concat([num(pair.dist, 4), num(pair.pot, 4)]))}
              />
            </details>
          </section>
        </>
      ) : null}
    </>
  );
}
