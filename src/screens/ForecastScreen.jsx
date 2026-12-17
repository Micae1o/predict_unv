import { useMemo } from "react";
import { lab2, scoreOneForecast } from "../calc.js";
import { drawDensities, drawErrorSweep } from "../charts.js";
import { num, pct } from "../format.js";
import { DensityTable, Mark, Plot, Table } from "../ui.jsx";

function SearchBlock({ block }) {
  if (block.skipped) {
    return <p className="notice">Для r = {num(block.r)} умовна дисперсія нульова, пошук не запускався. Мода = {num(block.mean)}.</p>;
  }
  return (
    <>
      <p style={{ margin: "12px 0 6px", fontSize: 13, color: "var(--color-ink-2)" }}>
        r = <strong style={{ color: "var(--color-ink)" }}>{num(block.r)}</strong>, X(2) = {num(block.x)}, умовне середнє = <strong style={{ color: "var(--color-ink)" }}>{num(block.mean)}</strong> (σ = {num(Math.sqrt(block.variance))})
      </p>
      <Table
        headers={["Метод пошуку моди", "Оцінка", "Абс. помилка", "Відн. помилка"]}
        rows={[
          ["Ділення навпіл (My ± 10σy, 8 кроків)", num(block.half.value), num(block.half.abs), num(block.half.rel)],
          ["Ньютон-Рафсон (з точки My)", num(block.newton.value), num(block.newton.abs), num(block.newton.rel)],
          ["Парабола / Пауелл (My−σy, My, My+σy)", num(block.powell.value), num(block.powell.abs), num(block.powell.rel)]
        ]}
        textCols={{ 0: true }}
      />
    </>
  );
}

function JointTable({ title, grid }) {
  const cols = grid.xs.map((item, index) => ({ ...item, index })).sort((a, b) => a.x - b.x);
  const rows = grid.rows.slice().sort((a, b) => a.y - b.y);
  return (
    <section className="band">
      <div className="band-head">
        <h3>{title}</h3>
        <span className="band-meta">сітка σx по стовпцях і σy по рядках</span>
      </div>
      <Table
        headers={["y"].concat(cols.map((col) => col.label + " (" + num(col.x, 2) + ")"))}
        rows={rows.map((row) => [row.label + " (" + num(row.y, 2) + ")"].concat(cols.map((col) => num(row.w[col.index], 6))))}
      />
    </section>
  );
}

export function ForecastScreen({ ds, xIdx, onX }) {
  const v = ds.normal;
  const model = useMemo(() => lab2(v), [v]);
  const index = Math.min(xIdx, v.x.length - 1);
  const curX = v.x[index];
  const pred1 = scoreOneForecast(v, v.r1, curX, v.yGate);
  const pred2 = scoreOneForecast(v, v.r2, curX, v.yGate);
  return (
    <>
      <div className="page-bar"><h1>Прогноз Y</h1></div>
      <div className="notice">
        Партія акумуляторів. X це шум, мВ. Y це залишкова ємність, %. Mx = {num(v.mx)}, σx = {num(v.sx)}, My = {num(v.my)}, σy = {num(v.sy)}. R1 = {num(v.r1)}, R2 = {num(v.r2)}.
        {" "}Перевірка W(My) = 1/(σy√(2π)): <strong>{num(model.check.got)}</strong> проти <strong>{num(model.check.expect)}</strong>.
      </div>
      <div className="readout-strip">
        <div className="readout-cell">
          <div className="readout-label">X</div>
          <div className="readout-val">{num(curX)}</div>
          <div className="readout-sub">X({index + 1})</div>
        </div>
        <div className="readout-cell">
          <div className="readout-label">M[Y|X], R1 = {num(v.r1)}</div>
          <div className="readout-val">{num(pred1.mean, 2)}</div>
          <div className="readout-sub">σ помилки: {num(pred1.sigma, 3)}</div>
        </div>
        <div className="readout-cell">
          <div className="readout-label">M[Y|X], R2 = {num(v.r2)}</div>
          <div className="readout-val">{num(pred2.mean, 2)}</div>
          <div className="readout-sub">σ помилки: {num(pred2.sigma, 3)}</div>
        </div>
        <div className="readout-cell">
          <div className="readout-label">Ймовірність Y &gt; Yгр (R2)</div>
          <div className="readout-val">{pct(pred2.pPass)}</div>
          <div className="readout-sub">Поріг Yгр = {num(v.yGate, 2)}</div>
        </div>
      </div>
      <div className="subnav">
        {v.x.map((value, idx) => (
          <button key={idx} type="button" className={idx === index ? "on" : undefined} onClick={() => onX(idx)}>
            X({idx + 1}) = {num(value)}
          </button>
        ))}
      </div>
      <section className="band">
        <div className="band-head"><h3>Апріорна W(y) та умовні густини W(y|x)</h3></div>
        <Plot width={1180} height={290} draw={(canvas) => drawDensities(canvas, v, curX)} />
      </section>
      <DensityTable title="Таблиця W(x)" series={[{ title: "x", rows: model.wx }]} axisKey="x" />
      <DensityTable title="Таблиця W(y)" series={[{ title: "y", rows: model.marginal }]} axisKey="y" />
      <JointTable title={"Спільна W(x,y) при R1 = " + num(v.r1)} grid={model.joint1} />
      <JointTable title={"Спільна W(x,y) при R2 = " + num(v.r2)} grid={model.joint2} />
      <DensityTable
        title={"W(y|x) при R1 = " + num(v.r1)}
        series={model.curves1.map((curve) => ({ title: "X(" + curve.index + ")", rows: curve.rows }))}
        axisKey="y"
      />
      <DensityTable
        title={"W(y|x) при R2 = " + num(v.r2)}
        series={model.curves2.map((curve) => ({ title: "X(" + curve.index + ")", rows: curve.rows }))}
        axisKey="y"
      />
      <div className="split-2">
        <section className="pane">
          <h3>Пошук моди при X(2) = {num(v.x[1])}</h3>
          <p style={{ margin: "0 0 8px", fontSize: 12, color: "var(--color-ink-2)" }}>
            Ділення навпіл іде відрізком My ± 10σy за 8 кроків. Парабола проходить через My−σy, My і My+σy.
          </p>
          <SearchBlock block={model.search1} />
          <SearchBlock block={model.search2} />
        </section>
        <section className="pane">
          <h3>Дисперсія помилки прогнозу від |r|</h3>
          <Table
            headers={["|r|", "D[y] = " + num(v.sy * v.sy, 2), "2·D[y]", "4·D[y]"]}
            rows={model.sweep.map((row) => [num(row.r), num(row.d1), num(row.d2), num(row.d4)])}
          />
          <Plot width={580} height={240} draw={(canvas) => drawErrorSweep(canvas, model.sweep)} />
          <div className="plot-legend">
            <span><Mark kind="cur">D[y]</Mark></span>
            <span><Mark kind="k1">2·D[y]</Mark></span>
            <span><Mark kind="k2">4·D[y]</Mark></span>
          </div>
        </section>
      </div>
    </>
  );
}
