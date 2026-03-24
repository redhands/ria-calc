const PERIODS = [
  { id: "p1", label: "2026.01.01 ~ 2026.05.31", subtitle: "1구간", weight: 1.0 },
  { id: "p2", label: "2026.06.01 ~ 2026.07.31", subtitle: "2구간", weight: 0.8 },
  { id: "p3", label: "2026.08.01 ~ 2026.12.31", subtitle: "3구간", weight: 0.5 },
];

const BASIC_DEDUCTION = 250;
const TAX_RATE = 0.22;
const SELL_LIMIT = 5000;

const EXAMPLE_DATA = {
  p1: { eligibleSell: 2000, capitalGain: 1000, outsideNetBuy: 0 },
  p2: { eligibleSell: 1000, capitalGain: 400, outsideNetBuy: 1000 },
  p3: { eligibleSell: 1000, capitalGain: 400, outsideNetBuy: -500 },
};

const periodRows = document.querySelector("#period-rows");
const totalSell = document.querySelector("#total-sell");
const totalGain = document.querySelector("#total-gain");
const taxBefore = document.querySelector("#tax-before");
const taxReduction = document.querySelector("#tax-reduction");
const taxFinal = document.querySelector("#tax-final");
const weightedSell = document.querySelector("#weighted-sell");
const weightedGain = document.querySelector("#weighted-gain");
const weightedNetBuy = document.querySelector("#weighted-net-buy");
const adjustmentRatio = document.querySelector("#adjustment-ratio");
const deductionAmount = document.querySelector("#deduction-amount");
const validationMessage = document.querySelector("#validation-message");
const formulaSteps = document.querySelector("#formula-steps");
const exampleButton = document.querySelector("#load-example");
const resetButton = document.querySelector("#reset-form");

renderPeriodRows();
bindEvents();
calculate();

function renderPeriodRows() {
  periodRows.innerHTML = PERIODS.map((period) => {
    return `
      <tr>
        <td>
          <div class="period-label">
            <span class="period-title">${period.label}</span>
            <span class="period-subtitle">${period.subtitle}</span>
          </div>
        </td>
        <td><span class="weight-badge">${Math.round(period.weight * 100)}%</span></td>
        <td>${renderInput(period.id, "eligibleSell", "0")}</td>
        <td>${renderInput(period.id, "capitalGain", "0")}</td>
        <td>${renderInput(period.id, "outsideNetBuy", "0", true)}</td>
      </tr>
    `;
  }).join("");
}

function renderInput(periodId, fieldName, placeholder, allowNegative = false) {
  const inputMode = allowNegative ? "decimal" : "numeric";
  return `
    <label class="field-wrap">
      <input
        type="number"
        inputmode="${inputMode}"
        step="1"
        ${allowNegative ? "" : 'min="0"'}
        placeholder="${placeholder}"
        data-period-id="${periodId}"
        data-field-name="${fieldName}"
      />
      <span class="field-suffix">만원</span>
    </label>
  `;
}

function bindEvents() {
  periodRows.addEventListener("input", calculate);
  exampleButton.addEventListener("click", loadExampleData);
  resetButton.addEventListener("click", resetForm);
}

function loadExampleData() {
  PERIODS.forEach((period) => {
    const values = EXAMPLE_DATA[period.id];
    setInputValue(period.id, "eligibleSell", values.eligibleSell);
    setInputValue(period.id, "capitalGain", values.capitalGain);
    setInputValue(period.id, "outsideNetBuy", values.outsideNetBuy);
  });
  calculate();
}

function resetForm() {
  PERIODS.forEach((period) => {
    setInputValue(period.id, "eligibleSell", "");
    setInputValue(period.id, "capitalGain", "");
    setInputValue(period.id, "outsideNetBuy", "");
  });
  calculate();
}

function setInputValue(periodId, fieldName, value) {
  const input = document.querySelector(
    `[data-period-id="${periodId}"][data-field-name="${fieldName}"]`
  );
  if (input) {
    input.value = value;
  }
}

function calculate() {
  const rows = PERIODS.map((period) => {
    const eligibleSell = readNumber(period.id, "eligibleSell");
    const capitalGain = readNumber(period.id, "capitalGain");
    const outsideNetBuy = readNumber(period.id, "outsideNetBuy");

    return {
      ...period,
      eligibleSell,
      capitalGain,
      outsideNetBuy,
    };
  });

  const totalEligibleSell = sum(rows.map((row) => row.eligibleSell));
  const totalCapitalGain = sum(rows.map((row) => row.capitalGain));
  const weightedEligibleSell = sum(rows.map((row) => row.eligibleSell * row.weight));
  const weightedCapitalGain = sum(rows.map((row) => row.capitalGain * row.weight));
  const weightedOutsideNetBuy = sum(rows.map((row) => row.outsideNetBuy * row.weight));

  const rawRatio =
    weightedEligibleSell > 0 ? 1 - weightedOutsideNetBuy / weightedEligibleSell : 0;
  const clampedRatio = clamp(rawRatio, 0, 1);
  const reductionAmount = weightedCapitalGain * clampedRatio;
  const taxBeforeReduction = Math.max(totalCapitalGain - BASIC_DEDUCTION, 0) * TAX_RATE;
  const finalTaxBase = Math.max(totalCapitalGain - BASIC_DEDUCTION - reductionAmount, 0);
  const finalTaxAmount = finalTaxBase * TAX_RATE;
  const taxReductionAmount = Math.max(taxBeforeReduction - finalTaxAmount, 0);

  const isOverLimit = totalEligibleSell > SELL_LIMIT;
  validationMessage.textContent = isOverLimit
    ? "총 RIA 대상 매도금액이 5,000만원을 초과했습니다. 입력값을 조정해 주세요."
    : "";

  totalSell.textContent = `${formatNumber(totalEligibleSell)}만원 / ${formatNumber(SELL_LIMIT)}만원`;
  totalGain.textContent = `${formatNumber(totalCapitalGain)}만원`;

  weightedSell.textContent = `${formatDecimal(weightedEligibleSell)}만원`;
  weightedGain.textContent = `${formatDecimal(weightedCapitalGain)}만원`;
  weightedNetBuy.textContent = `${formatDecimal(weightedOutsideNetBuy)}만원`;
  adjustmentRatio.textContent = `${formatPercent(clampedRatio)}`;
  deductionAmount.textContent = `${formatDecimal(reductionAmount)}만원`;

  taxBefore.textContent = `${formatDecimal(taxBeforeReduction)}만원`;
  taxReduction.textContent = `${formatDecimal(taxReductionAmount)}만원`;
  taxFinal.textContent = `${formatDecimal(finalTaxAmount)}만원`;

  renderFormulas({
    rows,
    totalCapitalGain,
    weightedEligibleSell,
    weightedCapitalGain,
    weightedOutsideNetBuy,
    clampedRatio,
    taxBeforeReduction,
    reductionAmount,
    taxReductionAmount,
    finalTaxAmount,
  });
}

function renderFormulas({
  rows,
  totalCapitalGain,
  weightedEligibleSell,
  weightedCapitalGain,
  weightedOutsideNetBuy,
  clampedRatio,
  taxBeforeReduction,
  reductionAmount,
  taxReductionAmount,
  finalTaxAmount,
}) {
  const sellFormula = rows
    .map((row) => `(${formatNumber(row.eligibleSell)} x ${Math.round(row.weight * 100)}%)`)
    .join(" + ");
  const gainFormula = rows
    .map((row) => `(${formatNumber(row.capitalGain)} x ${Math.round(row.weight * 100)}%)`)
    .join(" + ");
  const netBuyFormula = rows
    .map((row) => `(${formatNumber(row.outsideNetBuy)} x ${Math.round(row.weight * 100)}%)`)
    .join(" + ");

  const steps = [
    {
      title: "1. 가중 RIA 대상 매도금액 합계",
      text: `${sellFormula} = ${formatDecimal(weightedEligibleSell)}만원`,
    },
    {
      title: "2. 가중 매도차액 합계",
      text: `${gainFormula} = ${formatDecimal(weightedCapitalGain)}만원`,
    },
    {
      title: "3. 가중 RIA 외 순매수금액 합계",
      text: `${netBuyFormula} = ${formatDecimal(weightedOutsideNetBuy)}만원`,
    },
    {
      title: "4. 조정비율",
      text:
        weightedEligibleSell > 0
          ? `1 - (${formatDecimal(weightedOutsideNetBuy)} / ${formatDecimal(weightedEligibleSell)}) = ${formatPercent(clampedRatio)}`
          : `가중 RIA 대상 매도금액이 0이므로 0%`,
    },
    {
      title: "5. RIA 공제금액",
      text: `${formatDecimal(weightedCapitalGain)} x ${formatPercent(clampedRatio)} = ${formatDecimal(reductionAmount)}만원`,
    },
    {
      title: "6. 양도세 산출액",
      text: `max(${formatDecimal(totalCapitalGain)} - ${BASIC_DEDUCTION}, 0) x 22% = ${formatDecimal(taxBeforeReduction)}만원`,
    },
    {
      title: "7. 감면액(세금 기준)",
      text: `${formatDecimal(taxBeforeReduction)} - ${formatDecimal(finalTaxAmount)} = ${formatDecimal(taxReductionAmount)}만원`,
    },
    {
      title: "8. 최종 양도세",
      text: `max(${formatDecimal(totalCapitalGain)} - ${BASIC_DEDUCTION} - ${formatDecimal(reductionAmount)}, 0) x 22% = ${formatDecimal(finalTaxAmount)}만원`,
    },
  ];

  formulaSteps.innerHTML = steps
    .map(
      (step) => `
        <li>
          <strong>${step.title}</strong>
          <span class="formula-text">${step.text}</span>
        </li>
      `
    )
    .join("");
}

function readNumber(periodId, fieldName) {
  const input = document.querySelector(
    `[data-period-id="${periodId}"][data-field-name="${fieldName}"]`
  );
  if (!input || input.value.trim() === "") {
    return 0;
  }
  return Number(input.value);
}

function sum(values) {
  return values.reduce((acc, value) => acc + value, 0);
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function formatNumber(value) {
  return new Intl.NumberFormat("ko-KR", {
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDecimal(value) {
  const rounded = Math.round(value * 100) / 100;
  return new Intl.NumberFormat("ko-KR", {
    minimumFractionDigits: Number.isInteger(rounded) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(rounded);
}

function formatPercent(value) {
  const percent = value * 100;
  return `${formatDecimal(percent)}%`;
}
