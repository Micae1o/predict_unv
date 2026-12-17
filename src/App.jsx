import { useState } from "react";
import { DATA } from "./data.js";
import { BayesScreen } from "./screens/BayesScreen.jsx";
import { DiscriminantScreen } from "./screens/DiscriminantScreen.jsx";
import { ForecastScreen } from "./screens/ForecastScreen.jsx";
import { InspectScreen } from "./screens/InspectScreen.jsx";
import { PotentialScreen } from "./screens/PotentialScreen.jsx";
import { TaskScreen } from "./screens/TaskScreen.jsx";
import { ThresholdScreen } from "./screens/ThresholdScreen.jsx";

const TABS = [
  { id: "task", label: "Задача" },
  { id: "threshold", label: "Поріг" },
  { id: "forecast", label: "Прогноз Y" },
  { id: "bayes", label: "Оптимальна класифікація" },
  { id: "discriminant", label: "Дискримінантні функції" },
  { id: "potential", label: "Потенціальні функції" },
  { id: "inspect", label: "Поза вибіркою" }
];

const DS = {
  xLabel: DATA.xLabel,
  yLabel: DATA.yLabel,
  rows1d: DATA.cells60,
  lab1Opts: { scale: 1, yGate: DATA.yGate },
  predictHighIsK1: DATA.predictHighIsK1,
  normal: DATA.normalModel,
  lab3Opts: { r: DATA.normalModel.rClass, yGate: DATA.normalModel.yGate },
  train: DATA.train,
  test: DATA.test,
  features: DATA.features
};

const INITIAL_POT = { alpha: "1", beta: "2", gates: "0, 0.5, 1", calculated: true };

export default function App() {
  const [tab, setTab] = useState("task");
  const [forecastXIdx, setForecastXIdx] = useState(1);
  const [enabled, setEnabled] = useState([true, true, true, true, true, true, true, true, true]);
  const [draft, setDraft] = useState({ alpha: INITIAL_POT.alpha, beta: INITIAL_POT.beta, gates: INITIAL_POT.gates });
  const [applied, setApplied] = useState(INITIAL_POT);
  const [selected, setSelected] = useState(0);
  const [custom, setCustom] = useState(null);
  const [noiseX, setNoiseX] = useState(null);
  const [inspectKey, setInspectKey] = useState(0);

  function toggleFeature(index, on) {
    setEnabled((prev) => prev.map((value, i) => (i === index ? on : value)));
  }

  let screen = null;
  switch (tab) {
    case "task":
      screen = <TaskScreen model={DS.normal} onOpen={setTab} />;
      break;
    case "threshold":
      screen = <ThresholdScreen ds={DS} />;
      break;
    case "forecast":
      screen = <ForecastScreen ds={DS} xIdx={forecastXIdx} onX={setForecastXIdx} />;
      break;
    case "bayes":
      screen = <BayesScreen ds={DS} />;
      break;
    case "discriminant":
      screen = <DiscriminantScreen ds={DS} enabled={enabled} onToggle={toggleFeature} />;
      break;
    case "potential":
      screen = (
        <PotentialScreen
          ds={DS}
          draft={draft}
          onDraft={setDraft}
          applied={applied}
          onApply={(next) => setApplied({ ...next, calculated: true })}
        />
      );
      break;
    case "inspect":
      screen = (
        <InspectScreen
          ds={DS}
          enabled={enabled}
          pot={applied}
          selected={selected}
          custom={custom}
          noiseX={noiseX}
          inspectKey={inspectKey}
          onSelect={(index) => {
            setSelected(index);
            setCustom(null);
            setNoiseX(null);
            setInspectKey((value) => value + 1);
          }}
          onCustom={setCustom}
          onNoise={setNoiseX}
          onReset={() => {
            setCustom(null);
            setNoiseX(null);
            setInspectKey((value) => value + 1);
          }}
        />
      );
      break;
    default: {
      const unknown = tab;
      throw new Error("Невідомий розділ: " + unknown);
    }
  }

  return (
    <>
      <header className="rail">
        <div className="rail-inner">
          <div className="rail-left">
            <nav className="nav" aria-label="Розділи">
              {TABS.map((item) => (
                <button key={item.id} type="button" className={item.id === tab ? "on" : undefined} onClick={() => setTab(item.id)}>
                  {item.label}
                </button>
              ))}
            </nav>
          </div>
        </div>
      </header>
      <main className="workspace">{screen}</main>
    </>
  );
}
