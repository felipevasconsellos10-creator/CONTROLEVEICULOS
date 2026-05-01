import { createApi } from "./services/api.js";
import { createUi } from "./services/ui.js";

const state = {
  session: null,
  currentView: "dashboard",
  dashboardRange: {},
  financialRange: {},
  reportRange: {},
  settings: null,
  vehicles: [],
  categories: [],
  expenseModels: [],
  expenses: [],
  fines: [],
  maintenances: [],
  usages: []
};

const supabase = window.supabase.createClient(
  window.SUPABASE_CONFIG.supabaseUrl,
  window.SUPABASE_CONFIG.supabaseAnonKey
);

const api = createApi(supabase);
const ui = createUi(state, api);

function formatIsoDate(date) {
  return date.toISOString().slice(0, 10);
}

function addRecurringInterval(dateValue, recurrenceType, steps) {
  const date = new Date(`${dateValue}T00:00:00`);
  if (Number.isNaN(date.getTime())) return dateValue;
  switch (recurrenceType) {
    case "SEMANAL":
      date.setDate(date.getDate() + (7 * steps));
      break;
    case "QUINZENAL":
      date.setDate(date.getDate() + (15 * steps));
      break;
    case "ANUAL":
      date.setFullYear(date.getFullYear() + steps);
      break;
    case "MENSAL":
    case "SEM_RECORRENCIA":
    default:
      date.setMonth(date.getMonth() + steps);
      break;
  }
  return formatIsoDate(date);
}

function subtractRecurringInterval(dateValue, recurrenceType, steps) {
  return addRecurringInterval(dateValue, recurrenceType, steps * -1);
}

function isSameExpenseSeries(left, right) {
  return (
    left.veiculo_id === right.veiculo_id &&
    (left.modelo_despesa_id || null) === (right.modelo_despesa_id || null) &&
    left.descricao === right.descricao &&
    (left.categoria_id || null) === (right.categoria_id || null) &&
    left.tipo_despesa === right.tipo_despesa &&
    Number(left.valor) === Number(right.valor) &&
    left.recorrente === right.recorrente &&
    left.tipo_recorrencia === right.tipo_recorrencia &&
    Number(left.quantidade_parcelas || 0) === Number(right.quantidade_parcelas || 0)
  );
}

function sanitizeExpensePayload(expense) {
  const {
    id,
    created_at,
    updated_at,
    veiculos,
    categorias_despesa,
    modelos_despesa,
    ...payload
  } = expense;
  return payload;
}

function buildInstallmentPayloads(payload) {
  const installments = Number(payload.quantidade_parcelas || 0);
  if (payload.id || !payload.recorrente || installments <= 1) {
    return [payload];
  }

  const baseInstallment = Number(payload.parcela_atual || 1) || 1;
  const dueDate = payload.vencimento || payload.data_despesa;

  return Array.from({ length: installments }, (_, index) => ({
    ...payload,
    id: null,
    pago: false,
    data_despesa: addRecurringInterval(payload.data_despesa, payload.tipo_recorrencia, index),
    vencimento: dueDate ? addRecurringInterval(dueDate, payload.tipo_recorrencia, index) : null,
    parcela_atual: baseInstallment + index
  }));
}

function buildMissingInstallmentPayloads(expense, allExpenses) {
  const installments = Number(expense.quantidade_parcelas || 0);
  const currentInstallment = Number(expense.parcela_atual || 1) || 1;
  if (!expense.recorrente || installments <= 1) return [];

  const baseExpense = {
    ...sanitizeExpensePayload(expense),
    id: null,
    pago: false,
    data_despesa: subtractRecurringInterval(expense.data_despesa, expense.tipo_recorrencia, currentInstallment - 1),
    vencimento: expense.vencimento ? subtractRecurringInterval(expense.vencimento, expense.tipo_recorrencia, currentInstallment - 1) : null,
    parcela_atual: 1
  };

  const existingInstallments = new Set(
    allExpenses
      .filter((item) => isSameExpenseSeries(item, expense))
      .map((item) => Number(item.parcela_atual || 1))
  );

  return Array.from({ length: installments }, (_, index) => {
    const installmentNumber = index + 1;
    if (existingInstallments.has(installmentNumber)) return null;
    return {
      ...baseExpense,
      data_despesa: addRecurringInterval(baseExpense.data_despesa, baseExpense.tipo_recorrencia, index),
      vencimento: baseExpense.vencimento ? addRecurringInterval(baseExpense.vencimento, baseExpense.tipo_recorrencia, index) : null,
      parcela_atual: installmentNumber
    };
  }).filter(Boolean);
}

function buildFineExpensePayload(fine, categories) {
  const fineCategory = categories.find((item) => item.nome?.toLowerCase().includes("multa"));
  const description = fine.observacao?.trim() || `Multa - ${fine.local}`;
  return {
    veiculo_id: fine.veiculo_id,
    modelo_despesa_id: null,
    descricao: description,
    categoria_id: fineCategory?.id || null,
    categoria: fineCategory?.nome || "Multa",
    tipo_despesa: "VARIAVEL",
    valor: Number(fine.valor),
    data_despesa: fine.data_multa,
    vencimento: fine.vencimento,
    pago: false,
    observacao: [
      `Local: ${fine.local || "-"}`,
      `Condutor: ${fine.condutor || "-"}`,
      fine.observacao ? `Observação: ${fine.observacao}` : ""
    ].filter(Boolean).join("\n"),
    forma_pagamento: "BOLETO",
    cartao_titular: null,
    responsavel_pagamento: fine.condutor || "FELIPE",
    recorrente: false,
    tipo_recorrencia: "SEM_RECORRENCIA",
    dia_recorrencia: null,
    quantidade_parcelas: null,
    parcela_atual: null
  };
}

async function refreshAppData() {
  const [settings, vehicles, categories, expenseModels, expenses, fines, maintenances, usages] = await Promise.all([
    api.fetchSettings(),
    api.fetchVehicles(),
    api.fetchCategories(),
    api.fetchExpenseModels(),
    api.fetchExpenses(),
    api.fetchFines(),
    api.fetchMaintenances(),
    api.fetchUsages()
  ]);

  state.settings = settings;
  state.vehicles = vehicles;
  state.categories = categories;
  state.expenseModels = expenseModels;
  state.expenses = expenses;
  state.fines = fines;
  state.maintenances = maintenances;
  state.usages = usages;

  ui.renderAll();
}

async function bootstrap() {
  ui.bindNavigation();
  ui.bindCommonEvents({
    onLogin: handleLogin,
    onLogout: handleLogout,
    onRefreshDashboard: handleDashboardRefresh,
    onRefreshFinancial: handleFinancialRefresh,
    onRefreshReports: handleReportRefresh,
    onVehicleSubmit: handleVehicleSubmit,
    onCategorySubmit: handleCategorySubmit,
    onExpenseModelSubmit: handleExpenseModelSubmit,
    onExpenseSubmit: handleExpenseSubmit,
    onFineSubmit: handleFineSubmit,
    onGenerateInstallments: handleGenerateInstallments,
    onMaintenanceSubmit: handleMaintenanceSubmit,
    onFuelSubmit: handleFuelSubmit,
    onSettingsSubmit: handleSettingsSubmit,
    onStartUse: handleStartUse,
    onFinishUse: handleFinishUse,
    onEditRecord: handleEditRecord,
    onDeleteRecord: handleDeleteRecord
  });

  const { data } = await supabase.auth.getSession();
  state.session = data.session;
  ui.toggleAuth(Boolean(state.session));

  supabase.auth.onAuthStateChange((_event, session) => {
    state.session = session;
    ui.toggleAuth(Boolean(session));
    if (session) {
      refreshAppData().catch(ui.handleError);
    }
  });

  if (state.session) {
    await refreshAppData();
  }
}

async function handleLogin(credentials) {
  const { error } = await supabase.auth.signInWithPassword(credentials);
  if (error) throw error;
  ui.notify("Login realizado com sucesso.");
}

async function handleLogout() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
  ui.notify("Sessão encerrada.");
}

async function handleDashboardRefresh(range) {
  state.dashboardRange = range;
  await refreshAppData();
}

async function handleFinancialRefresh(range) {
  state.financialRange = range;
  ui.renderFinancial();
  ui.renderDashboard();
  ui.renderReports();
}

async function handleReportRefresh(range) {
  state.reportRange = range;
  ui.renderReports();
}

async function handleVehicleSubmit(payload) {
  await api.saveVehicle(payload);
  ui.notify("Veículo salvo.");
  await refreshAppData();
}

async function handleCategorySubmit(payload) {
  await api.saveCategory(payload);
  ui.notify("Categoria salva.");
  await refreshAppData();
}

async function handleExpenseModelSubmit(payload) {
  await api.saveExpenseModel(payload);
  ui.notify("Modelo de despesa salvo.");
  await refreshAppData();
}

async function handleExpenseSubmit(payload) {
  const expensesToSave = buildInstallmentPayloads(payload);
  await Promise.all(expensesToSave.map((expense) => api.saveExpense(expense)));
  ui.notify("Despesa salva.");
  await refreshAppData();
}

async function handleGenerateInstallments(id) {
  const expense = state.expenses.find((item) => item.id === id);
  if (!expense) throw new Error("Despesa não encontrada.");
  const missingInstallments = buildMissingInstallmentPayloads(expense, state.expenses);
  if (!missingInstallments.length) {
    ui.notify("Todas as parcelas dessa despesa já foram geradas.");
    return;
  }
  await Promise.all(missingInstallments.map((item) => api.saveExpense(item)));
  ui.notify(`${missingInstallments.length} parcela(s) gerada(s).`);
  await refreshAppData();
}

async function handleFuelSubmit(payload) {
  await api.saveExpense(payload);
  ui.notify("Abastecimento salvo.");
  await refreshAppData();
}

async function handleFineSubmit(payload) {
  await api.saveFine(payload);
  if (!payload.id) {
    await api.saveExpense(buildFineExpensePayload(payload, state.categories));
  }
  ui.notify("Multa registrada.");
  await refreshAppData();
}

async function handleMaintenanceSubmit(payload) {
  await api.saveMaintenance(payload);
  ui.notify("Manutenção registrada.");
  await refreshAppData();
  ui.prepareMaintenanceExpense(payload);
}

async function handleSettingsSubmit(payload) {
  await api.saveSettings(payload);
  ui.notify("Configurações salvas.");
  await refreshAppData();
}

async function handleStartUse(payload) {
  await api.startUse(payload);
  const vehicle = state.vehicles.find((item) => item.id === payload.veiculo_id);
  const inferenceNote = vehicle?.tipo_veiculo === "MOTO"
    ? "A moto fica integralmente no controle do Felipe."
    : `Se houve diferença de quilometragem, o uso de ${state.settings?.nome_segundo_condutor || "Everton"} foi inferido automaticamente.`;
  ui.notify(`Uso iniciado. ${inferenceNote}`);
  await refreshAppData();
}

async function handleFinishUse(payload) {
  await api.finishUse(payload);
  ui.notify("Uso finalizado.");
  await refreshAppData();
}

async function handleEditRecord(entity, id) {
  ui.populateForm(entity, id);
}

async function handleDeleteRecord(entity, id) {
  await api.deleteRecord(entity, id);
  ui.notify("Registro removido.");
  await refreshAppData();
}

bootstrap().catch(ui.handleError);
