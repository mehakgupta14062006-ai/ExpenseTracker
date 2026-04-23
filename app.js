const STORAGE_KEY = "personal-finance-snapshot-v1";
const CURRENCY_STORAGE_KEY = "personal-finance-currency-v1";

const CATEGORIES = {
  expense: [
    "Groceries",
    "Dining Out",
    "Transport",
    "Rent",
    "Utilities",
    "Health",
    "Shopping",
    "Entertainment",
    "Travel",
    "Subscriptions",
    "Debt Payment",
    "Other",
  ],
  income: ["Salary", "Freelance", "Bonus", "Gift", "Refund", "Investment", "Other"],
};

const ESSENTIAL_CATEGORIES = new Set([
  "Groceries",
  "Transport",
  "Rent",
  "Utilities",
  "Health",
  "Debt Payment",
]);

const DISCRETIONARY_CATEGORIES = new Set([
  "Dining Out",
  "Shopping",
  "Entertainment",
  "Travel",
  "Subscriptions",
]);

const SUPPORTED_CURRENCIES = [
  { code: "USD", label: "USD - US Dollar" },
  { code: "INR", label: "INR - Indian Rupee" },
  { code: "EUR", label: "EUR - Euro" },
  { code: "GBP", label: "GBP - British Pound" },
  { code: "CAD", label: "CAD - Canadian Dollar" },
  { code: "AUD", label: "AUD - Australian Dollar" },
  { code: "JPY", label: "JPY - Japanese Yen" },
];

const PIE_CHART_COLORS = [
  "#8f63f6",
  "#b37df8",
  "#6f5fff",
  "#d78ef5",
  "#7ec5ff",
  "#f1a2cf",
];

const formatterCache = new Map();

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
});

const state = {
  entryType: "expense",
  currency: loadCurrency(),
  transactions: loadTransactions(),
};

const form = document.querySelector("#transaction-form");
const typeInput = document.querySelector("#entry-type");
const amountInput = document.querySelector("#amount");
const categorySelect = document.querySelector("#category");
const currencySelect = document.querySelector("#currency");
const dateInput = document.querySelector("#date");
const noteInput = document.querySelector("#note");
const summaryCards = document.querySelector("#summary-cards");
const insightList = document.querySelector("#insight-list");
const pieChart = document.querySelector("#weekly-pie-chart");
const pieLegend = document.querySelector("#pie-legend");
const pieTotal = document.querySelector("#pie-total");
const suggestionList = document.querySelector("#suggestion-list");
const categoryBreakdown = document.querySelector("#category-breakdown");
const transactionHistory = document.querySelector("#transaction-history");
const budgetCap = document.querySelector("#budget-cap");
const budgetCaption = document.querySelector("#budget-caption");
const emptyStateTemplate = document.querySelector("#empty-state-template");

initialize();

function initialize() {
  setToday();
  bindSegmentedControl();
  populateCurrencyOptions();
  populateCategories(state.entryType);
  render();

  form.addEventListener("submit", handleSubmit);
  currencySelect.addEventListener("change", handleCurrencyChange);
  document.querySelector("#seed-demo").addEventListener("click", seedDemoData);
  document.querySelector("#reset-data").addEventListener("click", clearData);
  transactionHistory.addEventListener("click", handleDelete);
}

function loadTransactions() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    const parsed = stored ? JSON.parse(stored) : [];
    return Array.isArray(parsed) ? sanitizeTransactions(parsed) : [];
  } catch (error) {
    return [];
  }
}

function loadCurrency() {
  try {
    const stored = localStorage.getItem(CURRENCY_STORAGE_KEY);
    return isSupportedCurrency(stored) ? stored : "USD";
  } catch (error) {
    return "USD";
  }
}

function persistCurrency() {
  localStorage.setItem(CURRENCY_STORAGE_KEY, state.currency);
}

function populateCurrencyOptions() {
  currencySelect.innerHTML = SUPPORTED_CURRENCIES.map(
    (item) => `<option value="${item.code}">${item.label}</option>`,
  ).join("");
  currencySelect.value = state.currency;
}

function sanitizeTransactions(items) {
  return items
    .map((item) => ({
      id: typeof item.id === "string" ? item.id : createId(),
      type: item.type === "income" ? "income" : "expense",
      amount: Number(item.amount) > 0 ? Number(item.amount) : 0,
      category: String(item.category || "Other"),
      date: isValidDateString(item.date) ? item.date : formatInputDate(new Date()),
      note: String(item.note || "").trim().slice(0, 80),
    }))
    .filter((item) => item.amount > 0);
}

function persistTransactions() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.transactions));
}

function setToday() {
  dateInput.value = formatInputDate(new Date());
}

function bindSegmentedControl() {
  const buttons = document.querySelectorAll(".segment");

  buttons.forEach((button) => {
    button.addEventListener("click", () => {
      buttons.forEach((item) => {
        item.classList.remove("is-active");
        item.setAttribute("aria-pressed", "false");
      });

      button.classList.add("is-active");
      button.setAttribute("aria-pressed", "true");
      state.entryType = button.dataset.type;
      typeInput.value = state.entryType;
      populateCategories(state.entryType);
    });
  });
}

function populateCategories(type) {
  const categories = CATEGORIES[type];
  categorySelect.innerHTML = categories
    .map((category) => `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`)
    .join("");
}

function handleSubmit(event) {
  event.preventDefault();

  const transaction = {
    id: createId(),
    type: typeInput.value,
    amount: Number(amountInput.value),
    category: categorySelect.value,
    date: dateInput.value,
    note: noteInput.value.trim(),
  };

  if (!transaction.amount || transaction.amount <= 0 || !isValidDateString(transaction.date)) {
    return;
  }

  state.transactions = [transaction, ...state.transactions].sort(
    (left, right) => parseDateInput(right.date) - parseDateInput(left.date),
  );
  persistTransactions();
  form.reset();
  setToday();
  state.entryType = "expense";
  typeInput.value = "expense";
  syncSegmentControl();
  populateCategories("expense");
  render();
}

function handleCurrencyChange(event) {
  const nextCurrency = event.target.value;
  if (!isSupportedCurrency(nextCurrency)) {
    return;
  }

  state.currency = nextCurrency;
  persistCurrency();
  render();
}

function handleDelete(event) {
  const button = event.target.closest("[data-delete-id]");
  if (!button) {
    return;
  }

  const id = button.dataset.deleteId;
  state.transactions = state.transactions.filter((transaction) => transaction.id !== id);
  persistTransactions();
  render();
}

function seedDemoData() {
  const today = new Date();
  const currentWeekStart = startOfWeek(today);
  const previousWeekStart = addDays(currentWeekStart, -7);

  const demoTransactions = [
    createDemoTransaction("income", 1450, "Salary", addDays(previousWeekStart, 0), "Weekly salary"),
    createDemoTransaction("expense", 220, "Groceries", addDays(previousWeekStart, 1), "Stocked the kitchen"),
    createDemoTransaction("expense", 72, "Transport", addDays(previousWeekStart, 2), "Gas and tolls"),
    createDemoTransaction("expense", 64, "Dining Out", addDays(previousWeekStart, 4), "Dinner with friends"),
    createDemoTransaction("expense", 25, "Subscriptions", addDays(previousWeekStart, 5), "Music and cloud"),
    createDemoTransaction("income", 1450, "Salary", addDays(currentWeekStart, 0), "Weekly salary"),
    createDemoTransaction("expense", 185, "Groceries", addDays(currentWeekStart, 1), "Fresh groceries"),
    createDemoTransaction("expense", 108, "Dining Out", addDays(currentWeekStart, 2), "Lunch meetings"),
    createDemoTransaction("expense", 96, "Shopping", addDays(currentWeekStart, 3), "Home supplies"),
    createDemoTransaction("expense", 48, "Transport", addDays(currentWeekStart, 4), "Metro pass"),
    createDemoTransaction("expense", 18, "Subscriptions", addDays(currentWeekStart, 4), "Video streaming"),
  ];

  state.transactions = demoTransactions.sort(
    (left, right) => parseDateInput(right.date) - parseDateInput(left.date),
  );
  persistTransactions();
  render();
}

function clearData() {
  state.transactions = [];
  persistTransactions();
  render();
}

function createDemoTransaction(type, amount, category, date, note) {
  return {
    id: createId(),
    type,
    amount,
    category,
    date: formatInputDate(date),
    note,
  };
}

function syncSegmentControl() {
  document.querySelectorAll(".segment").forEach((button) => {
    const isActive = button.dataset.type === state.entryType;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });
}

function render() {
  const metrics = getWeeklyMetrics(state.transactions);

  renderSummary(metrics);
  renderInsights(metrics);
  renderSuggestions(metrics);
  renderBreakdown(metrics);
  renderHistory(state.transactions);
}

function getWeeklyMetrics(transactions) {
  const today = new Date();
  const currentWeekStart = startOfWeek(today);
  const currentWeekEnd = addDays(currentWeekStart, 7);
  const previousWeekStart = addDays(currentWeekStart, -7);

  const currentWeek = transactions.filter((transaction) =>
    isDateWithinRange(transaction.date, currentWeekStart, currentWeekEnd),
  );
  const previousWeek = transactions.filter((transaction) =>
    isDateWithinRange(transaction.date, previousWeekStart, currentWeekStart),
  );

  const weeklyIncome = sumTransactions(currentWeek, "income");
  const weeklyExpense = sumTransactions(currentWeek, "expense");
  const previousIncome = sumTransactions(previousWeek, "income");
  const previousExpense = sumTransactions(previousWeek, "expense");
  const net = weeklyIncome - weeklyExpense;
  const savingsRate = weeklyIncome > 0 ? ((weeklyIncome - weeklyExpense) / weeklyIncome) * 100 : 0;
  const spendingByCategory = sumByCategory(currentWeek.filter((item) => item.type === "expense"));
  const topCategory = spendingByCategory[0] || null;
  const averageDailySpend = weeklyExpense / 7;
  const pieData = buildPieData(spendingByCategory, weeklyExpense);

  const recentWeeks = buildRollingWeeks(transactions, currentWeekStart, 4);
  const averageWeeklyIncome = average(recentWeeks.map((week) => week.income));
  const averageWeeklyExpense = average(recentWeeks.map((week) => week.expense));
  const essentialAverage = average(recentWeeks.map((week) => week.essentialSpend));
  const discretionaryAverage = average(recentWeeks.map((week) => week.discretionarySpend));
  const behaviorBasedCap =
    essentialAverage + discretionaryAverage * 0.9 || averageWeeklyExpense * 0.95 || weeklyExpense;
  const suggestedCap =
    averageWeeklyIncome > 0 ? Math.max(0, Math.min(averageWeeklyIncome * 0.78, behaviorBasedCap)) : 0;

  return {
    today,
    currentWeekStart,
    weeklyIncome,
    weeklyExpense,
    previousIncome,
    previousExpense,
    net,
    savingsRate,
    averageDailySpend,
    topCategory,
    pieData,
    spendingByCategory,
    recentWeeks,
    averageWeeklyIncome,
    averageWeeklyExpense,
    essentialAverage,
    discretionaryAverage,
    suggestedCap,
    transactionCount: currentWeek.length,
    noSpendDays: getNoSpendDays(currentWeek, currentWeekStart),
  };
}

function buildRollingWeeks(transactions, currentWeekStart, numberOfWeeks) {
  return Array.from({ length: numberOfWeeks }, (_, index) => {
    const start = addDays(currentWeekStart, -(index * 7));
    const end = addDays(start, 7);
    const weekTransactions = transactions.filter((transaction) =>
      isDateWithinRange(transaction.date, start, end),
    );

    const income = sumTransactions(weekTransactions, "income");
    const expense = sumTransactions(weekTransactions, "expense");
    const essentialSpend = weekTransactions
      .filter((transaction) => transaction.type === "expense" && ESSENTIAL_CATEGORIES.has(transaction.category))
      .reduce((total, transaction) => total + transaction.amount, 0);
    const discretionarySpend = weekTransactions
      .filter(
        (transaction) => transaction.type === "expense" && DISCRETIONARY_CATEGORIES.has(transaction.category),
      )
      .reduce((total, transaction) => total + transaction.amount, 0);

    return {
      start,
      income,
      expense,
      essentialSpend,
      discretionarySpend,
    };
  });
}

function renderSummary(metrics) {
  const pace = metrics.suggestedCap > 0 ? (metrics.weeklyExpense / metrics.suggestedCap) * 100 : 0;
  const paceText =
    metrics.suggestedCap > 0
      ? `${Math.round(pace)}% of the suggested cap used`
      : "Add a bit more history to generate a stronger target";

  summaryCards.innerHTML = [
    summaryCard("Income logged", formatCurrency(metrics.weeklyIncome), "income-text", compareText(metrics.weeklyIncome, metrics.previousIncome)),
    summaryCard("Spent this week", formatCurrency(metrics.weeklyExpense), "expense-text", compareText(metrics.weeklyExpense, metrics.previousExpense)),
    summaryCard("Net cash flow", formatCurrency(metrics.net), metrics.net >= 0 ? "income-text" : "expense-text", metrics.net >= 0 ? "Money left after this week's spending" : "This week is running over income"),
    summaryCard("Budget pace", metrics.suggestedCap > 0 ? `${Math.round(pace)}%` : "No target yet", "neutral-text", paceText),
  ].join("");

  budgetCap.textContent = formatCurrency(metrics.suggestedCap);
  budgetCaption.textContent =
    metrics.suggestedCap > 0
      ? `Built from your recent ${metrics.recentWeeks.length}-week pattern, with a little room for savings.`
      : "Log a couple of weeks of income and spending to get an auto-calculated cap.";
}

function renderInsights(metrics) {
  const weekChange = metrics.previousExpense > 0 ? ((metrics.weeklyExpense - metrics.previousExpense) / metrics.previousExpense) * 100 : 0;
  const categoryShare =
    metrics.topCategory && metrics.weeklyExpense > 0
      ? (metrics.topCategory.amount / metrics.weeklyExpense) * 100
      : 0;

  const insights = [
    {
      title: "Week-over-week shift",
      text:
        metrics.previousExpense > 0
          ? `Spending is ${weekChange >= 0 ? "up" : "down"} ${Math.abs(Math.round(weekChange))}% compared with last week.`
          : "This is your first active week in the tracker, so next week will unlock comparison insights.",
    },
    {
      title: "Main pressure point",
      text:
        metrics.topCategory
          ? `${metrics.topCategory.category} is leading your spending at ${formatCurrency(metrics.topCategory.amount)}, about ${Math.round(categoryShare)}% of this week's outflow.`
          : "No spending categories yet. Add an expense to start seeing pressure points.",
    },
    {
      title: "Savings signal",
      text:
        metrics.weeklyIncome > 0
          ? `Your current savings rate is ${Math.round(metrics.savingsRate)}%. Healthy momentum usually starts around 20%, even if you reach it gradually.`
          : "Log an income entry and the app will estimate how much of this week stayed available to save.",
    },
    {
      title: "Spending rhythm",
      text:
        metrics.weeklyExpense > 0
          ? `Average daily spending is ${formatCurrency(metrics.averageDailySpend)} and you logged ${metrics.noSpendDays} no-spend day${metrics.noSpendDays === 1 ? "" : "s"} this week.`
          : "No expenses this week, which means your daily spend trend is still at zero.",
    },
  ];

  insightList.innerHTML = insights.map(insightCard).join("");
  renderPieChart(metrics.pieData);
}

function buildPieData(spendingByCategory, totalSpend) {
  if (!totalSpend || !spendingByCategory.length) {
    return { total: 0, segments: [] };
  }

  const topSlices = spendingByCategory.slice(0, 5);
  const topTotal = topSlices.reduce((sum, item) => sum + item.amount, 0);
  const remainingAmount = Math.max(0, totalSpend - topTotal);
  const slices = remainingAmount > 0
    ? [...topSlices, { category: "Other", amount: remainingAmount }]
    : topSlices;

  return {
    total: totalSpend,
    segments: slices.map((item, index) => ({
      category: item.category,
      amount: item.amount,
      percent: (item.amount / totalSpend) * 100,
      color: PIE_CHART_COLORS[index % PIE_CHART_COLORS.length],
    })),
  };
}

function renderPieChart(pieData) {
  if (!pieData.segments.length) {
    pieChart.style.setProperty("--pie-gradient", "conic-gradient(#e8dcff 0% 100%)");
    pieChart.setAttribute("aria-label", "No weekly spending data yet");
    pieTotal.textContent = "No spending this week";
    pieLegend.innerHTML = '<p class="summary-context">Add expense entries to see your weekly mix.</p>';
    return;
  }

  let cursor = 0;
  const stops = pieData.segments.map((segment) => {
    const start = cursor;
    cursor += segment.percent;
    return `${segment.color} ${start.toFixed(2)}% ${cursor.toFixed(2)}%`;
  });

  pieChart.style.setProperty("--pie-gradient", `conic-gradient(${stops.join(", ")})`);
  pieChart.setAttribute("aria-label", `Weekly spending total ${formatCurrency(pieData.total)}`);
  pieTotal.textContent = `Total spending: ${formatCurrency(pieData.total)}`;
  pieLegend.innerHTML = pieData.segments
    .map(
      (segment) => `
        <div class="pie-legend-item">
          <span class="pie-swatch" style="background: ${segment.color}"></span>
          <span>${escapeHtml(segment.category)}</span>
          <span>${Math.round(segment.percent)}%</span>
        </div>
      `,
    )
    .join("");
}

function renderSuggestions(metrics) {
  const suggestions = [];

  if (metrics.suggestedCap > 0) {
    suggestions.push({
      title: "Set a clean weekly ceiling",
      text: `Aim to keep next week's total spending under ${formatCurrency(metrics.suggestedCap)}. That preserves breathing room for savings without forcing a harsh reset.`,
    });
  }

  if (metrics.weeklyIncome > 0 && metrics.weeklyExpense > metrics.weeklyIncome) {
    suggestions.push({
      title: "Your expenses crossed income",
      text: `This week's spending is ${formatCurrency(metrics.weeklyExpense - metrics.weeklyIncome)} above income. Trim one flexible category first instead of trying to cut everything at once.`,
    });
  }

  if (metrics.topCategory && metrics.weeklyExpense > 0) {
    const share = metrics.topCategory.amount / metrics.weeklyExpense;
    if (share >= 0.35) {
      suggestions.push({
        title: `Watch ${metrics.topCategory.category.toLowerCase()}`,
        text: `${metrics.topCategory.category} is taking a large slice of the week. Set a mini-cap around ${formatCurrency(metrics.topCategory.amount * 0.85)} next week to create a visible drop without being unrealistic.`,
      });
    }
  }

  if (metrics.discretionaryAverage > 0) {
    suggestions.push({
      title: "Protect essentials, trim flex spending",
      text: `Recent essentials average ${formatCurrency(metrics.essentialAverage)} a week. Try holding discretionary categories near ${formatCurrency(metrics.discretionaryAverage * 0.9)} so needs stay covered first.`,
    });
  }

  if (metrics.noSpendDays < 2) {
    suggestions.push({
      title: "Add one more no-spend day",
      text: "A single quiet day can flatten impulse purchases quickly. Pick one low-friction day next week and keep it purchase-free unless something is urgent.",
    });
  }

  suggestionList.innerHTML = (suggestions.length ? suggestions : [
    {
      title: "Keep logging",
      text: "A little more transaction history will make the budgeting suggestions sharper and more personal.",
    },
  ])
    .slice(0, 4)
    .map(suggestionCard)
    .join("");
}

function renderBreakdown(metrics) {
  if (!metrics.spendingByCategory.length) {
    categoryBreakdown.innerHTML = renderEmptyState();
    return;
  }

  const maxAmount = metrics.spendingByCategory[0].amount;

  categoryBreakdown.innerHTML = metrics.spendingByCategory
    .map((item) => {
      const width = maxAmount > 0 ? (item.amount / maxAmount) * 100 : 0;
      return `
        <div class="category-row">
          <div class="category-header">
            <span>${escapeHtml(item.category)}</span>
            <span>${formatCurrency(item.amount)}</span>
          </div>
          <div class="category-track">
            <div class="category-fill" style="width: ${width}%"></div>
          </div>
        </div>
      `;
    })
    .join("");
}

function renderHistory(transactions) {
  if (!transactions.length) {
    transactionHistory.innerHTML = renderEmptyState();
    return;
  }

  transactionHistory.innerHTML = transactions
    .slice(0, 12)
    .map((transaction) => {
      const typeClass = transaction.type === "income" ? "income" : "expense";
      const note = transaction.note ? escapeHtml(transaction.note) : "No note";
      return `
        <article class="history-row">
          <div>
            <div class="history-title">${escapeHtml(transaction.category)}</div>
            <p class="history-meta">${note}</p>
          </div>
          <div class="chip">${dateFormatter.format(parseDateInput(transaction.date))}</div>
          <div class="amount-pill ${typeClass}">
            ${transaction.type === "income" ? "+" : "-"}${formatCurrency(transaction.amount)}
          </div>
          <button class="delete-button" type="button" data-delete-id="${transaction.id}">
            Delete
          </button>
        </article>
      `;
    })
    .join("");
}

function summaryCard(title, value, valueClass, context) {
  return `
    <article class="summary-card">
      <h3>${escapeHtml(title)}</h3>
      <p class="summary-value ${valueClass}">${escapeHtml(value)}</p>
      <p class="summary-context">${escapeHtml(context)}</p>
    </article>
  `;
}

function insightCard(insight) {
  return `
    <article class="insight-card">
      <h3>${escapeHtml(insight.title)}</h3>
      <p>${escapeHtml(insight.text)}</p>
    </article>
  `;
}

function suggestionCard(suggestion) {
  return `
    <article class="suggestion-card">
      <h3>${escapeHtml(suggestion.title)}</h3>
      <p>${escapeHtml(suggestion.text)}</p>
    </article>
  `;
}

function renderEmptyState() {
  return emptyStateTemplate.innerHTML;
}

function compareText(current, previous) {
  if (previous <= 0) {
    return "No last-week baseline yet";
  }

  const difference = current - previous;
  const direction = difference >= 0 ? "Up" : "Down";
  return `${direction} ${formatCurrency(Math.abs(difference))} compared with last week`;
}

function sumTransactions(transactions, type) {
  return transactions
    .filter((transaction) => transaction.type === type)
    .reduce((total, transaction) => total + transaction.amount, 0);
}

function sumByCategory(transactions) {
  const totals = transactions.reduce((map, transaction) => {
    const current = map.get(transaction.category) || 0;
    map.set(transaction.category, current + transaction.amount);
    return map;
  }, new Map());

  return Array.from(totals.entries())
    .map(([category, amount]) => ({ category, amount }))
    .sort((left, right) => right.amount - left.amount);
}

function getNoSpendDays(transactions, weekStart) {
  const expenseDays = new Set(
    transactions
      .filter((transaction) => transaction.type === "expense")
      .map((transaction) => transaction.date),
  );

  let noSpendDays = 0;
  for (let day = 0; day < 7; day += 1) {
    const currentDate = formatInputDate(addDays(weekStart, day));
    if (!expenseDays.has(currentDate)) {
      noSpendDays += 1;
    }
  }

  return noSpendDays;
}

function startOfWeek(date) {
  const localDate = new Date(date);
  const day = localDate.getDay();
  const difference = day === 0 ? -6 : 1 - day;
  localDate.setHours(0, 0, 0, 0);
  localDate.setDate(localDate.getDate() + difference);
  return localDate;
}

function addDays(date, amount) {
  const result = new Date(date);
  result.setDate(result.getDate() + amount);
  return result;
}

function isDateWithinRange(dateString, start, end) {
  const date = parseDateInput(dateString);
  return date >= start && date < end;
}

function isValidDateString(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = parseDateInput(value);
  return formatInputDate(date) === value;
}

function formatInputDate(date) {
  const localDate = new Date(date);
  const year = localDate.getFullYear();
  const month = String(localDate.getMonth() + 1).padStart(2, "0");
  const day = String(localDate.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseDateInput(value) {
  const [year, month, day] = String(value).split("-").map(Number);
  return new Date(year, month - 1, day);
}

function createId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  return `entry-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function isSupportedCurrency(code) {
  return SUPPORTED_CURRENCIES.some((item) => item.code === code);
}

function getCurrencyFormatter(currencyCode) {
  if (!formatterCache.has(currencyCode)) {
    try {
      formatterCache.set(
        currencyCode,
        new Intl.NumberFormat(undefined, {
          style: "currency",
          currency: currencyCode,
          minimumFractionDigits: 0,
          maximumFractionDigits: 2,
        }),
      );
    } catch (error) {
      formatterCache.set(
        currencyCode,
        new Intl.NumberFormat(undefined, {
          style: "currency",
          currency: "USD",
          minimumFractionDigits: 0,
          maximumFractionDigits: 2,
        }),
      );
    }
  }

  return formatterCache.get(currencyCode);
}

function formatCurrency(value) {
  return getCurrencyFormatter(state.currency).format(Number.isFinite(value) ? value : 0);
}

function average(values) {
  const filtered = values.filter((value) => Number.isFinite(value));
  if (!filtered.length) {
    return 0;
  }

  return filtered.reduce((total, value) => total + value, 0) / filtered.length;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
