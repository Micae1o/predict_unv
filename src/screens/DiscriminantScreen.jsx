import { useMemo } from "react";
import { lab4 } from "../calc.js";
import { num, pct } from "../format.js";
import { Mark, Table } from "../ui.jsx";

export function DiscriminantScreen({ ds, enabled, onToggle }) {
  const model = useMemo(() => lab4(ds.train, ds.test, enabled), [ds, enabled]);
  return (
    <>
      <div className="page-bar"><h1>Дискримінантні функції</h1></div>
      <div className="notice">1: К1. 0 і 0,5: К2.</div>
      <section className="band">
        <div className="band-head">
          <h3>Відбір ознак</h3>
          <span className="band-meta">Активно {model.indexes.length} з 9</span>
        </div>
        <div className="chips">
          {enabled.map((on, index) => (
            <label key={ds.features[index].id} className="chip">
              <input type="checkbox" checked={on} onChange={(event) => onToggle(index, event.target.checked)} />
              {ds.features[index].id}
            </label>
          ))}
        </div>
        {model.rank2 !== undefined ? (
          <p style={{ margin: 0, fontSize: 12, color: "var(--color-ink-2)" }}>
            Ранг коваріації К1: {model.rank1}, К2: {model.rank2}, суми (Σ1+Σ2): {model.rankSum} з {model.indexes.length}.
          </p>
        ) : null}
      </section>
      {model.m1 && model.m2 ? (
        <>
          <section className="band">
            <div className="band-head"><h3>Середні і дисперсії ознак</h3><span className="band-meta">D</span></div>
            <Table
              headers={["Ознака", "M[К1]", "D[К1]", "M[К2]", "D[К2]"]}
              rows={model.indexes.map((feat, i) => [
                ds.features[feat].id,
                num(model.m1.mean[i], 4),
                num(model.m1.cov[i][i], 4),
                num(model.m2.mean[i], 4),
                num(model.m2.cov[i][i], 4)
              ])}
            />
          </section>
          <div className="split-2">
            <CorrPane title="Кореляції К1" model={model} corr={model.m1.corr} features={ds.features} />
            <CorrPane title="Кореляції К2" model={model} corr={model.m2.corr} features={ds.features} />
          </div>
        </>
      ) : null}
      {model.singular ? (
        <div className="notice-warn">{model.reason}. Коефіцієнти і поріг не видаються. Змініть набір увімкнених ознак.</div>
      ) : (
        <>
          <div className="readout-strip">
            <div className="readout-cell">
              <div className="readout-label">M[G | К1]</div>
              <div className="readout-val">{num(model.mg1, 3)}</div>
              <div className="readout-sub">К1: {model.k1} шт.</div>
            </div>
            <div className="readout-cell">
              <div className="readout-label">M[G | К2]</div>
              <div className="readout-val">{num(model.mg2, 3)}</div>
              <div className="readout-sub">К2: {model.k2} шт.</div>
            </div>
            <div className="readout-cell">
              <div className="readout-label">D[G | К1]</div>
              <div className="readout-val">{num(model.dg1, 3)}</div>
              <div className="readout-sub">aᵀΣ1 a</div>
            </div>
            <div className="readout-cell">
              <div className="readout-label">D[G | К2]</div>
              <div className="readout-val">{num(model.dg2, 3)}</div>
              <div className="readout-sub">aᵀΣ2 a</div>
            </div>
            <div className="readout-cell">
              <div className="readout-label">Поріг Пg</div>
              <div className="readout-val">{num(model.gate, 3)}</div>
              <div className="readout-sub">Перебір між середніми</div>
            </div>
            <div className="readout-cell">
              <div className="readout-label">Рпом</div>
              <div className="readout-val">{pct(model.pWrong)}</div>
              <div className="readout-sub">Рвірн = {pct(1 - model.pWrong)}</div>
            </div>
          </div>
          <div className="split-2">
            <section className="pane">
              <h3>Коефіцієнти функції G</h3>
              <Table
                headers={["Ознака", "Коефіцієнт a"]}
                rows={model.indexes.map((feat, i) => [ds.features[feat].id, num(model.coeff[i])])}
              />
            </section>
            <section className="pane">
              <h3>Поза навчальною вибіркою</h3>
              <Table
                headers={["№", "Скор G", "Рішення"]}
                textCols={{ 2: true }}
                rows={model.test.map((row) => [
                  "#" + row.n,
                  num(row.g, 3),
                  <Mark kind={row.decision === 1 ? "k1" : "k2"}>{"К" + row.decision}</Mark>
                ])}
              />
            </section>
          </div>
          <section className="band">
            <details>
              <summary>Деталізація навчальної вибірки (24 шт.)</summary>
              <Table
                headers={["№", "Скор G", "Факт", "Рішення"]}
                textCols={{ 2: true, 3: true }}
                rows={model.scored.map((row) => [
                  "#" + row.n,
                  num(row.g, 3),
                  <Mark kind={row.truth === 1 ? "k1" : "k2"}>{"К" + row.truth}</Mark>,
                  <Mark kind={row.decision === 1 ? "k1" : "k2"}>{"К" + row.decision}</Mark>
                ])}
              />
            </details>
          </section>
        </>
      )}
    </>
  );
}

function CorrPane({ title, model, corr, features }) {
  return (
    <section className="pane">
      <h3>{title}</h3>
      <Table
        headers={["Ознака"].concat(model.indexes.map((feat) => features[feat].id))}
        rows={model.indexes.map((feat, i) => [features[feat].id].concat(corr[i].map((value) => num(value, 3))))}
      />
    </section>
  );
}
