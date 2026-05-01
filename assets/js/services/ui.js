const currencyFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL"
});

const numberFormatter = new Intl.NumberFormat("pt-BR", {
  maximumFractionDigits: 2
});

function formatCurrency(value = 0) {
  return currencyFormatter.format(Number(value || 0));
}

function formatNumber(value = 0) {
  return numberFormatter.format(Number(value || 0));
}

function formatDate(value) {
  if (!value) return "-";
  return new Date(value).toLocaleDateString("pt-BR");
}

function formatDateTime(value) {
  if (!value) return "-";
  return new Date(value).toLocaleString("pt-BR");
}

function getDateRange(range = {}) {
  return {
    start: range.startDate ? new Date(`${range.startDate}T00:00:00`) : null,
    end: range.endDate ? new Date(`${range.endDate}T23:59:59`) : null
  };
}

function isInsideRange(dateValue, range) {
  const value = new Date(dateValue);
  if (Number.isNaN(value.getTime())) return false;
  if (range.start && value < range.start) return false;
  if (range.end && value > range.end) return false;
  return true;
}

function buildCard(label, value, detail = "") {
  return `
    <article class="card">
      <span class="eyebrow">${label}</span>
      <div class="card__value">${value}</div>
      <div class="helper-text">${detail}</div>
    </article>
  `;
}

function buildEmptyState(message) {
  return `<div class="empty-state">${message}</div>`;
}

function isFuelExpense(item) {
  const categoryName = `${item.categoria || ""} ${item.categorias_despesa?.nome || ""}`.toLowerCase();
  return categoryName.includes("abaste");
}

function getFuelExpenses(items = []) {
  return items.filter((item) => isFuelExpense(item));
}

function getLatestFuelExpense(items = []) {
  return [...items].sort((a, b) => new Date(b.data_despesa) - new Date(a.data_despesa))[0] || null;
}

function buildFuelBalanceDetail(metrics) {
  if (metrics.fuelBalanceKm >= 0) {
    return `Saldo de ${formatNumber(metrics.fuelBalanceKm)} km`;
  }
  const litersMissing = Math.abs(metrics.fuelBalanceLiters || 0);
  const estimatedValue = metrics.fuelBalanceValue > 0 ? formatCurrency(metrics.fuelBalanceValue) : formatCurrency(0);
  return `Precisa abastecer ${formatNumber(litersMissing)} L | ${estimatedValue}`;
}

function getPayablesReferenceDate(expense) {
  return expense.vencimento || expense.data_despesa || null;
}

function getPayablesFilters() {
  return {
    startDate: document.getElementById("payablesStartDate")?.value || "",
    endDate: document.getElementById("payablesEndDate")?.value || "",
    categoryId: document.getElementById("payablesCategoryFilter")?.value || "",
    expenseModelId: document.getElementById("payablesExpenseModelFilter")?.value || "",
    status: document.getElementById("payablesStatusFilter")?.value || ""
  };
}

function getVehicleTypeLabel(type) {
  return type === "MOTO" ? "Moto" : "Carro";
}

function getExpenseStatusLabel(expense) {
  return expense.pago ? "Pago" : "Em aberto";
}

function formatInstallmentLabel(expense) {
  if (!expense.quantidade_parcelas || !expense.parcela_atual) return "-";
  return `${expense.parcela_atual}/${expense.quantidade_parcelas}`;
}

function canGenerateInstallments(expense) {
  return Boolean(expense.recorrente && Number(expense.quantidade_parcelas || 0) > 1);
}

function isFineExpense(expense) {
  const categoryName = `${expense.categoria || ""} ${expense.categorias_despesa?.nome || ""}`.toLowerCase();
  return categoryName.includes("multa");
}

function buildAttributedExpenseDetails(items, amountResolver) {
  return items
    .map((item) => ({
      id: item.id,
      amount: Number(amountResolver(item) || 0),
      date: item.vencimento || item.data_despesa || "",
      title: item.descricao || "-",
      subtitle: item.categorias_despesa?.nome || item.categoria || item.tipo_despesa || "-"
    }))
    .filter((item) => item.amount > 0);
}

function buildSummaryDrilldownRow(label, value, detailKey) {
  return `
    <button class="list-item__bottom summary-drilldown" type="button" data-summary-toggle="${detailKey}">
      <span>${label}</span><span>${value}</span>
    </button>
    <div class="summary-detail hidden" data-summary-detail="${detailKey}"></div>
  `;
}

function renderSummaryDetailItems(items) {
  if (!items.length) {
    return `<div class="helper-text">Nenhum lançamento encontrado.</div>`;
  }
  return items.map((item) => `
    <div class="summary-detail__item">
      <div><strong>${item.title}</strong><div class="helper-text">${item.subtitle}</div></div>
      <div><strong>${formatCurrency(item.amount)}</strong><div class="helper-text">${formatDate(item.date)}</div></div>
    </div>
  `).join("");
}

export function createUi(state, api) {
  const elements = {
    appContent: document.getElementById("appContent"),
    authSection: document.getElementById("authSection"),
    backdrop: document.getElementById("backdrop"),
    closeSidebar: document.getElementById("closeSidebar"),
    connectionBadge: document.getElementById("connectionBadge"),
    dashboardCards: document.getElementById("dashboardCards"),
    expenseList: document.getElementById("expenseList"),
    expenseModelList: document.getElementById("expenseModelList"),
    categoryList: document.getElementById("categoryList"),
    openSidebar: document.getElementById("openSidebar"),
    oilAlert: document.getElementById("oilAlert"),
    payablesList: document.getElementById("payablesList"),
    reportCards: document.getElementById("reportCards"),
    usageList: document.getElementById("usageList"),
    usageReportList: document.getElementById("usageReportList"),
    vehicleList: document.getElementById("vehicleList"),
    maintenanceList: document.getElementById("maintenanceList"),
    fineList: document.getElementById("fineList"),
    monthlySummary: document.getElementById("monthlySummary"),
    apportionmentSummary: document.getElementById("apportionmentSummary"),
    consumptionSummary: document.getElementById("consumptionSummary"),
    expenseReportList: document.getElementById("expenseReportList"),
    fineReportList: document.getElementById("fineReportList"),
    sidebar: document.getElementById("sidebar"),
    viewTitle: document.getElementById("viewTitle"),
    appTitle: document.getElementById("appTitle"),
    sidebarOwner: document.getElementById("sidebarOwner"),
    toastContainer: document.getElementById("toastContainer"),
    fuelQuickPanel: document.getElementById("fuelQuickPanel"),
    backToDashboard: document.getElementById("backToDashboard")
  };

  function getOwnerName() {
    return state.settings?.nome_proprietario || "Felipe";
  }

  function getSecondaryDriverName() {
    return state.settings?.nome_segundo_condutor || "Everton";
  }

  function getUserDisplayName(userCode) {
    if (userCode === "FELIPE") return getOwnerName();
    if (userCode === "EVERTON") return getSecondaryDriverName();
    return userCode || "-";
  }

  function getVehicleById(vehicleId) {
    return state.vehicles.find((vehicle) => vehicle.id === vehicleId) || null;
  }

  function getRecordVehicleType(record) {
    return record.veiculos?.tipo_veiculo || getVehicleById(record.veiculo_id)?.tipo_veiculo || "CARRO";
  }

  function matchesVehicleType(record, vehicleType) {
    return !vehicleType || getRecordVehicleType(record) === vehicleType;
  }

  function showFinancialTab(tabName = "lancamentos") {
    document.querySelectorAll(".finance-tab").forEach((tab) => tab.classList.toggle("is-active", tab.dataset.financialTab === tabName));
    document.querySelectorAll(".financial-tab-panel").forEach((panel) => panel.classList.toggle("is-active", panel.id === `financial-tab-${tabName}`));
  }

  function getMetrics(range) {
    const period = getDateRange(range);
    const vehicleType = range?.vehicleType ?? "CARRO";
    const isOwnerOnlyVehicle = vehicleType === "MOTO";
    const hasMixedVehicles = vehicleType === "";
    const usages = state.usages.filter((item) => isInsideRange(item.data_inicio, period) && matchesVehicleType(item, vehicleType));
    const expenses = state.expenses.filter((item) => isInsideRange(item.data_despesa, period) && matchesVehicleType(item, vehicleType));
    const dueBasedExpenses = state.expenses.filter((item) => item.vencimento && matchesVehicleType(item, vehicleType));
    const defaultVehicle = state.vehicles.find((vehicle) => vehicle.id === state.settings?.veiculo_padrao_id && matchesVehicleType(vehicle, vehicleType))
      || state.vehicles.find((vehicle) => matchesVehicleType(vehicle, vehicleType))
      || state.vehicles[0];
    const allFuelExpenses = getFuelExpenses(state.expenses.filter((item) => matchesVehicleType(item, vehicleType)));
    const fuelExpenses = getFuelExpenses(expenses);
    const nonFuelExpenses = expenses.filter((item) => !isFuelExpense(item));
    const fineExpenses = nonFuelExpenses.filter((item) => isFineExpense(item));
    const sharedExpenses = nonFuelExpenses.filter((item) => !isFineExpense(item));
    const dueBasedNonFuelExpenses = dueBasedExpenses.filter((item) => !isFuelExpense(item));
    const dueBasedFineExpenses = dueBasedNonFuelExpenses.filter((item) => isFineExpense(item));
    const dueBasedSharedExpenses = dueBasedNonFuelExpenses.filter((item) => !isFineExpense(item));
    const today = new Date();
    const todayKey = today.toISOString().slice(0, 10);

    const kmFelipe = usages
      .filter((item) => item.usuario_uso === "FELIPE" && item.status === "FINALIZADO")
      .reduce((acc, item) => acc + Number(item.km_rodado || 0), 0);
    const kmEverton = usages
      .filter((item) => item.usuario_uso === "EVERTON" && item.status === "FINALIZADO")
      .reduce((acc, item) => acc + Number(item.km_rodado || 0), 0);
    const kmTotal = kmFelipe + kmEverton;
    const carUsages = usages.filter((item) => getRecordVehicleType(item) === "CARRO");
    const kmFelipeCar = carUsages
      .filter((item) => item.usuario_uso === "FELIPE" && item.status === "FINALIZADO")
      .reduce((acc, item) => acc + Number(item.km_rodado || 0), 0);
    const kmEvertonCar = carUsages
      .filter((item) => item.usuario_uso === "EVERTON" && item.status === "FINALIZADO")
      .reduce((acc, item) => acc + Number(item.km_rodado || 0), 0);
    const kmTotalCar = kmFelipeCar + kmEvertonCar;

    const totalFixed = sharedExpenses
      .filter((item) => item.tipo_despesa === "FIXA")
      .reduce((acc, item) => acc + Number(item.valor || 0), 0);
    const totalVariable = sharedExpenses
      .filter((item) => item.tipo_despesa === "VARIAVEL")
      .reduce((acc, item) => acc + Number(item.valor || 0), 0);
    const paidFixed = sharedExpenses
      .filter((item) => item.tipo_despesa === "FIXA" && item.pago)
      .reduce((acc, item) => acc + Number(item.valor || 0), 0);
    const openFixed = sharedExpenses
      .filter((item) => item.tipo_despesa === "FIXA" && !item.pago && (!item.vencimento || item.vencimento >= todayKey))
      .reduce((acc, item) => acc + Number(item.valor || 0), 0);
    const paidVariable = sharedExpenses
      .filter((item) => item.tipo_despesa === "VARIAVEL" && item.pago)
      .reduce((acc, item) => acc + Number(item.valor || 0), 0);
    const openVariable = sharedExpenses
      .filter((item) => item.tipo_despesa === "VARIAVEL" && !item.pago && (!item.vencimento || item.vencimento >= todayKey))
      .reduce((acc, item) => acc + Number(item.valor || 0), 0);
    const isOwnerOnlyRecord = (item) => getRecordVehicleType(item) === "MOTO";
    const ownerFineTotal = fineExpenses
      .filter((item) => isOwnerOnlyVehicle || isOwnerOnlyRecord(item) || (item.responsavel_pagamento || "FELIPE") === "FELIPE")
      .reduce((acc, item) => acc + Number(item.valor || 0), 0);
    const secondaryFineTotal = fineExpenses
      .filter((item) => !isOwnerOnlyVehicle && !isOwnerOnlyRecord(item) && item.responsavel_pagamento === "EVERTON")
      .reduce((acc, item) => acc + Number(item.valor || 0), 0);
    const ownerPaidFineTotal = fineExpenses
      .filter((item) => item.pago && (isOwnerOnlyVehicle || isOwnerOnlyRecord(item) || (item.responsavel_pagamento || "FELIPE") === "FELIPE"))
      .reduce((acc, item) => acc + Number(item.valor || 0), 0);
    const ownerOpenFineTotal = fineExpenses
      .filter((item) => !item.pago && (!item.vencimento || item.vencimento >= todayKey) && (isOwnerOnlyVehicle || isOwnerOnlyRecord(item) || (item.responsavel_pagamento || "FELIPE") === "FELIPE"))
      .reduce((acc, item) => acc + Number(item.valor || 0), 0);
    const secondaryPaidFineTotal = fineExpenses
      .filter((item) => !isOwnerOnlyVehicle && !isOwnerOnlyRecord(item) && item.pago && item.responsavel_pagamento === "EVERTON")
      .reduce((acc, item) => acc + Number(item.valor || 0), 0);
    const secondaryOpenFineTotal = fineExpenses
      .filter((item) => !isOwnerOnlyVehicle && !isOwnerOnlyRecord(item) && !item.pago && (!item.vencimento || item.vencimento >= todayKey) && item.responsavel_pagamento === "EVERTON")
      .reduce((acc, item) => acc + Number(item.valor || 0), 0);
    const totalFuelByFelipe = fuelExpenses
      .filter((item) => (item.responsavel_pagamento || "FELIPE") === "FELIPE")
      .reduce((acc, item) => acc + Number(item.valor || 0), 0);
    const totalFuelLitersByFelipe = fuelExpenses
      .filter((item) => (item.responsavel_pagamento || "FELIPE") === "FELIPE")
      .reduce((acc, item) => acc + Number(item.litros_abastecidos || 0), 0);
    const totalFuelValue = fuelExpenses.reduce((acc, item) => acc + Number(item.valor || 0), 0);
    const totalFuelLiters = fuelExpenses.reduce((acc, item) => acc + Number(item.litros_abastecidos || 0), 0);
    const totalExpenses = totalFixed + totalVariable + ownerFineTotal + secondaryFineTotal;
    const totalPaidExpenses = expenses
      .filter((item) => item.pago)
      .reduce((acc, item) => acc + Number(item.valor || 0), 0);
    const totalOpenExpenses = expenses
      .filter((item) => !item.pago && (!item.vencimento || item.vencimento >= todayKey))
      .reduce((acc, item) => acc + Number(item.valor || 0), 0);
    const overdueSharedExpenses = dueBasedSharedExpenses.filter((item) => !item.pago && item.vencimento && item.vencimento < todayKey);
    const overdueFineExpenses = dueBasedFineExpenses.filter((item) => !item.pago && item.vencimento && item.vencimento < todayKey);
    const overdueFixed = overdueSharedExpenses
      .filter((item) => item.tipo_despesa === "FIXA")
      .reduce((acc, item) => acc + Number(item.valor || 0), 0);
    const overdueVariable = overdueSharedExpenses
      .filter((item) => item.tipo_despesa === "VARIAVEL")
      .reduce((acc, item) => acc + Number(item.valor || 0), 0);
    const ownerOverdueFineTotal = overdueFineExpenses
      .filter((item) => isOwnerOnlyVehicle || isOwnerOnlyRecord(item) || (item.responsavel_pagamento || "FELIPE") === "FELIPE")
      .reduce((acc, item) => acc + Number(item.valor || 0), 0);
    const secondaryOverdueFineTotal = overdueFineExpenses
      .filter((item) => !isOwnerOnlyVehicle && !isOwnerOnlyRecord(item) && item.responsavel_pagamento === "EVERTON")
      .reduce((acc, item) => acc + Number(item.valor || 0), 0);
    const totalOverdueExpenses = overdueSharedExpenses.reduce((acc, item) => acc + Number(item.valor || 0), 0);
    const totalOverdueFines = overdueFineExpenses.reduce((acc, item) => acc + Number(item.valor || 0), 0);
    const nextExpenseToPay = [...dueBasedExpenses]
      .filter((item) => !item.pago && item.vencimento && item.vencimento >= todayKey)
      .sort((a, b) => new Date(a.vencimento) - new Date(b.vencimento))[0] || null;

    const felipeSharePercent = isOwnerOnlyVehicle ? 1 : hasMixedVehicles ? (kmTotalCar ? kmFelipeCar / kmTotalCar : 0) : kmTotal ? kmFelipe / kmTotal : 0;
    const evertonSharePercent = isOwnerOnlyVehicle ? 0 : hasMixedVehicles ? (kmTotalCar ? kmEvertonCar / kmTotalCar : 0) : kmTotal ? kmEverton / kmTotal : 0;
    const ownerVariableAmount = (item) => Number(item.valor || 0) * (isOwnerOnlyRecord(item) ? 1 : felipeSharePercent);
    const secondaryVariableAmount = (item) => Number(item.valor || 0) * (isOwnerOnlyRecord(item) ? 0 : evertonSharePercent);
    const ownerPaidVariable = sharedExpenses
      .filter((item) => item.tipo_despesa === "VARIAVEL" && item.pago)
      .reduce((acc, item) => acc + ownerVariableAmount(item), 0);
    const ownerOpenVariable = sharedExpenses
      .filter((item) => item.tipo_despesa === "VARIAVEL" && !item.pago && (!item.vencimento || item.vencimento >= todayKey))
      .reduce((acc, item) => acc + ownerVariableAmount(item), 0);
    const secondaryPaidVariable = sharedExpenses
      .filter((item) => item.tipo_despesa === "VARIAVEL" && item.pago)
      .reduce((acc, item) => acc + secondaryVariableAmount(item), 0);
    const secondaryOpenVariable = sharedExpenses
      .filter((item) => item.tipo_despesa === "VARIAVEL" && !item.pago && (!item.vencimento || item.vencimento >= todayKey))
      .reduce((acc, item) => acc + secondaryVariableAmount(item), 0);
    const ownerOverdueVariable = overdueSharedExpenses
      .filter((item) => item.tipo_despesa === "VARIAVEL")
      .reduce((acc, item) => acc + ownerVariableAmount(item), 0);
    const secondaryOverdueVariable = overdueSharedExpenses
      .filter((item) => item.tipo_despesa === "VARIAVEL")
      .reduce((acc, item) => acc + secondaryVariableAmount(item), 0);
    const felipeDue = sharedExpenses
      .filter((item) => item.tipo_despesa === "VARIAVEL")
      .reduce((acc, item) => acc + ownerVariableAmount(item), 0);
    const evertonDue = sharedExpenses
      .filter((item) => item.tipo_despesa === "VARIAVEL")
      .reduce((acc, item) => acc + secondaryVariableAmount(item), 0);
    const ownerPaidShare = paidFixed + ownerPaidVariable + ownerPaidFineTotal;
    const ownerOpenShare = openFixed + ownerOpenVariable + ownerOpenFineTotal;
    const secondaryPaidShare = isOwnerOnlyVehicle ? 0 : secondaryPaidVariable + secondaryPaidFineTotal;
    const secondaryOpenShare = isOwnerOnlyVehicle ? 0 : secondaryOpenVariable + secondaryOpenFineTotal;
    const ownerOverdueShare = overdueFixed + ownerOverdueVariable;
    const secondaryOverdueShare = isOwnerOnlyVehicle ? 0 : secondaryOverdueVariable;
    const ownerPaidItems = [
      ...buildAttributedExpenseDetails(sharedExpenses.filter((item) => item.tipo_despesa === "FIXA" && item.pago), (item) => item.valor),
      ...buildAttributedExpenseDetails(sharedExpenses.filter((item) => item.tipo_despesa === "VARIAVEL" && item.pago), ownerVariableAmount),
      ...buildAttributedExpenseDetails(fineExpenses.filter((item) => item.pago && (isOwnerOnlyVehicle || isOwnerOnlyRecord(item) || (item.responsavel_pagamento || "FELIPE") === "FELIPE")), (item) => item.valor)
    ];
    const ownerOpenItems = [
      ...buildAttributedExpenseDetails(sharedExpenses.filter((item) => item.tipo_despesa === "FIXA" && !item.pago && (!item.vencimento || item.vencimento >= todayKey)), (item) => item.valor),
      ...buildAttributedExpenseDetails(sharedExpenses.filter((item) => item.tipo_despesa === "VARIAVEL" && !item.pago && (!item.vencimento || item.vencimento >= todayKey)), ownerVariableAmount),
      ...buildAttributedExpenseDetails(fineExpenses.filter((item) => !item.pago && (!item.vencimento || item.vencimento >= todayKey) && (isOwnerOnlyVehicle || isOwnerOnlyRecord(item) || (item.responsavel_pagamento || "FELIPE") === "FELIPE")), (item) => item.valor)
    ];
    const ownerOverdueItems = [
      ...buildAttributedExpenseDetails(overdueSharedExpenses.filter((item) => item.tipo_despesa === "FIXA"), (item) => item.valor),
      ...buildAttributedExpenseDetails(overdueSharedExpenses.filter((item) => item.tipo_despesa === "VARIAVEL"), ownerVariableAmount)
    ];
    const ownerOverdueFineItems = buildAttributedExpenseDetails(overdueFineExpenses.filter((item) => isOwnerOnlyVehicle || isOwnerOnlyRecord(item) || (item.responsavel_pagamento || "FELIPE") === "FELIPE"), (item) => item.valor);
    const ownerApportionmentItems = buildAttributedExpenseDetails(sharedExpenses.filter((item) => item.tipo_despesa === "VARIAVEL"), ownerVariableAmount);
    const secondaryPaidItems = isOwnerOnlyVehicle ? [] : [
      ...buildAttributedExpenseDetails(sharedExpenses.filter((item) => item.tipo_despesa === "VARIAVEL" && item.pago), secondaryVariableAmount),
      ...buildAttributedExpenseDetails(fineExpenses.filter((item) => !isOwnerOnlyRecord(item) && item.pago && item.responsavel_pagamento === "EVERTON"), (item) => item.valor)
    ];
    const secondaryOpenItems = isOwnerOnlyVehicle ? [] : [
      ...buildAttributedExpenseDetails(sharedExpenses.filter((item) => item.tipo_despesa === "VARIAVEL" && !item.pago && (!item.vencimento || item.vencimento >= todayKey)), secondaryVariableAmount),
      ...buildAttributedExpenseDetails(fineExpenses.filter((item) => !isOwnerOnlyRecord(item) && !item.pago && (!item.vencimento || item.vencimento >= todayKey) && item.responsavel_pagamento === "EVERTON"), (item) => item.valor)
    ];
    const secondaryOverdueItems = isOwnerOnlyVehicle ? [] : buildAttributedExpenseDetails(overdueSharedExpenses.filter((item) => item.tipo_despesa === "VARIAVEL"), secondaryVariableAmount);
    const secondaryOverdueFineItems = isOwnerOnlyVehicle ? [] : buildAttributedExpenseDetails(overdueFineExpenses.filter((item) => !isOwnerOnlyRecord(item) && item.responsavel_pagamento === "EVERTON"), (item) => item.valor);
    const secondaryApportionmentItems = isOwnerOnlyVehicle ? [] : buildAttributedExpenseDetails(sharedExpenses.filter((item) => item.tipo_despesa === "VARIAVEL"), secondaryVariableAmount);
    const costPerKm = kmTotal ? totalExpenses / kmTotal : 0;
    const estimatedFelipeFuelLiters = defaultVehicle?.consumo_medio_km_l ? kmFelipe / Number(defaultVehicle.consumo_medio_km_l) : 0;
    const estimatedEvertonFuelLiters = defaultVehicle?.consumo_medio_km_l ? kmEverton / Number(defaultVehicle.consumo_medio_km_l) : 0;
    const estimatedTotalFuelLiters = defaultVehicle?.consumo_medio_km_l ? kmTotal / Number(defaultVehicle.consumo_medio_km_l) : 0;
    const supportedFuelKm = defaultVehicle?.consumo_medio_km_l ? totalFuelLitersByFelipe * Number(defaultVehicle.consumo_medio_km_l) : 0;
    const fuelBalanceKm = supportedFuelKm - kmFelipe;
    const fuelBalanceLiters = totalFuelLitersByFelipe - estimatedFelipeFuelLiters;
    const latestFuelReference = getLatestFuelExpense(allFuelExpenses);
    const latestFuelExpense = getLatestFuelExpense(fuelExpenses) || latestFuelReference;
    const latestFuelPrice = Number(latestFuelReference?.valor_litro || latestFuelExpense?.valor_litro || 0);
    const averageFuelPrice = totalFuelLiters > 0 ? totalFuelValue / totalFuelLiters : 0;
    const fuelBalanceValue = fuelBalanceLiters < 0 && latestFuelPrice > 0 ? Math.abs(fuelBalanceLiters) * latestFuelPrice : 0;
    const estimatedFelipeFuelValue = estimatedFelipeFuelLiters * averageFuelPrice;
    const estimatedEvertonFuelValue = estimatedEvertonFuelLiters * averageFuelPrice;
    const estimatedTotalFuelValue = estimatedTotalFuelLiters * latestFuelPrice;
    const totalMonthlySummary = totalExpenses + (estimatedTotalFuelLiters * averageFuelPrice);
    const ownerMonthlyTotal = ownerPaidShare + ownerOpenShare + ownerOverdueShare + ownerOverdueFineTotal + estimatedFelipeFuelValue;
    const secondaryMonthlyTotal = secondaryPaidShare + secondaryOpenShare + secondaryOverdueShare + secondaryOverdueFineTotal + estimatedEvertonFuelValue;

    return {
      costPerKm,
      vehicleType,
      isOwnerOnlyVehicle,
      hasMixedVehicles,
      evertonDue,
      evertonSharePercent,
      expenses,
      felipeDue,
      felipeFuelPaid: totalFuelByFelipe,
      felipeSharePercent,
      fuelBalanceKm,
      fuelBalanceLiters,
      fuelBalanceValue,
      averageFuelPrice,
      estimatedFelipeFuelLiters,
      estimatedFelipeFuelValue,
      estimatedEvertonFuelLiters,
      estimatedEvertonFuelValue,
      estimatedTotalFuelLiters,
      estimatedTotalFuelValue,
      supportedFuelKm,
      totalFuelLitersByFelipe,
      latestFuelExpense,
      latestFuelPrice,
      kmEverton,
      kmFelipe,
      kmTotal,
      ownerOpenShare,
      ownerOpenItems,
      ownerOverdueShare,
      ownerOverdueItems,
      ownerOverdueFineTotal,
      ownerOverdueFineItems,
      ownerPaidShare,
      ownerPaidItems,
      ownerApportionmentItems,
      ownerMonthlyTotal,
      secondaryOpenShare,
      secondaryOpenItems,
      secondaryOverdueShare,
      secondaryOverdueItems,
      secondaryOverdueFineTotal,
      secondaryOverdueFineItems,
      secondaryPaidShare,
      secondaryPaidItems,
      secondaryApportionmentItems,
      secondaryMonthlyTotal,
      totalExpenses,
      totalMonthlySummary,
      totalOverdueExpenses,
      totalOverdueFines,
      totalOpenExpenses,
      totalPaidExpenses,
      nextExpenseToPay,
      totalFixed,
      totalVariable,
      usages
    };
  }

  function setSelectOptions(selectId, items, config) {
    const select = document.getElementById(selectId);
    if (!select) return;
    const placeholder = config.placeholder ? `<option value="">${config.placeholder}</option>` : "";
    select.innerHTML = placeholder + items.map((item) => `<option value="${item.id}">${config.label(item)}</option>`).join("");
  }

  function renderDashboard() {
    const metrics = getMetrics(state.dashboardRange);
    const ownerName = getOwnerName();
    const secondaryDriverName = getSecondaryDriverName();
    elements.dashboardCards.innerHTML = [
      buildCard(`% uso ${ownerName}`, `${Number((metrics.felipeSharePercent || 0) * 100).toFixed(1)}%`, "Participa\u00e7\u00e3o por km rodado"),
      buildCard(`% uso ${secondaryDriverName}`, `${Number((metrics.evertonSharePercent || 0) * 100).toFixed(1)}%`, "Participa\u00e7\u00e3o por km rodado"),
      buildCard(`KM ${ownerName}`, formatNumber(metrics.kmFelipe), "Uso registrado do propriet\u00e1rio"),
      buildCard(`KM ${secondaryDriverName}`, formatNumber(metrics.kmEverton), "Uso inferido ou lan\u00e7ado"),
      buildCard("KM total", formatNumber(metrics.kmTotal), "Uso acumulado no per\u00edodo"),
      buildCard("Despesas totais", formatCurrency(metrics.totalExpenses), "Fixas + vari\u00e1veis"),
      buildCard("Despesas vencidas", `${formatCurrency(metrics.totalOverdueExpenses)} / ${formatCurrency(metrics.totalOverdueFines)}`, "Despesas vencidas / Multas vencidas"),
      buildCard("Próxima despesa", metrics.nextExpenseToPay ? formatCurrency(metrics.nextExpenseToPay.valor) : "-", metrics.nextExpenseToPay ? `${metrics.nextExpenseToPay.descricao} • ${formatDate(metrics.nextExpenseToPay.vencimento)}` : "Nenhuma despesa pendente"),
      buildCard("Despesas pagas", formatCurrency(metrics.totalPaidExpenses), "Despesas quitadas no período"),
      buildCard("Despesas em aberto", formatCurrency(metrics.totalOpenExpenses), "Despesas pendentes no período"),
      buildCard("Despesas fixas", formatCurrency(metrics.totalFixed), `Responsabilidade do ${ownerName}`),
      buildCard("Despesas vari\u00e1veis", formatCurrency(metrics.totalVariable), metrics.isOwnerOnlyVehicle ? `Responsabilidade do ${ownerName}` : metrics.hasMixedVehicles ? "Carro rateado; moto Felipe" : "Rateadas por km"),
      buildCard("Custo por km", formatCurrency(metrics.costPerKm), "Total de despesas / km"),
      buildCard(metrics.isOwnerOnlyVehicle ? "Total Felipe" : "Rateio", metrics.isOwnerOnlyVehicle ? formatCurrency(metrics.felipeDue) : `${formatCurrency(metrics.felipeDue)} / ${formatCurrency(metrics.evertonDue)}`, metrics.isOwnerOnlyVehicle ? "Moto sem rateio" : metrics.hasMixedVehicles ? "Carro rateado; moto Felipe" : `${ownerName} / ${secondaryDriverName}`),
      buildCard(`Combust\u00edvel ${ownerName}`, formatCurrency(metrics.felipeFuelPaid), buildFuelBalanceDetail(metrics)),
      buildCard("\u00daltimo abastecimento", metrics.latestFuelExpense?.valor_litro ? formatCurrency(metrics.latestFuelExpense.valor_litro) : "-", metrics.latestFuelExpense?.tipo_combustivel || "Sem abastecimento")
    ].join("");
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthMetrics = getMetrics({
      startDate: monthStart.toISOString().slice(0, 10),
      endDate: now.toISOString().slice(0, 10),
      vehicleType: state.dashboardRange?.vehicleType ?? "CARRO"
    });
    const ownerPaidKey = "owner-paid";
    const ownerOpenKey = "owner-open";
    const ownerOverdueKey = "owner-overdue";
    const ownerOverdueFineKey = "owner-overdue-fine";
    const ownerApportionmentKey = "owner-apportionment";
    const secondaryPaidKey = "secondary-paid";
    const secondaryOpenKey = "secondary-open";
    const secondaryOverdueKey = "secondary-overdue";
    const secondaryOverdueFineKey = "secondary-overdue-fine";
    const secondaryApportionmentKey = "secondary-apportionment";

    elements.monthlySummary.innerHTML = `
      <div class="list-item">
        <div class="list-item__top"><strong>Total do m\u00eas</strong><strong>${formatCurrency(monthMetrics.totalMonthlySummary)}</strong></div>
        <div class="list-item__bottom"><span>Fixas</span><span>${formatCurrency(monthMetrics.totalFixed)}</span></div>
        <div class="list-item__bottom"><span>Vari\u00e1veis</span><span>${formatCurrency(monthMetrics.totalVariable)}</span></div>
        <div class="list-item__bottom"><span>Consumo médio</span><span>${formatNumber(monthMetrics.estimatedTotalFuelLiters)} L | ${formatCurrency(monthMetrics.estimatedTotalFuelLiters * monthMetrics.averageFuelPrice)}</span></div>
      </div>
      <div class="list-item">
        <div class="list-item__top"><strong>${ownerName}</strong><strong>${formatCurrency(monthMetrics.ownerMonthlyTotal)}</strong></div>
        ${buildSummaryDrilldownRow("Pagas no mês", formatCurrency(monthMetrics.ownerPaidShare), ownerPaidKey)}
        ${buildSummaryDrilldownRow("A pagar no mês", formatCurrency(monthMetrics.ownerOpenShare), ownerOpenKey)}
        ${buildSummaryDrilldownRow("Despesas vencidas", formatCurrency(monthMetrics.ownerOverdueShare), ownerOverdueKey)}
        ${buildSummaryDrilldownRow("Multas vencidas", formatCurrency(monthMetrics.ownerOverdueFineTotal), ownerOverdueFineKey)}
        ${buildSummaryDrilldownRow(monthMetrics.isOwnerOnlyVehicle ? "Variáveis do mês" : "Rateio do mês", formatCurrency(monthMetrics.felipeDue), ownerApportionmentKey)}
        <div class="list-item__bottom"><span>Abastecido pelo ${ownerName}</span><span>${formatCurrency(monthMetrics.felipeFuelPaid)}</span></div>
        <div class="list-item__bottom"><span>Consumo médio</span><span>${formatNumber(monthMetrics.estimatedFelipeFuelLiters)} L | ${formatCurrency(monthMetrics.estimatedFelipeFuelLiters * monthMetrics.averageFuelPrice)}</span></div>
      </div>
      <div class="list-item">
        <div class="list-item__top"><strong>${secondaryDriverName}</strong><strong>${formatCurrency(monthMetrics.secondaryMonthlyTotal)}</strong></div>
        ${buildSummaryDrilldownRow("Pagas no mês", formatCurrency(monthMetrics.secondaryPaidShare), secondaryPaidKey)}
        ${buildSummaryDrilldownRow("A pagar no mês", formatCurrency(monthMetrics.secondaryOpenShare), secondaryOpenKey)}
        ${buildSummaryDrilldownRow("Despesas vencidas", formatCurrency(monthMetrics.secondaryOverdueShare), secondaryOverdueKey)}
        ${buildSummaryDrilldownRow("Multas vencidas", formatCurrency(monthMetrics.secondaryOverdueFineTotal), secondaryOverdueFineKey)}
        ${buildSummaryDrilldownRow(monthMetrics.isOwnerOnlyVehicle ? "Sem rateio" : "Rateio do mês", formatCurrency(monthMetrics.evertonDue), secondaryApportionmentKey)}
        <div class="list-item__bottom"><span>Consumo médio</span><span>${formatNumber(monthMetrics.estimatedEvertonFuelLiters)} L | ${formatCurrency(monthMetrics.estimatedEvertonFuelValue)}</span></div>
      </div>
    `;
    const summaryDetails = {
      [ownerPaidKey]: monthMetrics.ownerPaidItems,
      [ownerOpenKey]: monthMetrics.ownerOpenItems,
      [ownerOverdueKey]: monthMetrics.ownerOverdueItems,
      [ownerOverdueFineKey]: monthMetrics.ownerOverdueFineItems,
      [ownerApportionmentKey]: monthMetrics.ownerApportionmentItems,
      [secondaryPaidKey]: monthMetrics.secondaryPaidItems,
      [secondaryOpenKey]: monthMetrics.secondaryOpenItems,
      [secondaryOverdueKey]: monthMetrics.secondaryOverdueItems,
      [secondaryOverdueFineKey]: monthMetrics.secondaryOverdueFineItems,
      [secondaryApportionmentKey]: monthMetrics.secondaryApportionmentItems
    };
    Object.entries(summaryDetails).forEach(([key, items]) => {
      const container = elements.monthlySummary.querySelector(`[data-summary-detail="${key}"]`);
      if (container) {
        container.innerHTML = renderSummaryDetailItems(items);
      }
    });

    const defaultVehicle = state.vehicles.find((vehicle) => vehicle.id === state.settings?.veiculo_padrao_id) || state.vehicles[0];
    if (!defaultVehicle) {
      elements.oilAlert.innerHTML = buildEmptyState("Cadastre um ve\u00edculo para acompanhar a manuten\u00e7\u00e3o.");
      return;
    }

    const currentKm = Number(defaultVehicle.km_atual || 0);
    const nextOilAt = Number(defaultVehicle.km_ultima_troca_oleo || 0) + Number(defaultVehicle.km_troca_oleo || 0);
    const oilRemaining = nextOilAt - currentKm;
    const nextBeltAt = Number(defaultVehicle.km_ultima_troca_correia_dentada || 0) + Number(defaultVehicle.km_troca_correia_dentada || 0);
    const beltRemaining = nextBeltAt - currentKm;

    elements.oilAlert.innerHTML = `
      <div class="list-item">
        <div class="list-item__top"><strong>${defaultVehicle.nome}</strong><span class="pill ${oilRemaining <= 500 ? "pill--danger" : ""}">${nextOilAt <= 0 ? "Sem controle" : oilRemaining <= 0 ? "\u00d3leo vencido" : `${formatNumber(oilRemaining)} km restantes`}</span></div>
        <div class="list-item__bottom"><span>KM atual</span><span>${formatNumber(currentKm)}</span></div>
        <div class="list-item__bottom"><span>Pr\u00f3xima troca de \u00f3leo</span><span>${nextOilAt > 0 ? formatNumber(nextOilAt) : "-"}</span></div>
      </div>
      <div class="list-item">
        <div class="list-item__top"><strong>Correia dentada</strong><span class="pill ${beltRemaining <= 1000 ? "pill--danger" : ""}">${nextBeltAt <= 0 ? "Sem controle" : beltRemaining <= 0 ? "Correia vencida" : `${formatNumber(beltRemaining)} km restantes`}</span></div>
        <div class="list-item__bottom"><span>\u00daltima troca</span><span>${formatDate(defaultVehicle.data_ultima_troca_correia_dentada)}</span></div>
        <div class="list-item__bottom"><span>Pr\u00f3xima troca prevista</span><span>${nextBeltAt > 0 ? formatNumber(nextBeltAt) : "-"}</span></div>
      </div>
    `;
  }

  function renderVehicles() {
    elements.vehicleList.innerHTML = state.vehicles.length
      ? state.vehicles.map((vehicle) => `
          <div class="list-item">
            <div class="list-item__top">
              <strong>${vehicle.nome}</strong>
              <span class="pill ${vehicle.ativo ? "pill--success" : "pill--danger"}">${vehicle.ativo ? "Ativo" : "Inativo"}</span>
            </div>
            <div class="list-item__bottom"><span>Tipo</span><span>${getVehicleTypeLabel(vehicle.tipo_veiculo)}</span></div>
            <div class="list-item__bottom"><span>Placa</span><span>${vehicle.placa}</span></div>
            <div class="list-item__bottom"><span>Renavam</span><span>${vehicle.renavam || "-"}</span></div>
            <div class="list-item__bottom"><span>KM atual</span><span>${formatNumber(vehicle.km_atual)}</span></div>
            <div class="list-item__bottom"><span>\u00daltima troca de \u00f3leo</span><span>${formatDate(vehicle.data_ultima_troca_oleo)}</span></div>
            <div class="list-item__bottom"><span>\u00daltima troca de correia</span><span>${formatDate(vehicle.data_ultima_troca_correia_dentada)}</span></div>
            <div class="list-item__bottom">
              <button class="button button--secondary" data-edit="vehicle" data-id="${vehicle.id}">Editar</button>
              <button class="button button--secondary" data-delete="vehicle" data-id="${vehicle.id}">Excluir</button>
            </div>
          </div>
        `).join("")
      : buildEmptyState("Nenhum ve\u00edculo cadastrado.");
  }
  function renderCategories() {
    elements.categoryList.innerHTML = state.categories.length
      ? state.categories.map((category) => `
          <div class="list-item">
            <div class="list-item__top">
              <strong>${category.nome}</strong>
              <span class="pill ${category.ativo ? "pill--success" : "pill--danger"}">${category.ativo ? "Ativo" : "Inativo"}</span>
            </div>
            <div class="list-item__bottom">
              <button class="button button--secondary" data-edit="category" data-id="${category.id}">Editar</button>
              <button class="button button--secondary" data-delete="category" data-id="${category.id}">Excluir</button>
            </div>
          </div>
        `).join("")
      : buildEmptyState("Nenhuma categoria cadastrada.");
  }
  function renderExpenseModels() {
    elements.expenseModelList.innerHTML = state.expenseModels.length
      ? state.expenseModels.map((model) => `
          <div class="list-item">
            <div class="list-item__top">
              <strong>${model.descricao}</strong>
              <span class="pill">${model.tipo_despesa}</span>
            </div>
            <div class="list-item__bottom"><span>Categoria</span><span>${model.categorias_despesa?.nome || "-"}</span></div>
            <div class="list-item__bottom"><span>Recorr\u00eancia</span><span>${model.tipo_recorrencia.replaceAll("_", " ")}</span></div>
            <div class="list-item__bottom">
              <button class="button button--secondary" data-edit="expenseModel" data-id="${model.id}">Editar</button>
              <button class="button button--secondary" data-delete="expenseModel" data-id="${model.id}">Excluir</button>
            </div>
          </div>
        `).join("")
      : buildEmptyState("Nenhum modelo de despesa cadastrado.");
  }

  function renderMaintenances() {
    elements.maintenanceList.innerHTML = state.maintenances.length
      ? state.maintenances.map((maintenance) => `
          <div class="list-item">
            <div class="list-item__top">
              <strong>${maintenance.veiculos?.nome || "-"}</strong>
              <span class="pill ${maintenance.resolvido ? "pill--success" : "pill--danger"}">${maintenance.resolvido ? "Resolvido" : "Pendente"}</span>
            </div>
            <div class="list-item__bottom"><span>Data</span><span>${formatDate(maintenance.data_manutencao)}</span></div>
            <div class="list-item__bottom"><span>Problema</span><span>${maintenance.problema || "-"}</span></div>
            <div class="list-item__bottom"><span>An\u00e1lise</span><span>${maintenance.analise_mecanico || "-"}</span></div>
            <div class="list-item__bottom"><span>Pe\u00e7a</span><span>${maintenance.peca_troca || "-"}</span></div>
            <div class="list-item__bottom"><span>Servi\u00e7o</span><span>${maintenance.servico || "-"}</span></div>
            <div class="list-item__bottom">
              <button class="button button--secondary" data-edit="maintenance" data-id="${maintenance.id}">Editar</button>
              <button class="button button--secondary" data-delete="maintenance" data-id="${maintenance.id}">Excluir</button>
            </div>
          </div>
        `).join("")
      : buildEmptyState("Nenhuma manuten\u00e7\u00e3o registrada.");
  }

  function renderFines() {
    elements.fineList.innerHTML = state.fines.length
      ? state.fines.map((fine) => `
          <div class="list-item">
            <div class="list-item__top">
              <strong>${fine.veiculos?.nome || "-"}</strong>
              <strong>${formatCurrency(fine.valor)}</strong>
            </div>
            <div class="list-item__bottom"><span>Data da multa</span><span>${formatDate(fine.data_multa)}</span></div>
            <div class="list-item__bottom"><span>Condutor</span><span>${getUserDisplayName(fine.condutor)}</span></div>
            <div class="list-item__bottom"><span>Local</span><span>${fine.local}</span></div>
            <div class="list-item__bottom"><span>Vencimento</span><span>${formatDate(fine.vencimento)}</span></div>
            <div class="list-item__bottom">
              <button class="button button--secondary" data-edit="fine" data-id="${fine.id}">Editar</button>
              <button class="button button--secondary" data-delete="fine" data-id="${fine.id}">Excluir</button>
            </div>
          </div>
        `).join("")
      : buildEmptyState("Nenhuma multa registrada.");
  }

  function renderFinancial() {
    const financialRange = getDateRange(state.financialRange);
    const financialExpenses = state.expenses.filter((expense) => isInsideRange(expense.data_despesa, financialRange));

    elements.expenseList.innerHTML = financialExpenses.length
      ? financialExpenses.map((expense) => `
          <div class="list-item">
            <div class="list-item__top">
              <strong>${expense.descricao}</strong>
              <strong>${formatCurrency(expense.valor)}</strong>
            </div>
            <div class="list-item__bottom"><span>${expense.veiculos?.nome || "-"}</span><span>${formatDate(expense.data_despesa)}</span></div>
            <div class="list-item__bottom"><span>${expense.categorias_despesa?.nome || expense.categoria || "-"}</span><span class="pill">${expense.tipo_despesa}</span></div>
            <div class="list-item__bottom">
              ${canGenerateInstallments(expense) ? `<button class="button button--secondary" data-generate-installments="${expense.id}">Gerar parcelas</button>` : ""}
              <button class="button button--secondary" data-edit="expense" data-id="${expense.id}">Editar</button>
              <button class="button button--secondary" data-delete="expense" data-id="${expense.id}">Excluir</button>
            </div>
          </div>
        `).join("")
      : buildEmptyState("Nenhuma despesa no período.");

    const payablesFilters = getPayablesFilters();
    const payables = [...financialExpenses]
      .filter((expense) => {
        const referenceDate = getPayablesReferenceDate(expense);
        if (payablesFilters.startDate || payablesFilters.endDate) {
          if (!referenceDate) return false;
          if (!isInsideRange(referenceDate, getDateRange(payablesFilters))) return false;
        }
        if (payablesFilters.categoryId && expense.categoria_id !== payablesFilters.categoryId) return false;
        if (payablesFilters.expenseModelId && expense.modelo_despesa_id !== payablesFilters.expenseModelId) return false;
        if (payablesFilters.status === "PAGO" && !expense.pago) return false;
        if (payablesFilters.status === "ABERTO" && expense.pago) return false;
        return true;
      })
      .sort((a, b) => new Date(getPayablesReferenceDate(a) || 0) - new Date(getPayablesReferenceDate(b) || 0));

    elements.payablesList.innerHTML = payables.length
      ? `
        <div class="table-wrapper">
          <table class="data-table">
            <thead>
              <tr>
                <th>Data</th>
                <th>Nome</th>
                <th>Vencimento</th>
                <th>Valor</th>
                <th>Categoria</th>
                <th>Modelo</th>
                <th>Parcela</th>
                <th>Status</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              ${payables.map((expense) => `
                <tr>
                  <td>${formatDate(expense.data_despesa)}</td>
                  <td>${expense.descricao}</td>
                  <td>${formatDate(expense.vencimento)}</td>
                  <td>${formatCurrency(expense.valor)}</td>
                  <td>${expense.categorias_despesa?.nome || expense.categoria || "-"}</td>
                  <td>${expense.modelos_despesa?.descricao || "-"}</td>
                  <td>${formatInstallmentLabel(expense)}</td>
                  <td><span class="pill ${expense.pago ? "pill--success" : "pill--danger"}">${getExpenseStatusLabel(expense)}</span></td>
                  <td>${canGenerateInstallments(expense) ? `<button class="button button--secondary" data-generate-installments="${expense.id}">Gerar parcelas</button>` : "-"}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      `
      : buildEmptyState("Nenhuma conta encontrada com os filtros informados.");
  }

  function renderUsages() {
    const openUses = state.usages.filter((usage) => usage.usuario_uso === "FELIPE" && usage.status === "ABERTO");
    const usageOptions = openUses.length
      ? openUses.map((usage) => `<option value="${usage.id}">${usage.veiculos?.nome || "-"} - ${formatDateTime(usage.data_inicio)}</option>`).join("")
      : `<option value="">Nenhum uso aberto</option>`;

    document.getElementById("openUseSelect").innerHTML = usageOptions;

    elements.usageList.innerHTML = state.usages.length
      ? state.usages.slice(0, 12).map((usage) => `
          <div class="list-item">
            <div class="list-item__top">
              <strong>${getUserDisplayName(usage.usuario_uso)}</strong>
              <span class="pill ${usage.inferido ? "" : "pill--success"}">${usage.inferido ? "Inferido" : usage.status}</span>
            </div>
            <div class="list-item__bottom"><span>Ve\u00edculo</span><span>${usage.veiculos?.nome || "-"}</span></div>
            <div class="list-item__bottom"><span>In\u00edcio</span><span>${formatDateTime(usage.data_inicio)}</span></div>
            <div class="list-item__bottom"><span>Fim</span><span>${formatDateTime(usage.data_fim)}</span></div>
          </div>
        `).join("")
      : buildEmptyState("Nenhum uso registrado.");
  }
  function renderReports() {
    const metrics = getMetrics(state.reportRange);
    const ownerName = getOwnerName();
    const secondaryDriverName = getSecondaryDriverName();
    const felipePercent = Number(metrics.felipeSharePercent || 0) * 100;
    const evertonPercent = Number(metrics.evertonSharePercent || 0) * 100;

    elements.reportCards.innerHTML = [
      buildCard(`KM ${ownerName}`, formatNumber(metrics.kmFelipe), "Uso registrado do propriet\u00e1rio"),
      buildCard(`KM ${secondaryDriverName}`, formatNumber(metrics.kmEverton), "Uso inferido ou lan\u00e7ado"),
      buildCard("Fixas", formatCurrency(metrics.totalFixed), `Assumidas pelo ${ownerName}`),
      buildCard("Vari\u00e1veis", formatCurrency(metrics.totalVariable), metrics.isOwnerOnlyVehicle ? `Responsabilidade do ${ownerName}` : metrics.hasMixedVehicles ? "Carro rateado; moto Felipe" : "Base do rateio")
    ].join("");

    elements.apportionmentSummary.innerHTML = `
      <div class="list-item">
        <div class="list-item__top"><strong>${metrics.isOwnerOnlyVehicle ? "Despesas do per\u00edodo" : metrics.hasMixedVehicles ? "Rateio + moto" : "Rateio do per\u00edodo"}</strong><strong>${formatCurrency(metrics.totalVariable)}</strong></div>
        <div class="list-item__bottom"><span>Percentual ${ownerName}</span><span>${felipePercent.toFixed(2)}%</span></div>
        <div class="list-item__bottom"><span>Percentual ${secondaryDriverName}</span><span>${evertonPercent.toFixed(2)}%</span></div>
        <div class="list-item__bottom"><span>Total ${ownerName}</span><span>${formatCurrency(metrics.felipeDue)}</span></div>
        <div class="list-item__bottom"><span>Total ${secondaryDriverName}</span><span>${formatCurrency(metrics.evertonDue)}</span></div>
      </div>
    `;

    const fuelExpenses = getFuelExpenses(metrics.expenses);
    const fuelValue = fuelExpenses.reduce((acc, item) => acc + Number(item.valor || 0), 0);
    const defaultVehicle = state.vehicles.find((vehicle) => vehicle.id === state.settings?.veiculo_padrao_id) || state.vehicles[0];

    elements.consumptionSummary.innerHTML = `
      <div class="list-item">
        <div class="list-item__top"><strong>Abastecimento</strong><strong>${formatCurrency(fuelValue)}</strong></div>
        <div class="list-item__bottom"><span>KM do per\u00edodo</span><span>${formatNumber(metrics.kmTotal)}</span></div>
        <div class="list-item__bottom"><span>Consumo em litros</span><span>${formatNumber(metrics.estimatedTotalFuelLiters)} L</span></div>
        <div class="list-item__bottom"><span>Consumo em valor</span><span>${formatCurrency(metrics.estimatedTotalFuelValue)}</span></div>
        <div class="list-item__bottom"><span>\u00daltimo pre\u00e7o por litro</span><span>${metrics.latestFuelPrice ? `${formatCurrency(metrics.latestFuelPrice)}/L` : "-"}</span></div>
        <div class="list-item__bottom"><span>Consumo m\u00e9dio cadastrado</span><span>${formatNumber(defaultVehicle?.consumo_medio_km_l || 0)} km/l</span></div>
      </div>
    `;

    elements.usageReportList.innerHTML = metrics.usages.length
      ? metrics.usages.map((usage) => `
          <div class="list-item">
            <div class="list-item__top"><strong>${getUserDisplayName(usage.usuario_uso)}</strong><strong>${formatNumber(usage.km_rodado)} km</strong></div>
            <div class="list-item__bottom"><span>Ve\u00edculo</span><span>${usage.veiculos?.nome || "-"}</span></div>
            <div class="list-item__bottom"><span>${formatDateTime(usage.data_inicio)}</span><span>${formatDateTime(usage.data_fim)}</span></div>
          </div>
        `).join("")
      : buildEmptyState("Sem registros de uso para o per\u00edodo.");

    elements.expenseReportList.innerHTML = metrics.expenses.length
      ? metrics.expenses.map((expense) => `
          <div class="list-item">
            <div class="list-item__top"><strong>${expense.descricao}</strong><strong>${formatCurrency(expense.valor)}</strong></div>
            <div class="list-item__bottom"><span>Ve\u00edculo</span><span>${expense.veiculos?.nome || "-"}</span></div>
            <div class="list-item__bottom"><span>${expense.tipo_despesa}</span><span>${formatDate(expense.data_despesa)}</span></div>
          </div>
        `).join("")
      : buildEmptyState("Sem despesas para o per\u00edodo.");

    const fineRange = getDateRange(state.reportRange);
    const reportFines = state.fines.filter((fine) => isInsideRange(fine.data_multa, fineRange) && matchesVehicleType(fine, state.reportRange?.vehicleType ?? "CARRO"));
    elements.fineReportList.innerHTML = reportFines.length
      ? reportFines.map((fine) => `
          <div class="list-item">
            <div class="list-item__top"><strong>${fine.veiculos?.nome || "-"}</strong><strong>${formatCurrency(fine.valor)}</strong></div>
            <div class="list-item__bottom"><span>Data</span><span>${formatDate(fine.data_multa)}</span></div>
            <div class="list-item__bottom"><span>Local</span><span>${fine.local}</span></div>
            <div class="list-item__bottom"><span>Condutor</span><span>${getUserDisplayName(fine.condutor)}</span></div>
            <div class="list-item__bottom"><span>Vencimento</span><span>${formatDate(fine.vencimento)}</span></div>
          </div>
        `).join("")
      : buildEmptyState("Sem multas no período.");
  }

  function renderSettings() {
    const settings = state.settings || {};
    const owner = settings.nome_proprietario || "Felipe";
    document.getElementById("settingsAppName").value = settings.nome_app || "Carro Compartilhado";
    document.getElementById("settingsOwnerName").value = settings.nome_proprietario || "Felipe";
    document.getElementById("settingsSecondaryDriver").value = settings.nome_segundo_condutor || "Everton";
    document.getElementById("appTitle").textContent = settings.nome_app || "Carro Compartilhado";
    document.getElementById("sidebarOwner").textContent = `Propriet\u00e1rio: ${owner}`;
  }

  function renderSelects() {
    const payablesCategoryValue = document.getElementById("payablesCategoryFilter")?.value || "";
    const payablesExpenseModelValue = document.getElementById("payablesExpenseModelFilter")?.value || "";
    setSelectOptions("expenseModelCategory", state.categories.filter((item) => item.ativo), {
      placeholder: "Selecione",
      label: (item) => item.nome
    });
    setSelectOptions("expenseCategory", state.categories.filter((item) => item.ativo), {
      placeholder: "Selecione",
      label: (item) => item.nome
    });
    setSelectOptions("expenseModel", state.expenseModels, {
      placeholder: "Opcional",
      label: (item) => item.descricao
    });
    setSelectOptions("expenseVehicle", state.vehicles.filter((item) => item.ativo), {
      placeholder: "Selecione",
      label: (item) => item.nome
    });
    setSelectOptions("useVehicleStart", state.vehicles.filter((item) => item.ativo), {
      placeholder: "Selecione",
      label: (item) => item.nome
    });
    setSelectOptions("fuelVehicle", state.vehicles.filter((item) => item.ativo), {
      placeholder: "Selecione",
      label: (item) => item.nome
    });
    setSelectOptions("maintenanceVehicle", state.vehicles.filter((item) => item.ativo), {
      placeholder: "Selecione",
      label: (item) => item.nome
    });
    setSelectOptions("fineVehicle", state.vehicles.filter((item) => item.ativo), {
      placeholder: "Selecione",
      label: (item) => item.nome
    });
    setSelectOptions("settingsDefaultVehicle", state.vehicles, {
      placeholder: "Selecione",
      label: (item) => item.nome
    });
    setSelectOptions("payablesCategoryFilter", state.categories, {
      placeholder: "Todas",
      label: (item) => item.nome
    });
    setSelectOptions("payablesExpenseModelFilter", state.expenseModels, {
      placeholder: "Todos",
      label: (item) => item.descricao
    });
    if (document.getElementById("payablesCategoryFilter")) {
      document.getElementById("payablesCategoryFilter").value = payablesCategoryValue;
    }
    if (document.getElementById("payablesExpenseModelFilter")) {
      document.getElementById("payablesExpenseModelFilter").value = payablesExpenseModelValue;
    }
    const fineDriver = document.getElementById("fineDriver");
    if (fineDriver) {
      const currentValue = fineDriver.value || "FELIPE";
      fineDriver.innerHTML = `
        <option value="FELIPE">${getOwnerName()}</option>
        <option value="EVERTON">${getSecondaryDriverName()}</option>
      `;
      fineDriver.value = currentValue;
    }
    if (state.settings?.veiculo_padrao_id) {
      document.getElementById("settingsDefaultVehicle").value = state.settings.veiculo_padrao_id;
    }
  }

  function renderAll() {
    renderSelects();
    renderSettings();
    renderVehicles();
    renderCategories();
    renderExpenseModels();
    renderMaintenances();
    renderFines();
    renderFinancial();
    renderUsages();
    renderDashboard();
    renderReports();
  }

  function toggleSidebar(force) {
    const shouldOpen = typeof force === "boolean" ? force : !elements.sidebar.classList.contains("is-open");
    elements.sidebar.classList.toggle("is-open", shouldOpen);
    elements.backdrop.classList.toggle("is-open", shouldOpen);
  }

  function toggleAuth(isAuthenticated) {
    elements.authSection.classList.toggle("is-visible", !isAuthenticated);
    elements.appContent.classList.toggle("hidden", !isAuthenticated);
    elements.connectionBadge.textContent = isAuthenticated ? "Conectado" : "Desconectado";
    if (isAuthenticated) {
      renderAll();
    }
  }

  function switchView(view) {
    state.currentView = view;
    document.querySelectorAll(".nav__item").forEach((item) => item.classList.toggle("is-active", item.dataset.view === view));
    document.querySelectorAll(".view").forEach((section) => section.classList.toggle("is-active", section.id === `view-${view}`));
    elements.viewTitle.textContent = document.querySelector(`.nav__item[data-view="${view}"]`)?.textContent || "Dashboard";
    elements.backToDashboard?.classList.toggle("hidden", view === "dashboard");
    toggleSidebar(false);
  }

  function bindNavigation() {
    elements.openSidebar.addEventListener("click", () => toggleSidebar(true));
    elements.closeSidebar.addEventListener("click", () => toggleSidebar(false));
    elements.backdrop.addEventListener("click", () => toggleSidebar(false));

    document.querySelectorAll(".nav__item").forEach((button) => {
      button.addEventListener("click", () => switchView(button.dataset.view));
    });

    elements.backToDashboard?.addEventListener("click", () => switchView("dashboard"));

    document.getElementById("dashboardUsageShortcut")?.addEventListener("click", () => switchView("uso"));
    document.getElementById("dashboardMaintenanceShortcut")?.addEventListener("click", () => {
      switchView("manutencao");
      document.getElementById("maintenanceDate").value = new Date().toISOString().slice(0, 10);
    });
    document.getElementById("dashboardFuelShortcut")?.addEventListener("click", () => {
      elements.fuelQuickPanel.classList.toggle("hidden");
      if (!elements.fuelQuickPanel.classList.contains("hidden")) {
        document.getElementById("fuelDate").value = new Date().toISOString().slice(0, 10);
      }
    });
    document.getElementById("closeFuelPanel")?.addEventListener("click", () => {
      elements.fuelQuickPanel.classList.add("hidden");
    });

    const updateFuelPricePerLiter = () => {
      const total = Number(document.getElementById("fuelValue")?.value || 0);
      const liters = Number(document.getElementById("fuelLiters")?.value || 0);
      document.getElementById("fuelPricePerLiter").value = liters > 0 ? (total / liters).toFixed(3) : "";
    };
    document.getElementById("fuelValue")?.addEventListener("input", updateFuelPricePerLiter);
    document.getElementById("fuelLiters")?.addEventListener("input", updateFuelPricePerLiter);

    document.querySelectorAll(".tab").forEach((button) => {
      if (!button.dataset.cadastroTab) return;
      button.addEventListener("click", () => {
        document.querySelectorAll(".cadastro-tabs .tab").forEach((tab) => tab.classList.toggle("is-active", tab === button));
        document.querySelectorAll(".cadastro-tab").forEach((panel) => panel.classList.toggle("is-active", panel.id === `tab-${button.dataset.cadastroTab}`));
      });
    });

    document.querySelectorAll(".finance-tab").forEach((button) => {
      button.addEventListener("click", () => {
        document.querySelectorAll(".finance-tab").forEach((tab) => tab.classList.toggle("is-active", tab === button));
        document.querySelectorAll(".financial-tab-panel").forEach((panel) => panel.classList.toggle("is-active", panel.id === `financial-tab-${button.dataset.financialTab}`));
      });
    });
  }

  function getFormPayload(formId) {
    switch (formId) {
      case "vehicleForm":
        return {
          id: document.getElementById("vehicleId").value || null,
          nome: document.getElementById("vehicleName").value.trim(),
          tipo_veiculo: document.getElementById("vehicleType").value,
          placa: document.getElementById("vehiclePlate").value.trim().toUpperCase(),
          renavam: document.getElementById("vehicleRenavam").value.trim() || null,
          km_atual: Number(document.getElementById("vehicleKmAtual").value),
          km_troca_oleo: Number(document.getElementById("vehicleKmTrocaOleo").value || 0),
          km_ultima_troca_oleo: Number(document.getElementById("vehicleKmUltimaTroca").value || 0),
          data_ultima_troca_oleo: document.getElementById("vehicleDateUltimaTrocaOleo").value || null,
          km_troca_correia_dentada: Number(document.getElementById("vehicleKmTrocaCorreia").value || 0),
          km_ultima_troca_correia_dentada: Number(document.getElementById("vehicleKmUltimaTrocaCorreia").value || 0),
          data_ultima_troca_correia_dentada: document.getElementById("vehicleDateUltimaTrocaCorreia").value || null,
          periodo_proxima_troca_correia_meses: Number(document.getElementById("vehiclePeriodoTrocaCorreiaMeses").value || 0),
          consumo_medio_km_l: Number(document.getElementById("vehicleConsumo").value || 0),
          ativo: document.getElementById("vehicleActive").checked
        };
      case "categoryForm":
        return {
          id: document.getElementById("categoryId").value || null,
          nome: document.getElementById("categoryName").value.trim(),
          ativo: document.getElementById("categoryActive").checked
        };
      case "expenseModelForm":
        return {
          id: document.getElementById("expenseModelId").value || null,
          descricao: document.getElementById("expenseModelDescription").value.trim(),
          categoria_id: document.getElementById("expenseModelCategory").value,
          tipo_despesa: document.getElementById("expenseModelType").value,
          recorrente: document.getElementById("expenseModelRecurring").value === "true",
          observacao: document.getElementById("expenseModelObservation").value.trim(),
          tipo_recorrencia: document.getElementById("expenseModelRecurrenceType").value,
          dia_recorrencia: Number(document.getElementById("expenseModelRecurrenceDay").value || 0) || null,
          quantidade_parcelas: Number(document.getElementById("expenseModelInstallments").value || 0) || null
        };
      case "expenseForm":
        return {
          id: document.getElementById("expenseId").value || null,
          veiculo_id: document.getElementById("expenseVehicle").value,
          modelo_despesa_id: document.getElementById("expenseModel").value || null,
          descricao: document.getElementById("expenseDescription").value.trim(),
          categoria_id: document.getElementById("expenseCategory").value,
          categoria: state.categories.find((item) => item.id === document.getElementById("expenseCategory").value)?.nome || "",
          tipo_despesa: document.getElementById("expenseType").value,
          valor: Number(document.getElementById("expenseValue").value),
          data_despesa: document.getElementById("expenseDate").value,
          vencimento: document.getElementById("expenseDueDate").value || null,
          pago: document.getElementById("expensePaid").value === "true",
          observacao: document.getElementById("expenseObservation").value.trim(),
          forma_pagamento: document.getElementById("expensePaymentMethod").value,
          cartao_titular: document.getElementById("expenseCardHolder").value.trim() || null,
          responsavel_pagamento: document.getElementById("expenseResponsible").value || "FELIPE",
          recorrente: document.getElementById("expenseRecurring").value === "true",
          tipo_recorrencia: document.getElementById("expenseRecurrenceType").value,
          dia_recorrencia: Number(document.getElementById("expenseRecurrenceDay").value || 0) || null,
          quantidade_parcelas: Number(document.getElementById("expenseInstallments").value || 0) || null,
          parcela_atual: Number(document.getElementById("expenseCurrentInstallment").value || 0) || null
        };
      case "settingsForm":
        return {
          nome_app: document.getElementById("settingsAppName").value.trim(),
          nome_proprietario: document.getElementById("settingsOwnerName").value.trim(),
          nome_segundo_condutor: document.getElementById("settingsSecondaryDriver").value.trim(),
          veiculo_padrao_id: document.getElementById("settingsDefaultVehicle").value || null
        };
      case "fineForm":
        return {
          id: document.getElementById("fineId").value || null,
          veiculo_id: document.getElementById("fineVehicle").value,
          valor: Number(document.getElementById("fineAmount").value),
          data_multa: document.getElementById("fineDate").value,
          local: document.getElementById("fineLocation").value.trim(),
          condutor: document.getElementById("fineDriver").value,
          vencimento: document.getElementById("fineDueDate").value,
          observacao: document.getElementById("fineObservation").value.trim() || null
        };
      case "maintenanceForm":
        return {
          id: document.getElementById("maintenanceId").value || null,
          veiculo_id: document.getElementById("maintenanceVehicle").value,
          data_manutencao: document.getElementById("maintenanceDate").value,
          problema: document.getElementById("maintenanceProblem").value.trim(),
          analise_mecanico: document.getElementById("maintenanceAnalysis").value.trim(),
          peca_troca: document.getElementById("maintenancePart").value.trim() || null,
          servico: document.getElementById("maintenanceService").value.trim() || null,
          enviar_financeiro: document.getElementById("maintenanceSendToFinancial").value === "true",
          resolvido: document.getElementById("maintenanceResolved").checked,
          observacao: document.getElementById("maintenanceObservation").value.trim() || null
        };
      case "fuelForm":
        const fuelValue = Number(document.getElementById("fuelValue").value);
        const fuelLiters = Number(document.getElementById("fuelLiters").value);
        return {
          veiculo_id: document.getElementById("fuelVehicle").value,
          descricao: "Abastecimento Felipe",
          categoria_id: state.categories.find((item) => item.nome.toLowerCase() === "abastecimento")?.id || null,
          categoria: "Abastecimento",
          tipo_despesa: "VARIAVEL",
          valor: fuelValue,
          litros_abastecidos: fuelLiters || null,
          tipo_combustivel: document.getElementById("fuelType").value,
          valor_litro: fuelLiters > 0 ? Number((fuelValue / fuelLiters).toFixed(3)) : null,
          data_despesa: document.getElementById("fuelDate").value,
          vencimento: document.getElementById("fuelDate").value,
          pago: true,
          observacao: document.getElementById("fuelObservation").value.trim(),
          forma_pagamento: document.getElementById("fuelPaymentMethod").value,
          cartao_titular: document.getElementById("fuelCardHolder").value.trim() || null,
          recorrente: false,
          tipo_recorrencia: "SEM_RECORRENCIA",
          dia_recorrencia: null,
          quantidade_parcelas: null,
          parcela_atual: null,
          responsavel_pagamento: "FELIPE"
        };
      case "startUseForm":
        return {
          veiculo_id: document.getElementById("useVehicleStart").value,
          km_inicial: Number(document.getElementById("useKmStart").value),
          observacao: document.getElementById("useObservationStart").value.trim()
        };
      case "finishUseForm":
        return {
          uso_id: document.getElementById("openUseSelect").value,
          km_final: Number(document.getElementById("useKmEnd").value),
          observacao: document.getElementById("useObservationEnd").value.trim()
        };
      default:
        return {};
    }
  }

  function resetForm(formId) {
    document.getElementById(formId).reset();
    if (formId === "vehicleForm") document.getElementById("vehicleId").value = "";
    if (formId === "categoryForm") document.getElementById("categoryId").value = "";
    if (formId === "expenseModelForm") document.getElementById("expenseModelId").value = "";
    if (formId === "expenseForm") document.getElementById("expenseId").value = "";
    if (formId === "expenseForm") document.getElementById("expenseResponsible").value = "FELIPE";
    if (formId === "fineForm") document.getElementById("fineId").value = "";
    if (formId === "maintenanceForm") {
      document.getElementById("maintenanceId").value = "";
      document.getElementById("maintenanceSendToFinancial").value = "true";
      document.getElementById("maintenanceResolved").checked = true;
    }
    if (formId === "fuelForm") elements.fuelQuickPanel.classList.add("hidden");
    renderSettings();
    renderSelects();
  }

  function populateForm(entity, id) {
    const map = {
      vehicle: state.vehicles.find((item) => item.id === id),
      category: state.categories.find((item) => item.id === id),
      expenseModel: state.expenseModels.find((item) => item.id === id),
      expense: state.expenses.find((item) => item.id === id),
      fine: state.fines.find((item) => item.id === id),
      maintenance: state.maintenances.find((item) => item.id === id)
    };
    const record = map[entity];
    if (!record) return;

    switch (entity) {
      case "vehicle":
        switchView("cadastro");
        document.querySelector('[data-cadastro-tab="veiculos"]').click();
        document.getElementById("vehicleId").value = record.id;
        document.getElementById("vehicleName").value = record.nome;
        document.getElementById("vehicleType").value = record.tipo_veiculo || "CARRO";
        document.getElementById("vehiclePlate").value = record.placa;
        document.getElementById("vehicleRenavam").value = record.renavam || "";
        document.getElementById("vehicleKmAtual").value = record.km_atual;
        document.getElementById("vehicleKmTrocaOleo").value = record.km_troca_oleo || "";
        document.getElementById("vehicleKmUltimaTroca").value = record.km_ultima_troca_oleo || "";
        document.getElementById("vehicleDateUltimaTrocaOleo").value = record.data_ultima_troca_oleo || "";
        document.getElementById("vehicleKmTrocaCorreia").value = record.km_troca_correia_dentada || "";
        document.getElementById("vehicleKmUltimaTrocaCorreia").value = record.km_ultima_troca_correia_dentada || "";
        document.getElementById("vehicleDateUltimaTrocaCorreia").value = record.data_ultima_troca_correia_dentada || "";
        document.getElementById("vehiclePeriodoTrocaCorreiaMeses").value = record.periodo_proxima_troca_correia_meses || "";
        document.getElementById("vehicleConsumo").value = record.consumo_medio_km_l || "";
        document.getElementById("vehicleActive").checked = record.ativo;
        break;
      case "category":
        switchView("cadastro");
        document.querySelector('[data-cadastro-tab="categorias"]').click();
        document.getElementById("categoryId").value = record.id;
        document.getElementById("categoryName").value = record.nome;
        document.getElementById("categoryActive").checked = record.ativo;
        break;
      case "expenseModel":
        switchView("cadastro");
        document.querySelector('[data-cadastro-tab="modelos"]').click();
        document.getElementById("expenseModelId").value = record.id;
        document.getElementById("expenseModelDescription").value = record.descricao;
        document.getElementById("expenseModelCategory").value = record.categoria_id || "";
        document.getElementById("expenseModelType").value = record.tipo_despesa;
        document.getElementById("expenseModelRecurring").value = String(record.recorrente);
        document.getElementById("expenseModelRecurrenceType").value = record.tipo_recorrencia;
        document.getElementById("expenseModelRecurrenceDay").value = record.dia_recorrencia || "";
        document.getElementById("expenseModelInstallments").value = record.quantidade_parcelas || "";
        document.getElementById("expenseModelObservation").value = record.observacao || "";
        break;
      case "expense":
        switchView("financeiro");
        showFinancialTab("lancamentos");
        document.getElementById("expenseId").value = record.id;
        document.getElementById("expenseVehicle").value = record.veiculo_id || "";
        document.getElementById("expenseModel").value = record.modelo_despesa_id || "";
        document.getElementById("expenseDescription").value = record.descricao;
        document.getElementById("expenseCategory").value = record.categoria_id || "";
        document.getElementById("expenseType").value = record.tipo_despesa;
        document.getElementById("expenseValue").value = record.valor;
        document.getElementById("expenseDate").value = record.data_despesa;
        document.getElementById("expenseDueDate").value = record.vencimento || "";
        document.getElementById("expensePaid").value = String(record.pago);
        document.getElementById("expensePaymentMethod").value = record.forma_pagamento;
        document.getElementById("expenseCardHolder").value = record.cartao_titular || "";
        document.getElementById("expenseResponsible").value = record.responsavel_pagamento || "FELIPE";
        document.getElementById("expenseRecurring").value = String(record.recorrente);
        document.getElementById("expenseRecurrenceType").value = record.tipo_recorrencia;
        document.getElementById("expenseRecurrenceDay").value = record.dia_recorrencia || "";
        document.getElementById("expenseInstallments").value = record.quantidade_parcelas || "";
        document.getElementById("expenseCurrentInstallment").value = record.parcela_atual || "";
        document.getElementById("expenseObservation").value = record.observacao || "";
        break;
      case "maintenance":
        switchView("manutencao");
        document.getElementById("maintenanceId").value = record.id;
        document.getElementById("maintenanceVehicle").value = record.veiculo_id || "";
        document.getElementById("maintenanceDate").value = record.data_manutencao || "";
        document.getElementById("maintenanceProblem").value = record.problema || "";
        document.getElementById("maintenanceAnalysis").value = record.analise_mecanico || "";
        document.getElementById("maintenancePart").value = record.peca_troca || "";
        document.getElementById("maintenanceService").value = record.servico || "";
        document.getElementById("maintenanceSendToFinancial").value = String(Boolean(record.enviar_financeiro));
        document.getElementById("maintenanceResolved").checked = Boolean(record.resolvido);
        document.getElementById("maintenanceObservation").value = record.observacao || "";
        break;
      case "fine":
        switchView("multas");
        document.getElementById("fineId").value = record.id;
        document.getElementById("fineVehicle").value = record.veiculo_id || "";
        document.getElementById("fineAmount").value = record.valor;
        document.getElementById("fineDate").value = record.data_multa || "";
        document.getElementById("fineLocation").value = record.local || "";
        document.getElementById("fineDriver").value = record.condutor || "FELIPE";
        document.getElementById("fineDueDate").value = record.vencimento || "";
        document.getElementById("fineObservation").value = record.observacao || "";
        break;
      default:
        break;
    }
  }

  function notify(message, type = "success") {
    const toast = document.createElement("div");
    toast.className = `toast toast--${type}`;
    toast.textContent = message;
    elements.toastContainer.appendChild(toast);
    setTimeout(() => toast.remove(), 3500);
  }

  function prepareMaintenanceExpense(maintenance) {
    if (!maintenance?.enviar_financeiro) return;
    const maintenanceCategory = state.categories.find((item) => item.nome?.toLowerCase().includes("manuten"));
    switchView("financeiro");
    showFinancialTab("lancamentos");
    document.getElementById("expenseVehicle").value = maintenance.veiculo_id || "";
    document.getElementById("expenseModel").value = "";
    document.getElementById("expenseCategory").value = maintenanceCategory?.id || "";
    document.getElementById("expenseDescription").value = [maintenance.peca_troca, maintenance.servico].filter(Boolean).join(" / ") || `Manutenção em ${formatDate(maintenance.data_manutencao)}`;
    document.getElementById("expenseObservation").value = [
      `Problema: ${maintenance.problema || "-"}`,
      `Análise: ${maintenance.analise_mecanico || "-"}`,
      maintenance.peca_troca ? `Peça: ${maintenance.peca_troca}` : "",
      maintenance.servico ? `Serviço: ${maintenance.servico}` : "",
      maintenance.observacao ? `Observação: ${maintenance.observacao}` : ""
    ].filter(Boolean).join("\n");
    document.getElementById("expenseDate").value = maintenance.data_manutencao || new Date().toISOString().slice(0, 10);
    document.getElementById("expenseDueDate").value = maintenance.data_manutencao || "";
    document.getElementById("expensePaid").value = "false";
    document.getElementById("expenseResponsible").value = "FELIPE";
    document.getElementById("expenseType").value = "VARIAVEL";
    document.getElementById("expenseValue").focus();
  }

  function prepareFineExpense(fine) {
    const fineCategory = state.categories.find((item) => item.nome?.toLowerCase().includes("multa"));
    switchView("financeiro");
    showFinancialTab("lancamentos");
    document.getElementById("expenseVehicle").value = fine.veiculo_id || "";
    document.getElementById("expenseModel").value = "";
    document.getElementById("expenseCategory").value = fineCategory?.id || "";
    document.getElementById("expenseDescription").value = `Multa - ${fine.local}`;
    document.getElementById("expenseType").value = "VARIAVEL";
    document.getElementById("expenseValue").value = fine.valor || "";
    document.getElementById("expenseDate").value = fine.data_multa || new Date().toISOString().slice(0, 10);
    document.getElementById("expenseDueDate").value = fine.vencimento || "";
    document.getElementById("expensePaid").value = "false";
    document.getElementById("expenseResponsible").value = fine.condutor || "FELIPE";
    document.getElementById("expenseObservation").value = [
      `Local: ${fine.local || "-"}`,
      `Condutor: ${getUserDisplayName(fine.condutor)}`,
      fine.observacao ? `Observação: ${fine.observacao}` : ""
    ].filter(Boolean).join("\n");
    document.getElementById("expenseValue").focus();
  }

  function handleError(error) {
    console.error(error);
    notify(error.message || "Ocorreu um erro inesperado.", "error");
  }

  function bindCommonEvents(handlers) {
    document.getElementById("loginForm").addEventListener("submit", async (event) => {
      event.preventDefault();
      try {
        await handlers.onLogin({
          email: document.getElementById("loginEmail").value.trim(),
          password: document.getElementById("loginPassword").value
        });
      } catch (error) {
        handleError(error);
      }
    });

    document.getElementById("logoutButton").addEventListener("click", async () => {
      try {
        await handlers.onLogout();
      } catch (error) {
        handleError(error);
      }
    });

    const submissions = [
      ["dashboardFilterForm", handlers.onRefreshDashboard, () => ({ startDate: document.getElementById("dashboardStartDate").value, endDate: document.getElementById("dashboardEndDate").value, vehicleType: document.getElementById("dashboardVehicleType").value })],
      ["financialFilterForm", handlers.onRefreshFinancial, () => ({ startDate: document.getElementById("financialStartDate").value, endDate: document.getElementById("financialEndDate").value })],
      ["reportFilterForm", handlers.onRefreshReports, () => ({ startDate: document.getElementById("reportStartDate").value, endDate: document.getElementById("reportEndDate").value, vehicleType: document.getElementById("reportVehicleType").value })],
      ["vehicleForm", handlers.onVehicleSubmit, () => getFormPayload("vehicleForm")],
      ["categoryForm", handlers.onCategorySubmit, () => getFormPayload("categoryForm")],
      ["expenseModelForm", handlers.onExpenseModelSubmit, () => getFormPayload("expenseModelForm")],
      ["fineForm", handlers.onFineSubmit, () => getFormPayload("fineForm")],
      ["maintenanceForm", handlers.onMaintenanceSubmit, () => getFormPayload("maintenanceForm")],
      ["expenseForm", handlers.onExpenseSubmit, () => getFormPayload("expenseForm")],
      ["fuelForm", handlers.onFuelSubmit, () => getFormPayload("fuelForm")],
      ["settingsForm", handlers.onSettingsSubmit, () => getFormPayload("settingsForm")],
      ["startUseForm", handlers.onStartUse, () => getFormPayload("startUseForm")],
      ["finishUseForm", handlers.onFinishUse, () => getFormPayload("finishUseForm")]
    ];

    submissions.forEach(([formId, handler, getPayload]) => {
      document.getElementById(formId).addEventListener("submit", async (event) => {
        event.preventDefault();
        try {
          const payload = getPayload();
          validatePayload(formId, payload);
          await handler(payload);
          if (!["dashboardFilterForm", "financialFilterForm", "reportFilterForm", "settingsForm"].includes(formId)) {
            resetForm(formId);
          }
        } catch (error) {
          handleError(error);
        }
      });
    });

    document.getElementById("payablesFilterForm")?.addEventListener("submit", (event) => {
      event.preventDefault();
      renderFinancial();
    });

    document.getElementById("clearPayablesFilters")?.addEventListener("click", () => {
      document.getElementById("payablesFilterForm")?.reset();
      renderFinancial();
    });

    document.querySelectorAll("[data-reset-form]").forEach((button) => {
      button.addEventListener("click", () => resetForm(button.dataset.resetForm));
    });

    document.addEventListener("click", async (event) => {
      const editButton = event.target.closest("[data-edit]");
      const deleteButton = event.target.closest("[data-delete]");
      const generateInstallmentsButton = event.target.closest("[data-generate-installments]");
      const summaryToggle = event.target.closest("[data-summary-toggle]");

      if (editButton) {
        handlers.onEditRecord(editButton.dataset.edit, editButton.dataset.id);
      }

      if (summaryToggle) {
        const detail = summaryToggle.parentElement?.querySelector(`[data-summary-detail="${summaryToggle.dataset.summaryToggle}"]`);
        detail?.classList.toggle("hidden");
      }

      if (generateInstallmentsButton) {
        try {
          await handlers.onGenerateInstallments(generateInstallmentsButton.dataset.generateInstallments);
        } catch (error) {
          handleError(error);
        }
      }

      if (deleteButton) {
        const confirmed = window.confirm("Deseja realmente excluir este registro?");
        if (!confirmed) return;
        try {
          await handlers.onDeleteRecord(deleteButton.dataset.delete, deleteButton.dataset.id);
        } catch (error) {
          handleError(error);
        }
      }
    });

    document.getElementById("expenseModel").addEventListener("change", () => {
      const selected = state.expenseModels.find((item) => item.id === document.getElementById("expenseModel").value);
      if (!selected) return;
      document.getElementById("expenseDescription").value = selected.descricao;
      document.getElementById("expenseCategory").value = selected.categoria_id || "";
      document.getElementById("expenseType").value = selected.tipo_despesa;
      document.getElementById("expenseRecurring").value = String(selected.recorrente);
      document.getElementById("expenseRecurrenceType").value = selected.tipo_recorrencia;
      document.getElementById("expenseRecurrenceDay").value = selected.dia_recorrencia || "";
      document.getElementById("expenseInstallments").value = selected.quantidade_parcelas || "";
    });
  }

  function validatePayload(formId, payload) {
    if (formId === "maintenanceForm" && !payload.veiculo_id) throw new Error("Selecione o veículo da manutenção.");
    if (formId === "maintenanceForm" && !payload.data_manutencao) throw new Error("Informe a data da manutenção.");
    if (formId === "maintenanceForm" && !payload.problema) throw new Error("Descreva o problema apresentado.");
    if (formId === "maintenanceForm" && !payload.analise_mecanico) throw new Error("Informe a análise do mecânico.");
    if (formId === "fineForm" && !payload.veiculo_id) throw new Error("Selecione o veículo da multa.");
    if (formId === "fineForm" && payload.valor <= 0) throw new Error("Informe um valor válido para a multa.");
    if (formId === "fineForm" && !payload.data_multa) throw new Error("Informe a data da multa.");
    if (formId === "fineForm" && !payload.local) throw new Error("Informe o local da multa.");
    if (formId === "fineForm" && !payload.condutor) throw new Error("Selecione o condutor da multa.");
    if (formId === "fineForm" && !payload.vencimento) throw new Error("Informe o vencimento da multa.");
    if (formId === "startUseForm" && !payload.veiculo_id) throw new Error("Selecione o ve\u00edculo do uso.");
    if (formId === "maintenanceForm" && !payload.veiculo_id) throw new Error("Selecione o ve\u00edculo da manuten\u00e7\u00e3o.");
    if (formId === "fuelForm" && !payload.veiculo_id) throw new Error("Selecione o ve\u00edculo do abastecimento.");
    if (formId === "vehicleForm" && payload.km_atual < 0) throw new Error("O KM atual não pode ser negativo.");
    if (formId === "expenseForm" && payload.forma_pagamento === "CARTAO" && !payload.cartao_titular) {
      throw new Error("Informe o titular do cart\u00e3o do abastecimento.");
    }
    if (formId === "expenseForm" && payload.valor <= 0) throw new Error("Informe um valor de despesa válido.");
    if (formId === "fuelForm" && !payload.categoria_id) throw new Error("Cadastre ou mantenha ativa a categoria Abastecimento.");
    if (formId === "fuelForm" && !payload.veiculo_id) throw new Error("Selecione o veículo do abastecimento.");
    if (formId === "fuelForm" && (!payload.litros_abastecidos || payload.litros_abastecidos <= 0)) throw new Error("Informe quantos litros foram abastecidos.");
    if (formId === "fuelForm" && payload.valor <= 0) throw new Error("Informe um valor válido para o abastecimento.");
    if (formId === "fuelForm" && payload.forma_pagamento === "CARTAO" && !payload.cartao_titular) {
      throw new Error("Informe o titular do cartão no abastecimento.");
    }
  }

  return {
    bindCommonEvents,
    bindNavigation,
    handleError,
    notify,
    populateForm,
    prepareFineExpense,
    prepareMaintenanceExpense,
    renderAll,
    renderDashboard,
    renderFinancial,
    renderReports,
    toggleAuth
  };
}




