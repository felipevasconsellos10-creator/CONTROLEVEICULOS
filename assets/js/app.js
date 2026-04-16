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
  maintenances: [],
  usages: []
};

const supabase = window.supabase.createClient(
  window.SUPABASE_CONFIG.supabaseUrl,
  window.SUPABASE_CONFIG.supabaseAnonKey
);

const api = createApi(supabase);
const ui = createUi(state, api);

async function refreshAppData() {
  const [settings, vehicles, categories, expenseModels, expenses, maintenances, usages] = await Promise.all([
    api.fetchSettings(),
    api.fetchVehicles(),
    api.fetchCategories(),
    api.fetchExpenseModels(),
    api.fetchExpenses(state.financialRange),
    api.fetchMaintenances(),
    api.fetchUsages()
  ]);

  state.settings = settings;
  state.vehicles = vehicles;
  state.categories = categories;
  state.expenseModels = expenseModels;
  state.expenses = expenses;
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
  state.expenses = await api.fetchExpenses(range);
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
  await api.saveExpense(payload);
  ui.notify("Despesa salva.");
  await refreshAppData();
}

async function handleFuelSubmit(payload) {
  await api.saveExpense(payload);
  ui.notify("Abastecimento salvo.");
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
  ui.notify("Uso iniciado. Se houve diferença de quilometragem, o uso do Everton foi inferido automaticamente.");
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
