import { useMemo } from "react";
import { lab4, scoreOneForecast, scoreOneLab4, scoreOneLab5 } from "../calc.js";
import { num, pct } from "../format.js";
import { Mark } from "../ui.jsx";

const WEIGHTS = [1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9];

export function InspectScreen({ ds, enabled, pot, selected, custom, noiseX, inspectKey, onSelect, onCustom, onNoise, onReset }) {
  const selIdx = Math.min(selected, ds.test.length - 1);
  const baseRow = ds.test[selIdx];
  const xVec = custom && custom.length === 9 ? custom : baseRow.x.slice();
  const noiseVal = noiseX !== null ? noiseX : ds.normal.x[1];
  const model = useMemo(() => lab4(ds.train, ds.test, enabled), [ds, enabled]);
  const one4 = scoreOneLab4(model, xVec);
  const gateList = String(pot.gates).split(/[,;\s]+/).filter(Boolean).map(Number);
  const potGate = gateList.length && Number.isFinite(gateList[0]) ? gateList[0] : 0;
  const one5 = scoreOneLab5(ds.train, Number(pot.alpha) || 1, Number(pot.beta) || 2, WEIGHTS, potGate, xVec);
  const forecast = scoreOneForecast(ds.normal, ds.normal.r2, noiseVal, ds.normal.yGate);

  return (
    <>
      <div className="page-bar"><h1>Екземпляр поза навчальною вибіркою</h1></div>
      <div className="inspect-split">
        <aside className="inspect-left">
          <div className="form-row">
            <label className="field" style={{ flex: 1, minWidth: 0 }}>
              <span>№</span>
              <select value={selIdx} onChange={(event) => onSelect(Number(event.target.value))}>
                {ds.test.map((row, index) => <option key={row.n} value={index}>№ {row.n}</option>)}
              </select>
            </label>
            <button type="button" className="btn-flat" onClick={onReset}>Скинути</button>
          </div>
          <div className="sensor-grid">
            {ds.features.map((feature, index) => (
              <label key={feature.id} className="field">
                <span>{feature.id}</span>
                <input
                  key={feature.id + "-" + inspectKey}
                  type="number"
                  step="0.05"
                  defaultValue={xVec[index]}
                  onBlur={(event) => {
                    const value = Number(event.target.value);
                    if (!Number.isFinite(value)) return;
                    const next = xVec.slice();
                    next[index] = value;
                    onCustom(next);
                  }}
                />
              </label>
            ))}
          </div>
          <div className="form-row" style={{ marginTop: 12, marginBottom: 0 }}>
            <label className="field" style={{ flex: 1, minWidth: 0 }}>
              <span>X для прогнозу Y</span>
              <input key={"noise-" + inspectKey} type="number" step="0.1" defaultValue={noiseVal} onBlur={(event) => {
                const value = Number(event.target.value);
                if (Number.isFinite(value)) onNoise(value);
              }} />
            </label>
          </div>
        </aside>
        <section className="inspect-right">
          <div className="sub-block" style={{ borderTop: 0, paddingTop: 0 }}>
            <h3>Прогноз Y</h3>
            <p style={{ margin: "0 0 8px", fontSize: 13, color: "var(--color-ink-2)" }}>X це шум, мВ. Y це залишкова ємність партії акумуляторів, %.</p>
            <div className="readout-strip" style={{ borderBottom: 0, paddingTop: 0 }}>
              <div className="readout-cell">
                <div className="readout-label">M[Y|X]</div>
                <div className="readout-val">{num(forecast.mean, 2)}</div>
                <div className="readout-sub">σ = {num(forecast.sigma, 2)}, r = {num(ds.normal.r2)}</div>
              </div>
              <div className="readout-cell">
                <div className="readout-label">P(Y &gt; Yгр)</div>
                <div className="readout-val">{pct(forecast.pPass)}</div>
                <div className="readout-sub">X = {num(noiseVal, 2)}, Yгр = {num(ds.normal.yGate, 2)}</div>
              </div>
            </div>
          </div>
          <div className="sub-block">
            <h3>G і Пg</h3>
            {one4 ? (
              <p style={{ margin: 0, fontSize: 13, color: "var(--color-ink-2)" }}>
                G = <strong style={{ color: "var(--color-ink)" }}>{num(one4.g, 3)}</strong>, Пg = <strong style={{ color: "var(--color-ink)" }}>{num(model.gate, 3)}</strong>{" "}
                <Mark kind={one4.decision === 1 ? "k1" : "k2"}>{"К" + one4.decision}</Mark>
              </p>
            ) : <p className="notice-warn">Коефіцієнти G не обчислені.</p>}
          </div>
          <div className="sub-block">
            <h3>Потенціали</h3>
            {one5 ? (
              <p style={{ margin: 0, fontSize: 13, color: "var(--color-ink-2)" }}>
                Σ К1 = <strong style={{ color: "var(--color-ink)" }}>{num(one5.s1, 3)}</strong>, Σ К2 = <strong style={{ color: "var(--color-ink)" }}>{num(one5.s2, 3)}</strong>, Σ К1 − Σ К2 = <strong style={{ color: "var(--color-ink)" }}>{num(one5.diff, 3)}</strong>, поріг {num(potGate)}{" "}
                <Mark kind={one5.decision === 1 ? "k1" : "k2"}>{"К" + one5.decision}</Mark>
              </p>
            ) : <p className="notice">Задайте α, β і поріг у розділі «Потенціальні функції».</p>}
          </div>
        </section>
      </div>
    </>
  );
}
