const TABLES = {
  vehicles: "veiculos",
  categories: "categorias_despesa",
  expenseModels: "modelos_despesa",
  expenses: "despesas",
  fines: "multas",
  maintenances: "manutencoes",
  usages: "usos",
  settings: "app_settings"
};

function cleanPayload(payload) {
  return Object.fromEntries(Object.entries(payload).filter(([, value]) => value !== undefined && value !== ""));
}

function applyDateRange(query, column, range = {}) {
  if (range.startDate) query = query.gte(column, range.startDate);
  if (range.endDate) query = query.lte(column, range.endDate);
  return query;
}

export function createApi(supabase) {
  async function fetchSettings() {
    const { data, error } = await supabase.from(TABLES.settings).select("*").limit(1).maybeSingle();
    if (error) throw error;
    return data || null;
  }

  async function fetchVehicles() {
    const { data, error } = await supabase.from(TABLES.vehicles).select("*").order("nome");
    if (error) throw error;
    return data || [];
  }

  async function fetchCategories() {
    const { data, error } = await supabase.from(TABLES.categories).select("*").order("nome");
    if (error) throw error;
    return data || [];
  }

  async function fetchExpenseModels() {
    const { data, error } = await supabase
      .from(TABLES.expenseModels)
      .select("*, categorias_despesa(nome)")
      .order("descricao");
    if (error) throw error;
    return data || [];
  }

  async function fetchExpenses(range) {
    let query = supabase
      .from(TABLES.expenses)
      .select("*, veiculos(nome,tipo_veiculo), categorias_despesa(nome), modelos_despesa(descricao)")
      .order("data_despesa", { ascending: false });

    query = applyDateRange(query, "data_despesa", range);

    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  }

  async function fetchMaintenances() {
    const { data, error } = await supabase
      .from(TABLES.maintenances)
      .select("*, veiculos(nome,tipo_veiculo)")
      .order("data_manutencao", { ascending: false });
    if (error) throw error;
    return data || [];
  }

  async function fetchFines() {
    const { data, error } = await supabase
      .from(TABLES.fines)
      .select("*, veiculos(nome,tipo_veiculo)")
      .order("data_multa", { ascending: false });
    if (error) throw error;
    return data || [];
  }

  async function fetchUsages() {
    const { data, error } = await supabase
      .from(TABLES.usages)
      .select("*, veiculos(nome,tipo_veiculo)")
      .order("data_inicio", { ascending: false });
    if (error) throw error;
    return data || [];
  }

  async function saveVehicle(payload) {
    const data = cleanPayload(payload);
    const table = supabase.from(TABLES.vehicles);
    const { error } = payload.id
      ? await table.update(data).eq("id", payload.id)
      : await table.insert(cleanPayload({ ...data, id: undefined }));
    if (error) throw error;
  }

  async function saveCategory(payload) {
    const data = cleanPayload(payload);
    const table = supabase.from(TABLES.categories);
    const { error } = payload.id
      ? await table.update(data).eq("id", payload.id)
      : await table.insert(cleanPayload({ ...data, id: undefined }));
    if (error) throw error;
  }

  async function saveExpenseModel(payload) {
    const data = cleanPayload(payload);
    const table = supabase.from(TABLES.expenseModels);
    const { error } = payload.id
      ? await table.update(data).eq("id", payload.id)
      : await table.insert(cleanPayload({ ...data, id: undefined }));
    if (error) throw error;
  }

  async function saveExpense(payload) {
    const data = cleanPayload(payload);
    const table = supabase.from(TABLES.expenses);
    const { error } = payload.id
      ? await table.update(data).eq("id", payload.id)
      : await table.insert(cleanPayload({ ...data, id: undefined }));
    if (error) throw error;
  }

  async function saveMaintenance(payload) {
    const data = cleanPayload(payload);
    const table = supabase.from(TABLES.maintenances);
    const { error } = payload.id
      ? await table.update(data).eq("id", payload.id)
      : await table.insert(cleanPayload({ ...data, id: undefined }));
    if (error) throw error;
  }

  async function saveFine(payload) {
    const data = cleanPayload(payload);
    const table = supabase.from(TABLES.fines);
    const { error } = payload.id
      ? await table.update(data).eq("id", payload.id)
      : await table.insert(cleanPayload({ ...data, id: undefined }));
    if (error) throw error;
  }

  async function saveSettings(payload) {
    const existing = await fetchSettings();
    const data = cleanPayload(payload);
    const { error } = existing
      ? await supabase.from(TABLES.settings).update(data).eq("id", existing.id)
      : await supabase.from(TABLES.settings).insert(data);
    if (error) throw error;
  }

  async function startUse(payload) {
    const { error } = await supabase.rpc("start_felipe_use", {
      p_veiculo_id: payload.veiculo_id,
      p_km_inicial: payload.km_inicial,
      p_observacao: payload.observacao || null
    });
    if (error) throw error;
  }

  async function finishUse(payload) {
    const { error } = await supabase.rpc("finish_felipe_use", {
      p_uso_id: payload.uso_id,
      p_km_final: payload.km_final,
      p_observacao: payload.observacao || null
    });
    if (error) throw error;
  }

  async function deleteRecord(entity, id) {
    const map = {
      vehicle: TABLES.vehicles,
      category: TABLES.categories,
      expenseModel: TABLES.expenseModels,
      expense: TABLES.expenses,
      fine: TABLES.fines,
      maintenance: TABLES.maintenances,
      usage: TABLES.usages
    };

    const { error } = await supabase.from(map[entity]).delete().eq("id", id);
    if (error) throw error;
  }

  return {
    deleteRecord,
    fetchCategories,
    fetchExpenseModels,
    fetchExpenses,
    fetchFines,
    fetchMaintenances,
    fetchSettings,
    fetchUsages,
    fetchVehicles,
    finishUse,
    saveCategory,
    saveExpense,
    saveExpenseModel,
    saveFine,
    saveMaintenance,
    saveSettings,
    saveVehicle,
    startUse
  };
}
