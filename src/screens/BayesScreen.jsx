import { useMemo } from "react";
import { lab3 } from "../calc.js";
import { drawBayesPlane, drawGapChart } from "../charts.js";
import { num, pct } from "../format.js";
import { DensityTable, Mark, Plot, Table } from "../ui.jsx";

export function BayesScreen({ ds }) {
  const model = useMemo(() => lab3(ds.normal, ds.lab3Opts), [ds]);
  const side = model.highIsK1 ? "К1 при X > Xкл" : "К1 при X ≤ Xкл";
  return (
    <>
      <div className="page-bar"><h1>Оптимальна класифікація</h1></div>
      <div className="notice">
        Партія акумуляторів. X це шум, мВ. Y це залишкова ємність, %. Рівні ціни помилок. r = {num(model.r)}, Yгр = {num(model.yGate)}. λ = P(К2)/P(К1).
      </div>
      <div className="readout-strip">
        <div className="readout-cell">
          <div className="readout-label">Апріорна P(К1)</div>
          <div className="readout-val">{pct(model.pK1)}</div>
          <div className="readout-sub">P(К2) = {pct(model.pK2)}, Yгр = {num(model.yGate, 2)}</div>
        </div>
        <div className="readout-cell">
          <div className="readout-label">P(ріш К1)</div>
          <div className="readout-val">{pct(model.pDec1)}</div>
          <div className="readout-sub">P(ріш К2) = {pct(model.pDec2)}</div>
        </div>
        <div className="readout-cell">
          <div className="readout-label">Поріг ознаки Xкл</div>
          <div className="readout-val">{num(model.xGate, 4)}</div>
          <div className="readout-sub">{side}, λ = {num(model.lambdaGate, 4)}</div>
        </div>
        <div className="readout-cell">
          <div className="readout-label">M[x|К1] / M[x|К2]</div>
          <div className="readout-val">{num(model.meanX1, 3)}</div>
          <div className="readout-sub">M[x|К2] = {num(model.meanX2, 3)}</div>
        </div>
        <div className="readout-cell">
          <div className="readout-label">M[y|ріш К1] / M[y|ріш К2]</div>
          <div className="readout-val">{num(model.meanYDec1, 3)}</div>
          <div className="readout-sub">M[y|ріш К2] = {num(model.meanYDec2, 3)}</div>
        </div>
      </div>
      <div className="split-2">
        <section className="pane">
          <h3>Еліпс розсіювання (1σ, 2σ) і межі</h3>
          {model.xGate !== null ? <Plot width={580} height={320} draw={(canvas) => drawBayesPlane(canvas, ds.normal, model)} /> : null}
        </section>
        <section className="pane">
          <h3>Чутливість |M1 − M2| до кореляції</h3>
          <Plot width={580} height={320} draw={(canvas) => drawGapChart(canvas, model.spread)} />
        </section>
      </div>
      <div className="split-2">
        <section className="pane">
          <h3>Контрольні точки X(1)…X(4)</h3>
          <Table
            headers={["X", "λ(X)", "За λ", "За Xкл", "Розбіжність"]}
            textCols={{ 2: true, 3: true, 4: true }}
            rows={model.four.map((row) => [
              num(row.x),
              row.lambda !== null && row.lambda > 1e6 ? row.lambda.toExponential(2) : num(row.lambda),
              row.byLambda === null ? "немає" : <Mark kind={row.byLambda ? "k1" : "k2"}>{row.byLambda ? "К1" : "К2"}</Mark>,
              row.byGate === null ? "немає" : <Mark kind={row.byGate ? "k1" : "k2"}>{row.byGate ? "К1" : "К2"}</Mark>,
              row.differ ? "так" : "ні"
            ])}
          />
        </section>
        <section className="pane">
          <h3>Таблиця чутливості |M[y|ріш К1] − M[y|ріш К2]|</h3>
          <Table
            headers={["Частка r", "r", "|M1 − M2|", "Поріг Xкл"]}
            rows={model.spread.map((row) => [num(row.f), num(row.r), num(row.gap), num(row.xGate)])}
          />
        </section>
      </div>
      <DensityTable title="W(x)" series={[{ title: "x", rows: model.xGrid }]} axisKey="x" />
      <DensityTable title="W(x|К1)" series={[{ title: "x", rows: model.gridK1 }]} axisKey="x" />
      <DensityTable title="W(x|К2)" series={[{ title: "x", rows: model.gridK2 }]} axisKey="x" />
      <DensityTable title="W(y)" series={[{ title: "y", rows: model.yGrid }]} axisKey="y" />
      <DensityTable title="W(y|ріш К1)" series={[{ title: "y", rows: model.gridYDec1 }]} axisKey="y" />
      <DensityTable title="W(y|ріш К2)" series={[{ title: "y", rows: model.gridYDec2 }]} axisKey="y" />
    </>
  );
}
