import { useLayoutEffect, useRef } from "react";
import { num } from "./format.js";

export function Mark({ kind, children }) {
  return (
    <span className="mark">
      <span className={"mark-box " + kind} />
      {children}
    </span>
  );
}

export function Table({ headers, rows, textCols = {} }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {headers.map((header, index) => (
              <th key={index} className={index === 0 ? "l" : undefined}>{header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {row.map((cell, index) => {
                const cls = index === 0 ? "l" : (textCols[index] ? "" : "num");
                return <td key={index} className={cls || undefined}>{cell}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function DensityTable({ title, series, axisKey }) {
  if (!series.length || !series[0].rows || !series[0].rows.length) return null;
  const order = series[0].rows.slice().sort((a, b) => a[axisKey] - b[axisKey]);
  const headers = ["Зсув, σ"].concat(series.flatMap((item) => [item.title, "W"]));
  const rows = order.map((sample) => {
    const line = [sample.label];
    series.forEach((seriesItem) => {
      const row = seriesItem.rows.find((item) => item.label === sample.label);
      line.push(row ? num(row[axisKey], 4) : "немає");
      line.push(row ? num(row.w, 6) : "немає");
    });
    return line;
  });
  return (
    <section className="band">
      <div className="band-head">
        <h3>{title}</h3>
        <span className="band-meta">0, ±0,2, ±0,4, ±0,6, ±0,8, ±1, ±2, ±3 σ</span>
      </div>
      <Table headers={headers} rows={rows} />
    </section>
  );
}

export function Plot({ draw, width, height }) {
  const ref = useRef(null);
  const drawRef = useRef(draw);
  drawRef.current = draw;
  useLayoutEffect(() => {
    const paint = () => {
      if (ref.current) drawRef.current(ref.current);
    };
    paint();
    window.addEventListener("resize", paint);
    return () => window.removeEventListener("resize", paint);
  }, [draw]);
  return <canvas ref={ref} width={width} height={height} />;
}
