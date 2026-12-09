import express from "express";
import cors from "cors";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import type { PoolConnection } from "mysql2/promise";
import { pool } from "./db.js";

const app = express();
app.use(express.json());
app.use(cors({ origin: process.env.FRONTEND_URL || "http://localhost:5173" }));

const OS_STATUS = ["orcamento", "aprovado", "em_execucao", "pronto", "entregue"] as const;
type OsStatus = (typeof OS_STATUS)[number];

const FORMAS = ["Dinheiro", "PIX", "Débito", "Crédito", "Boleto", "Transferência"];
const COMBUSTIVEL = ["Reserva", "1/4", "1/2", "3/4", "Cheio"];
const ITEM_TIPOS = ["peca", "mao_de_obra"] as const;
type ItemTipo = (typeof ITEM_TIPOS)[number];

type ItemInput = {
  descricao: string;
  tipo: ItemTipo;
  quantidade: number;
  valor_unitario: number;
};

type ChecklistEntrada = {
  estepe: boolean;
  macaco: boolean;
  documentos: boolean;
  pertences: boolean;
};

const VEHICLE_COLUMNS = "id, cliente, placa, telefone, marca, modelo, ano, km_atual";
const MAINTENANCE_COLUMNS = [
  "id",
  "veiculo_id",
  "servico",
  "data_servico",
  "km",
  "custo",
  "proxima_data",
  "intervalo_km",
  "status",
  "valor_pecas",
  "valor_mao_de_obra",
  "observacoes",
  "pago",
  "forma_pagamento",
  "nivel_combustivel",
  "checklist_entrada",
  "avarias_entrada",
].join(", ");

type MaintenanceRow = RowDataPacket & {
  id: number;
  veiculo_id: number;
  servico: string;
  data_servico: string;
  km: number | null;
  custo: number | string | null;
  proxima_data: string | null;
  intervalo_km: number | null;
  status: OsStatus;
  valor_pecas: number | string;
  valor_mao_de_obra: number | string;
  observacoes: string | null;
  pago: number | boolean | string;
  forma_pagamento: string | null;
  nivel_combustivel: string | null;
  checklist_entrada: unknown;
  avarias_entrada: string | null;
};

type ItemRow = RowDataPacket & {
  id: number;
  maintenance_id: number;
  descricao: string;
  tipo: ItemTipo;
  quantidade: number;
  valor_unitario: number | string;
};

type SummaryRow = RowDataPacket & {
  veiculo_id: number;
  total_manutencoes: number | string;
  total_gasto: number | string;
  total_pendente: number | string;
  status_ativo: OsStatus | null;
};

function asBody(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

function paramId(value: unknown) {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== "string" || !/^\d+$/.test(raw)) return null;
  return raw;
}

function mysqlCode(error: unknown) {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = error.code;
    return typeof code === "string" ? code : "";
  }
  return "";
}

function normalizePlaca(value: unknown) {
  if (typeof value !== "string") return null;
  const raw = value.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!/^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(raw)) return null;
  return `${raw.slice(0, 3)}-${raw.slice(3)}`;
}

function normalizeTelefone(value: unknown): { ok: true; value: string | null } | { ok: false } {
  if (value === null || value === undefined || value === "") return { ok: true, value: null };
  if (typeof value !== "string") return { ok: false };
  const digits = value.replace(/\D/g, "");
  if (!digits) return { ok: true, value: null };
  if (digits.length < 10 || digits.length > 13) return { ok: false };
  return { ok: true, value: digits };
}

function parseCliente(value: unknown): string | null | "invalid" {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string") return "invalid";
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > 120) return "invalid";
  return trimmed;
}

function parseName(value: unknown, max: number) {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > max) return "";
  return trimmed;
}

function parseYear(value: unknown): number | null | "invalid" {
  if (value === null || value === undefined || value === "") return null;
  const year = Number(value);
  if (!Number.isInteger(year) || year < 1900 || year > 2100) return "invalid";
  return year;
}

function parseKm(value: unknown): number | null | "invalid" {
  if (value === null || value === undefined || value === "") return null;
  const km = Number(value);
  if (!Number.isInteger(km) || km < 0 || km > 9_999_999) return "invalid";
  return km;
}

function parseIntervalo(value: unknown): number | null | "invalid" {
  if (value === null || value === undefined || value === "") return null;
  const km = Number(value);
  if (!Number.isInteger(km) || km <= 0 || km > 9_999_999) return "invalid";
  return km;
}

function parseMoney(value: unknown, fallback: number): number | "invalid" {
  if (value === null || value === undefined || value === "") return fallback;
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0 || amount > 9_999_999) return "invalid";
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

function parseDate(value: unknown, required: boolean): string | null | "invalid" {
  if (value === null || value === undefined || value === "") return required ? "invalid" : null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return "invalid";
  return value;
}

function parseStatus(value: unknown): OsStatus | "invalid" {
  if (typeof value === "string" && (OS_STATUS as readonly string[]).includes(value)) {
    return value as OsStatus;
  }
  return "invalid";
}

function parseForma(value: unknown): string | null | "invalid" {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string") return "invalid";
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!FORMAS.includes(trimmed)) return "invalid";
  return trimmed;
}

function parseNotes(value: unknown): string | null | "invalid" {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") return "invalid";
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > 4000) return "invalid";
  return trimmed;
}

function parseBool(value: unknown): boolean | "invalid" {
  if (typeof value === "boolean") return value;
  if (value === 0 || value === 1) return value === 1;
  return "invalid";
}

function asNumber(value: number | string | null | undefined) {
  if (value === null || value === undefined || value === "") return 0;
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function asBool(value: number | boolean | string) {
  return value === true || value === 1 || value === "1";
}

function roundMoney(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function parseItens(value: unknown): ItemInput[] | "absent" | "invalid" {
  if (value === undefined) return "absent";
  if (!Array.isArray(value)) return "invalid";

  const items: ItemInput[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return "invalid";
    const row = entry as Record<string, unknown>;
    const descricao = typeof row.descricao === "string" ? row.descricao.trim() : "";
    if (!descricao || descricao.length > 150) return "invalid";
    if (typeof row.tipo !== "string" || !(ITEM_TIPOS as readonly string[]).includes(row.tipo)) return "invalid";
    const quantidade = row.quantidade === undefined || row.quantidade === "" ? 1 : Number(row.quantidade);
    if (!Number.isInteger(quantidade) || quantidade < 1 || quantidade > 9999) return "invalid";
    if (row.valor_unitario === undefined || row.valor_unitario === null || row.valor_unitario === "") return "invalid";
    const valor_unitario = parseMoney(row.valor_unitario, 0);
    if (valor_unitario === "invalid") return "invalid";
    items.push({
      descricao,
      tipo: row.tipo as ItemTipo,
      quantidade,
      valor_unitario,
    });
  }
  return items;
}

function totalsFromItems(items: ItemInput[]) {
  let valor_pecas = 0;
  let valor_mao_de_obra = 0;
  for (const item of items) {
    const linha = roundMoney(item.quantidade * item.valor_unitario);
    if (item.tipo === "peca") valor_pecas += linha;
    else valor_mao_de_obra += linha;
  }
  valor_pecas = roundMoney(valor_pecas);
  valor_mao_de_obra = roundMoney(valor_mao_de_obra);
  return {
    valor_pecas,
    valor_mao_de_obra,
    custo: roundMoney(valor_pecas + valor_mao_de_obra),
  };
}

function parseCombustivel(value: unknown): string | null | "invalid" {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || !COMBUSTIVEL.includes(value)) return "invalid";
  return value;
}

function parseChecklist(value: unknown): ChecklistEntrada | null | "invalid" {
  if (value === undefined || value === null) return null;
  if (typeof value !== "object" || Array.isArray(value)) return "invalid";
  const row = value as Record<string, unknown>;
  const keys = ["estepe", "macaco", "documentos", "pertences"] as const;
  const checklist: ChecklistEntrada = {
    estepe: false,
    macaco: false,
    documentos: false,
    pertences: false,
  };
  for (const key of keys) {
    if (!(key in row) || row[key] === undefined) continue;
    if (typeof row[key] !== "boolean") return "invalid";
    checklist[key] = row[key];
  }
  if (!checklist.estepe && !checklist.macaco && !checklist.documentos && !checklist.pertences) return null;
  return checklist;
}

function storedChecklist(value: unknown): ChecklistEntrada | null {
  if (value === null || value === undefined) return null;
  try {
    const parsed = typeof value === "string" ? JSON.parse(value) as unknown : value;
    const checklist = parseChecklist(parsed);
    return checklist === "invalid" ? null : checklist;
  } catch {
    return null;
  }
}

function mapMaintenance(row: MaintenanceRow) {
  const valor_pecas = asNumber(row.valor_pecas);
  const valor_mao_de_obra = asNumber(row.valor_mao_de_obra);
  return {
    id: row.id,
    veiculo_id: row.veiculo_id,
    servico: row.servico,
    data_servico: String(row.data_servico).slice(0, 10),
    km: row.km === null ? null : Number(row.km),
    custo: row.custo === null ? valor_pecas + valor_mao_de_obra : asNumber(row.custo),
    proxima_data: row.proxima_data ? String(row.proxima_data).slice(0, 10) : null,
    intervalo_km: row.intervalo_km === null ? null : Number(row.intervalo_km),
    status: row.status,
    valor_pecas,
    valor_mao_de_obra,
    observacoes: row.observacoes,
    pago: asBool(row.pago),
    forma_pagamento: row.forma_pagamento,
    nivel_combustivel: row.nivel_combustivel,
    checklist_entrada: storedChecklist(row.checklist_entrada),
    avarias_entrada: row.avarias_entrada,
    itens: [] as Array<{
      id: number;
      descricao: string;
      tipo: ItemTipo;
      quantidade: number;
      valor_unitario: number;
    }>,
  };
}

async function withTransaction<T>(work: (conn: PoolConnection) => Promise<T>) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await work(conn);
    await conn.commit();
    return result;
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}

async function insertItems(conn: PoolConnection, maintenanceId: number, items: ItemInput[]) {
  for (const item of items) {
    await conn.query(
      `INSERT INTO maintenance_items (maintenance_id, descricao, tipo, quantidade, valor_unitario)
       VALUES (?, ?, ?, ?, ?)`,
      [maintenanceId, item.descricao, item.tipo, item.quantidade, item.valor_unitario],
    );
  }
}

async function attachItems<T extends { id: number }>(rows: T[]) {
  if (rows.length === 0) return rows;
  const ids = rows.map((row) => row.id);
  const [items] = await pool.query<ItemRow[]>(
    `SELECT id, maintenance_id, descricao, tipo, quantidade, valor_unitario
     FROM maintenance_items
     WHERE maintenance_id IN (${ids.map(() => "?").join(", ")})
     ORDER BY id`,
    ids,
  );
  const grouped = new Map<number, ItemRow[]>();
  for (const item of items) {
    const list = grouped.get(item.maintenance_id) ?? [];
    list.push(item);
    grouped.set(item.maintenance_id, list);
  }
  return rows.map((row) => ({
    ...row,
    itens: (grouped.get(row.id) ?? []).map((item) => ({
      id: item.id,
      descricao: item.descricao,
      tipo: item.tipo,
      quantidade: Number(item.quantidade),
      valor_unitario: asNumber(item.valor_unitario),
    })),
  }));
}

app.get("/vehicles", async (_req, res) => {
  try {
    const [rows] = await pool.query(`SELECT ${VEHICLE_COLUMNS} FROM vehicles ORDER BY placa`);
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Erro ao listar veículos" });
  }
});

app.get("/vehicles/:id", async (req, res) => {
  const id = paramId(req.params.id);
  if (!id) {
    res.status(400).json({ error: "Veículo inválido" });
    return;
  }

  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT ${VEHICLE_COLUMNS} FROM vehicles WHERE id = ?`,
      [id],
    );
    const vehicle = rows[0];
    if (!vehicle) {
      res.status(404).json({ error: "Veículo não encontrado" });
      return;
    }
    res.json(vehicle);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Erro ao buscar veículo" });
  }
});

function readVehicle(body: Record<string, unknown>) {
  const cliente = parseCliente(body.cliente);
  const placa = normalizePlaca(body.placa);
  const telefone = normalizeTelefone(body.telefone);
  const marca = parseName(body.marca, 50);
  const modelo = parseName(body.modelo, 100);
  const ano = parseYear(body.ano);
  const km_atual = parseKm(body.km_atual);

  if (cliente === "invalid") return { error: "Nome do cliente muito longo" };
  if (!placa) return { error: "Informe uma placa válida, como ABC-1D23" };
  if (!telefone.ok) return { error: "Informe um telefone com DDD, ou deixe em branco" };
  if (!marca || !modelo) return { error: "marca e modelo são obrigatórios" };
  if (ano === "invalid") return { error: "Ano inválido" };
  if (km_atual === "invalid") return { error: "Quilometragem inválida" };

  return {
    vehicle: {
      cliente,
      placa,
      telefone: telefone.value,
      marca,
      modelo,
      ano,
      km_atual,
    },
  };
}

app.post("/vehicles", async (req, res) => {
  const parsed = readVehicle(asBody(req.body));
  if ("error" in parsed) {
    res.status(400).json({ error: parsed.error });
    return;
  }

  const { cliente, placa, telefone, marca, modelo, ano, km_atual } = parsed.vehicle;

  try {
    const [result] = await pool.query<ResultSetHeader>(
      `INSERT INTO vehicles (cliente, placa, telefone, marca, modelo, ano, km_atual)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [cliente, placa, telefone, marca, modelo, ano, km_atual],
    );
    res.status(201).json({
      id: result.insertId,
      cliente,
      placa,
      telefone,
      marca,
      modelo,
      ano,
      km_atual,
    });
  } catch (error) {
    if (mysqlCode(error) === "ER_DUP_ENTRY") {
      res.status(409).json({ error: "Já existe um veículo com essa placa" });
      return;
    }
    console.error(error);
    res.status(500).json({ error: "Erro ao cadastrar veículo" });
  }
});

app.put("/vehicles/:id", async (req, res) => {
  const id = paramId(req.params.id);
  if (!id) {
    res.status(400).json({ error: "Veículo inválido" });
    return;
  }

  const parsed = readVehicle(asBody(req.body));
  if ("error" in parsed) {
    res.status(400).json({ error: parsed.error });
    return;
  }

  const { cliente, placa, telefone, marca, modelo, ano, km_atual } = parsed.vehicle;

  try {
    const [result] = await pool.query<ResultSetHeader>(
      `UPDATE vehicles
       SET cliente = ?, placa = ?, telefone = ?, marca = ?, modelo = ?, ano = ?, km_atual = ?
       WHERE id = ?`,
      [cliente, placa, telefone, marca, modelo, ano, km_atual, id],
    );
    if (result.affectedRows === 0) {
      res.status(404).json({ error: "Veículo não encontrado" });
      return;
    }
    res.json({ id: Number(id), cliente, placa, telefone, marca, modelo, ano, km_atual });
  } catch (error) {
    if (mysqlCode(error) === "ER_DUP_ENTRY") {
      res.status(409).json({ error: "Já existe um veículo com essa placa" });
      return;
    }
    console.error(error);
    res.status(500).json({ error: "Erro ao atualizar veículo" });
  }
});

app.delete("/vehicles/:id", async (req, res) => {
  const id = paramId(req.params.id);
  if (!id) {
    res.status(400).json({ error: "Veículo inválido" });
    return;
  }

  try {
    const [result] = await pool.query<ResultSetHeader>("DELETE FROM vehicles WHERE id = ?", [id]);
    if (result.affectedRows === 0) {
      res.status(404).json({ error: "Veículo não encontrado" });
      return;
    }
    res.status(204).send();
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Erro ao apagar veículo" });
  }
});

async function selectMaintenance(id: string | number) {
  const [rows] = await pool.query<MaintenanceRow[]>(
    `SELECT ${MAINTENANCE_COLUMNS} FROM maintenances WHERE id = ?`,
    [id],
  );
  return rows[0] ?? null;
}

app.get("/maintenances", async (_req, res) => {
  try {
    const [rows] = await pool.query<MaintenanceRow[]>(
      `SELECT ${MAINTENANCE_COLUMNS} FROM maintenances ORDER BY data_servico DESC, id DESC`,
    );
    res.json(await attachItems(rows.map(mapMaintenance)));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Erro ao listar manutenções" });
  }
});

app.get("/vehicles/:id/maintenances", async (req, res) => {
  const id = paramId(req.params.id);
  if (!id) {
    res.status(400).json({ error: "Veículo inválido" });
    return;
  }

  try {
    const [rows] = await pool.query<MaintenanceRow[]>(
      `SELECT ${MAINTENANCE_COLUMNS} FROM maintenances WHERE veiculo_id = ? ORDER BY data_servico DESC, id DESC`,
      [id],
    );
    res.json(await attachItems(rows.map(mapMaintenance)));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Erro ao listar manutenções" });
  }
});

app.post("/vehicles/:id/maintenances", async (req, res) => {
  const id = paramId(req.params.id);
  if (!id) {
    res.status(400).json({ error: "Veículo inválido" });
    return;
  }

  const body = asBody(req.body);
  const servico = typeof body.servico === "string" ? body.servico.trim() : "";
  const data_servico = parseDate(body.data_servico, true);
  const km = parseKm(body.km);
  const proxima_data = parseDate(body.proxima_data, false);
  const intervalo_km = parseIntervalo(body.intervalo_km);
  const itens = parseItens(body.itens);
  const valorInformadoPecas = parseMoney(body.valor_pecas, 0);
  const valorInformadoMao = parseMoney(body.valor_mao_de_obra, 0);
  const observacoes = parseNotes(body.observacoes);
  const status = body.status === undefined ? "orcamento" : parseStatus(body.status);
  const pago = body.pago === undefined ? false : parseBool(body.pago);
  const forma_pagamento = parseForma(body.forma_pagamento);
  const nivel_combustivel = parseCombustivel(body.nivel_combustivel);
  const checklist_entrada = parseChecklist(body.checklist_entrada);
  const avarias_entrada = parseNotes(body.avarias_entrada);

  if (!servico || servico.length > 100) {
    res.status(400).json({ error: "Informe o serviço" });
    return;
  }
  if (data_servico === "invalid") {
    res.status(400).json({ error: "Informe a data do serviço" });
    return;
  }
  if (km === "invalid") {
    res.status(400).json({ error: "Quilometragem do serviço inválida" });
    return;
  }
  if (proxima_data === "invalid") {
    res.status(400).json({ error: "Data da próxima revisão inválida" });
    return;
  }
  if (intervalo_km === "invalid") {
    res.status(400).json({ error: "Intervalo em km inválido" });
    return;
  }
  if (itens === "invalid") {
    res.status(400).json({ error: "Há um item inválido na ordem de serviço" });
    return;
  }
  if (valorInformadoPecas === "invalid" || valorInformadoMao === "invalid") {
    res.status(400).json({ error: "Os valores não podem ser negativos" });
    return;
  }
  if (observacoes === "invalid" || avarias_entrada === "invalid") {
    res.status(400).json({ error: "Observações inválidas" });
    return;
  }
  if (status === "invalid" || pago === "invalid" || forma_pagamento === "invalid") {
    res.status(400).json({ error: "Status ou pagamento inválido" });
    return;
  }
  if (nivel_combustivel === "invalid" || checklist_entrada === "invalid") {
    res.status(400).json({ error: "Vistoria de entrada inválida" });
    return;
  }

  const totais = itens === "absent"
    ? {
      valor_pecas: valorInformadoPecas,
      valor_mao_de_obra: valorInformadoMao,
      custo: roundMoney(valorInformadoPecas + valorInformadoMao),
    }
    : totalsFromItems(itens);
  const itensSalvos = itens === "absent" ? [] : itens;

  try {
    const result = await withTransaction(async (conn) => {
      const [created] = await conn.query<ResultSetHeader>(
        `INSERT INTO maintenances (
           veiculo_id, servico, data_servico, km, custo, proxima_data, intervalo_km,
           status, valor_pecas, valor_mao_de_obra, observacoes, pago, forma_pagamento,
           nivel_combustivel, checklist_entrada, avarias_entrada
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          servico,
          data_servico,
          km,
          totais.custo,
          proxima_data,
          intervalo_km,
          status,
          totais.valor_pecas,
          totais.valor_mao_de_obra,
          observacoes,
          pago ? 1 : 0,
          forma_pagamento,
          nivel_combustivel,
          checklist_entrada ? JSON.stringify(checklist_entrada) : null,
          avarias_entrada,
        ],
      );
      await insertItems(conn, created.insertId, itensSalvos);
      return created;
    });

    if (typeof km === "number") {
      await pool.query(
        "UPDATE vehicles SET km_atual = ? WHERE id = ? AND (km_atual IS NULL OR km_atual < ?)",
        [km, id, km],
      );
    }

    const created = await selectMaintenance(result.insertId);
    if (!created) {
      res.status(500).json({ error: "Erro ao cadastrar manutenção" });
      return;
    }
    const [presented] = await attachItems([mapMaintenance(created)]);
    if (!presented) {
      res.status(500).json({ error: "Erro ao cadastrar manutenção" });
      return;
    }
    res.status(201).json(presented);
  } catch (error) {
    if (mysqlCode(error) === "ER_NO_REFERENCED_ROW_2") {
      res.status(404).json({ error: "Veículo não encontrado" });
      return;
    }
    console.error(error);
    res.status(500).json({ error: "Erro ao cadastrar manutenção" });
  }
});

app.patch("/maintenances/:id", async (req, res) => {
  const id = paramId(req.params.id);
  if (!id) {
    res.status(400).json({ error: "Manutenção inválida" });
    return;
  }

  const body = asBody(req.body);
  const editable = [
    "status",
    "pago",
    "forma_pagamento",
    "observacoes",
    "valor_pecas",
    "valor_mao_de_obra",
    "itens",
    "nivel_combustivel",
    "checklist_entrada",
    "avarias_entrada",
  ];
  if (!editable.some((key) => key in body)) {
    res.status(400).json({ error: "Nada para atualizar" });
    return;
  }

  try {
    const current = await selectMaintenance(id);
    if (!current) {
      res.status(404).json({ error: "Manutenção não encontrada" });
      return;
    }

    const sets: string[] = [];
    const params: Array<string | number | null> = [];
    let itensParaSalvar: ItemInput[] | null = null;

    if ("status" in body) {
      const parsed = parseStatus(body.status);
      if (parsed === "invalid") {
        res.status(400).json({ error: "Status inválido" });
        return;
      }
      sets.push("status = ?");
      params.push(parsed);
    }

    if ("pago" in body) {
      const parsed = parseBool(body.pago);
      if (parsed === "invalid") {
        res.status(400).json({ error: "Pagamento inválido" });
        return;
      }
      sets.push("pago = ?");
      params.push(parsed ? 1 : 0);
    }

    if ("forma_pagamento" in body) {
      const parsed = parseForma(body.forma_pagamento);
      if (parsed === "invalid") {
        res.status(400).json({ error: "Forma de pagamento inválida" });
        return;
      }
      sets.push("forma_pagamento = ?");
      params.push(parsed);
    }

    if ("observacoes" in body) {
      const parsed = parseNotes(body.observacoes);
      if (parsed === "invalid") {
        res.status(400).json({ error: "Observações inválidas" });
        return;
      }
      sets.push("observacoes = ?");
      params.push(parsed);
    }

    if ("itens" in body) {
      const itens = parseItens(body.itens);
      if (itens === "invalid" || itens === "absent") {
        res.status(400).json({ error: "Há um item inválido na ordem de serviço" });
        return;
      }
      const totais = totalsFromItems(itens);
      sets.push("valor_pecas = ?", "valor_mao_de_obra = ?", "custo = ?");
      params.push(totais.valor_pecas, totais.valor_mao_de_obra, totais.custo);
      itensParaSalvar = itens;
    } else if ("valor_pecas" in body || "valor_mao_de_obra" in body) {
      const valor_pecas = "valor_pecas" in body
        ? parseMoney(body.valor_pecas, 0)
        : asNumber(current.valor_pecas);
      const valor_mao_de_obra = "valor_mao_de_obra" in body
        ? parseMoney(body.valor_mao_de_obra, 0)
        : asNumber(current.valor_mao_de_obra);
      if (valor_pecas === "invalid" || valor_mao_de_obra === "invalid") {
        res.status(400).json({ error: "Os valores não podem ser negativos" });
        return;
      }
      const custo = roundMoney(valor_pecas + valor_mao_de_obra);
      sets.push("valor_pecas = ?", "valor_mao_de_obra = ?", "custo = ?");
      params.push(valor_pecas, valor_mao_de_obra, custo);
    }

    if ("nivel_combustivel" in body) {
      const parsed = parseCombustivel(body.nivel_combustivel);
      if (parsed === "invalid") {
        res.status(400).json({ error: "Nível de combustível inválido" });
        return;
      }
      sets.push("nivel_combustivel = ?");
      params.push(parsed);
    }

    if ("checklist_entrada" in body) {
      const parsed = parseChecklist(body.checklist_entrada);
      if (parsed === "invalid") {
        res.status(400).json({ error: "Vistoria de entrada inválida" });
        return;
      }
      sets.push("checklist_entrada = ?");
      params.push(parsed ? JSON.stringify(parsed) : null);
    }

    if ("avarias_entrada" in body) {
      const parsed = parseNotes(body.avarias_entrada);
      if (parsed === "invalid") {
        res.status(400).json({ error: "Avarias inválidas" });
        return;
      }
      sets.push("avarias_entrada = ?");
      params.push(parsed);
    }

    if (sets.length === 0) {
      res.status(400).json({ error: "Nada para atualizar" });
      return;
    }

    await withTransaction(async (conn) => {
      await conn.query(
        `UPDATE maintenances SET ${sets.join(", ")} WHERE id = ?`,
        [...params, id],
      );
      if (itensParaSalvar) {
        await conn.query("DELETE FROM maintenance_items WHERE maintenance_id = ?", [id]);
        await insertItems(conn, Number(id), itensParaSalvar);
      }
    });

    const updated = await selectMaintenance(id);
    if (!updated) {
      res.status(404).json({ error: "Manutenção não encontrada" });
      return;
    }
    const [presented] = await attachItems([mapMaintenance(updated)]);
    if (!presented) {
      res.status(404).json({ error: "Manutenção não encontrada" });
      return;
    }
    res.json(presented);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Erro ao atualizar manutenção" });
  }
});

app.delete("/maintenances/:id", async (req, res) => {
  const id = paramId(req.params.id);
  if (!id) {
    res.status(400).json({ error: "Manutenção inválida" });
    return;
  }

  try {
    const [result] = await pool.query<ResultSetHeader>("DELETE FROM maintenances WHERE id = ?", [id]);
    if (result.affectedRows === 0) {
      res.status(404).json({ error: "Manutenção não encontrada" });
      return;
    }
    res.status(204).send();
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Erro ao apagar manutenção" });
  }
});

app.get("/finance/summary", async (_req, res) => {
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT COALESCE(SUM(CASE
                 WHEN pago = 1
                  AND YEAR(data_servico) = YEAR(CURDATE())
                  AND MONTH(data_servico) = MONTH(CURDATE())
                 THEN custo ELSE 0 END), 0) AS faturado_mes,
              COALESCE(SUM(CASE
                 WHEN pago = 0 AND status <> 'orcamento'
                 THEN custo ELSE 0 END), 0) AS total_a_receber,
              COALESCE(SUM(CASE WHEN status <> 'orcamento' THEN valor_pecas ELSE 0 END), 0) AS total_pecas,
              COALESCE(SUM(CASE WHEN status <> 'orcamento' THEN valor_mao_de_obra ELSE 0 END), 0) AS total_mao_de_obra
       FROM maintenances`,
    );
    const row = rows[0];
    res.json({
      faturado_mes: Number(row?.faturado_mes ?? 0),
      total_a_receber: Number(row?.total_a_receber ?? 0),
      total_pecas: Number(row?.total_pecas ?? 0),
      total_mao_de_obra: Number(row?.total_mao_de_obra ?? 0),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Erro ao gerar o caixa" });
  }
});

app.get("/summary", async (_req, res) => {
  try {
    const [rows] = await pool.query<SummaryRow[]>(
      `SELECT v.id AS veiculo_id,
              COUNT(m.id) AS total_manutencoes,
              COALESCE(SUM(m.custo), 0) AS total_gasto,
              COALESCE(SUM(CASE WHEN m.pago = 0 AND m.status <> 'orcamento' THEN m.custo ELSE 0 END), 0) AS total_pendente,
              (
                SELECT m2.status
                FROM maintenances AS m2
                WHERE m2.veiculo_id = v.id
                  AND m2.status <> 'entregue'
                ORDER BY CASE m2.status
                           WHEN 'em_execucao' THEN 0
                           WHEN 'pronto' THEN 1
                           WHEN 'aprovado' THEN 2
                           WHEN 'orcamento' THEN 3
                           ELSE 4
                         END,
                         m2.data_servico DESC,
                         m2.id DESC
                LIMIT 1
              ) AS status_ativo
       FROM vehicles AS v
       LEFT JOIN maintenances AS m ON v.id = m.veiculo_id
       GROUP BY v.id`,
    );

    res.json(rows.map((row) => ({
      veiculo_id: Number(row.veiculo_id),
      total_manutencoes: Number(row.total_manutencoes),
      total_gasto: Number(row.total_gasto),
      total_pendente: Number(row.total_pendente),
      status_ativo: row.status_ativo,
    })));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Erro ao gerar resumo" });
  }
});

const CATALOG_COLUMNS = "id, descricao, tipo, preco_padrao";

type CatalogRow = RowDataPacket & {
  id: number;
  descricao: string;
  tipo: ItemTipo;
  preco_padrao: number | string;
};

function mapCatalog(row: CatalogRow) {
  return {
    id: row.id,
    descricao: row.descricao,
    tipo: row.tipo,
    preco_padrao: asNumber(row.preco_padrao),
  };
}

function parseCatalog(body: Record<string, unknown>) {
  const descricao = typeof body.descricao === "string" ? body.descricao.trim() : "";
  if (!descricao || descricao.length > 150) return { error: "Informe a descrição do item" as const };
  if (typeof body.tipo !== "string" || !(ITEM_TIPOS as readonly string[]).includes(body.tipo)) {
    return { error: "Tipo inválido" as const };
  }
  const preco_padrao = parseMoney(body.preco_padrao, 0);
  if (preco_padrao === "invalid") return { error: "Preço padrão inválido" as const };
  return { item: { descricao, tipo: body.tipo as ItemTipo, preco_padrao } };
}

app.get("/catalog", async (_req, res) => {
  try {
    const [rows] = await pool.query<CatalogRow[]>(
      `SELECT ${CATALOG_COLUMNS} FROM catalog_items ORDER BY descricao`,
    );
    res.json(rows.map(mapCatalog));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Erro ao listar o catálogo" });
  }
});

app.post("/catalog", async (req, res) => {
  const parsed = parseCatalog(asBody(req.body));
  if ("error" in parsed) {
    res.status(400).json({ error: parsed.error });
    return;
  }
  const { descricao, tipo, preco_padrao } = parsed.item;

  try {
    const [existing] = await pool.query<RowDataPacket[]>(
      "SELECT id FROM catalog_items WHERE descricao = ? LIMIT 1",
      [descricao],
    );
    if (existing.length > 0) {
      res.status(409).json({ error: "Já existe um item com essa descrição" });
      return;
    }
    const [result] = await pool.query<ResultSetHeader>(
      "INSERT INTO catalog_items (descricao, tipo, preco_padrao) VALUES (?, ?, ?)",
      [descricao, tipo, preco_padrao],
    );
    res.status(201).json({ id: result.insertId, descricao, tipo, preco_padrao });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Erro ao cadastrar item do catálogo" });
  }
});

app.put("/catalog/:id", async (req, res) => {
  const id = paramId(req.params.id);
  if (!id) {
    res.status(400).json({ error: "Item inválido" });
    return;
  }
  const parsed = parseCatalog(asBody(req.body));
  if ("error" in parsed) {
    res.status(400).json({ error: parsed.error });
    return;
  }
  const { descricao, tipo, preco_padrao } = parsed.item;

  try {
    const [existing] = await pool.query<RowDataPacket[]>(
      "SELECT id FROM catalog_items WHERE descricao = ? AND id <> ? LIMIT 1",
      [descricao, id],
    );
    if (existing.length > 0) {
      res.status(409).json({ error: "Já existe um item com essa descrição" });
      return;
    }
    const [result] = await pool.query<ResultSetHeader>(
      "UPDATE catalog_items SET descricao = ?, tipo = ?, preco_padrao = ? WHERE id = ?",
      [descricao, tipo, preco_padrao, id],
    );
    if (result.affectedRows === 0) {
      res.status(404).json({ error: "Item do catálogo não encontrado" });
      return;
    }
    res.json({ id: Number(id), descricao, tipo, preco_padrao });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Erro ao atualizar item do catálogo" });
  }
});

app.delete("/catalog/:id", async (req, res) => {
  const id = paramId(req.params.id);
  if (!id) {
    res.status(400).json({ error: "Item inválido" });
    return;
  }
  try {
    const [result] = await pool.query<ResultSetHeader>(
      "DELETE FROM catalog_items WHERE id = ?",
      [id],
    );
    if (result.affectedRows === 0) {
      res.status(404).json({ error: "Item do catálogo não encontrado" });
      return;
    }
    res.status(204).send();
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Erro ao apagar item do catálogo" });
  }
});

app.listen(3000, () => {
  console.log("Servidor rodando em http://localhost:3000");
});
