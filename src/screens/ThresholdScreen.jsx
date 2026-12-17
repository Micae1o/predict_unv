import { useMemo } from "react";
import { lab1 } from "../calc.js";
import { drawProbCurve, drawScatter } from "../charts.js";
import { num, pct } from "../format.js";
import { Plot, Table } from "../ui.jsx";

export function ThresholdScreen({ ds }) {
  const model = useMemo(
    () => lab1(ds.rows1d, 1, ds.predictHighIsK1, ds.lab1Opts),
    [ds]
  );
  const best = model.best;
  return (
    <>
      <div className="page-bar"><h1>Поріг ознаки Xкл</h1></div>
      <div className="notice">Партія акумуляторів. X це шум, мВ. Y це залишкова ємність, %. Факт К1: Y &gt; Yгр. Рішення К1: X ≤ Xкл. Yгр = {num(model.yGate)}.</div>
      <div className="readout-strip">
        <div className="readout-cell">
          <div className="readout-label">Xкл</div>
          <div className="readout-val">{num(best.gate, 3)}</div>
          <div className="readout-sub">Yгр = {num(model.yGate, 2)}</div>
        </div>
        <div className="readout-cell">
          <div className="readout-label">Рвірн</div>
          <div className="readout-val">{pct(best.pCorrect)}</div>
          <div className="readout-sub">Рпом = {pct(best.pWrong)}</div>
        </div>
        <div className="readout-cell">
          <div className="readout-label">Ризик споживача</div>
          <div className="readout-val">{pct(best.pTruthGivenDec21)}</div>
          <div className="readout-sub">P(К2 | ріш К1), n12 = {best.n12}</div>
        </div>
        <div className="readout-cell">
          <div className="readout-label">Ризик виробника</div>
          <div className="readout-val">{pct(best.pTruthGivenDec12)}</div>
          <div className="readout-sub">P(К1 | ріш К2), n21 = {best.n21}</div>
        </div>
      </div>
      <div className="split-2">
        <section className="pane">
          <h3>Розсіювання (X, Y) і межі</h3>
          <Plot width={580} height={290} draw={(canvas) => drawScatter(canvas, model, ds)} />
        </section>
        <section className="pane">
          <h3>Залежність Pвірн від порога Xкл</h3>
          <Plot width={580} height={290} draw={(canvas) => drawProbCurve(canvas, model)} />
        </section>
      </div>
      <section className="band">
        <div className="band-head">
          <h3>Таблиця перебору порогів</h3>
          <span className="band-meta">{model.table.length} точок сітки</span>
        </div>
        <Table
          headers={["Xкл", "n(ріш К1)", "n(ріш К2)", "n11", "n22", "n12", "n21", "P(ріш К1)", "P(ріш К2)", "Pвірн", "Pпом", "P(К2|ріш К1)", "P(К1|ріш К2)", "P(ріш К1|К2)", "P(ріш К2|К1)"]}
          rows={model.table.map((row) => [
            num(row.gate, 3), row.n1, row.n2, row.n11, row.n22, row.n12, row.n21,
            num(row.pDec1), num(row.pDec2), num(row.pCorrect), num(row.pWrong),
            num(row.pTruthGivenDec21), num(row.pTruthGivenDec12), num(row.pDecGivenTruth12), num(row.pDecGivenTruth21)
          ])}
        />
      </section>
    </>
  );
}
