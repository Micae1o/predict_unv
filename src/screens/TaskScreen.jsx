import { num } from "../format.js";

const STEPS = [
  { id: "threshold", title: "Поріг", text: "Перебір Xкл на 60 рядках. Факт К1, коли Y більший за Yгр. Рішення К1, коли X не більший за Xкл." },
  { id: "forecast", title: "Прогноз Y", text: "Умовне середнє і дисперсія Y при заданому X, густини W(x), W(y) і спільна W(x,y), пошук моди на X(2)." },
  { id: "bayes", title: "Оптимальна класифікація", text: "Поріг за відношенням правдоподібності, ймовірності рішень і густини Y за умови рішення К1 або К2." },
  { id: "discriminant", title: "Дискримінантні функції", text: "Лінійна G на навчальних рядках, поріг Пg перебором між середніми, дисперсії D[G|К1] і D[G|К2]." },
  { id: "potential", title: "Потенціальні функції", text: "Нормування, одиничні і узагальнені відстані, потенціали пар і ризики на уведених порогах." },
  { id: "inspect", title: "Поза вибіркою", text: "Той самий екземпляр окремо: прогноз Y, значення G і різниця потенціалів." }
];

export function TaskScreen({ model, onOpen }) {
  return (
    <>
      <div className="page-bar"><h1>Задача</h1></div>
      <div className="notice">
        За ознакою X програма оцінює параметр Y і відносить екземпляр до К1 або К2.
        Yгр = {num(model.yGate, 0)}, r для класифікації = {num(model.rClass)}.
      </div>
      <section className="band">
        <div className="band-head"><h3>Шість етапів</h3></div>
        <div className="split-2">
          <section className="pane">
            <h3>Постановка</h3>
            <p>Потрібен прогноз Y і клас. К1 на партії з 60 рядків це Y &gt; {num(model.yGate, 0)}. На дев'яти ознаках клас уже стоїть у навчальних рядках: 1 це К1, 0 і 0,5 це К2.</p>
          </section>
          <section className="pane">
            <h3>Дані</h3>
            <p>60 пар (X, Y), чотири контрольні X, 24 навчальні і 19 перевірочних рядків по дев'ять ознак.</p>
          </section>
          <section className="pane">
            <h3>Модель</h3>
            <p>П'ять розрахунків однієї задачі: поріг, умовний нормальний прогноз, оптимальна класифікація, дискримінантна функція і потенціали.</p>
          </section>
          <section className="pane">
            <h3>Параметри</h3>
            <p>Yгр і r задані в даних. α, β і список порогів потенціалу вводяться на своєму екрані, ваги рівні по 1/9.</p>
          </section>
          <section className="pane">
            <h3>Навчання</h3>
            <p>Правило G і суми потенціалів будуються на 24 навчальних рядках.</p>
          </section>
          <section className="pane">
            <h3>Закономірності</h3>
            <p>Густини, ризики, коефіцієнти і парні відстані стоять на екранах методів.</p>
          </section>
        </div>
      </section>
      <section className="band">
        <div className="band-head"><h3>Розрахунки</h3></div>
        <div className="subnav">
          {STEPS.map((step) => (
            <button key={step.id} type="button" onClick={() => onOpen(step.id)}>{step.title}</button>
          ))}
        </div>
        {STEPS.map((step) => (
          <p key={step.id} style={{ margin: "12px 0 0", color: "var(--color-ink-2)" }}>
            <strong style={{ color: "var(--color-ink)" }}>{step.title}.</strong> {step.text}
          </p>
        ))}
      </section>
    </>
  );
}
