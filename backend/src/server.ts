import express from "express";
import { pool } from "./db.js";
import cors from "cors"
import type { ResultSetHeader, RowDataPacket } from "mysql2";

const app = express();
app.use(express.json());
app.use(cors({ origin: "http://localhost:5173" }));

app.get("/vehicles", async (_req, res) => {
  try {
    const [rows] = await pool.query("SELECT * FROM vehicles ORDER BY id");
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Erro ao listar veículos" });
  }
});

app.post("/vehicles", async (req, res) => {
  const { marca, modelo, ano, km_atual } = req.body ?? {};

  if (!marca || !modelo) {
    res.status(400).json({ error: "marca e modelo são obrigatórios" });
    return;
  }

  try {
    const [result] = await pool.query<ResultSetHeader>(
      "INSERT INTO vehicles (marca, modelo, ano, km_atual) VALUES (?, ?, ?, ?)",
      [marca, modelo, ano ?? null, km_atual ?? null]
    );
    res.status(201).json({ id: result.insertId, marca, modelo, ano, km_atual });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Erro ao cadastrar veículo" });
  }
});

app.put("/vehicles/:id", async (req, res) => {
  const { marca, modelo, ano, km_atual } = req.body ?? {};

  if (!marca || !modelo) {
    res.status(400).json({ error: "marca e modelo são obrigatórios" });
    return;
  }

  try {
    const [result] = await pool.query<ResultSetHeader>(
      "UPDATE vehicles SET marca = ?, modelo = ?, ano = ?, km_atual = ? WHERE id = ?",
      [marca, modelo, ano ?? null, km_atual ?? null, req.params.id]
    );

    if (result.affectedRows === 0) {
      res.status(404).json({ error: "Veículo não encontrado" });
      return;
    }

    res.json({ id: Number(req.params.id), marca, modelo, ano, km_atual });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Erro ao atualizar veículo" });
  }
});

app.delete("/vehicles/:id", async (req, res) => {
  try {
    const [result] = await pool.query<ResultSetHeader>(
      "DELETE FROM vehicles WHERE id = ?",
      [req.params.id]
    );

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

app.get("/vehicles/:id/maintenances", async (req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT id, veiculo_id, servico, data_servico, km, custo FROM maintenances WHERE veiculo_id = ? ORDER BY data_servico DESC",
      [req.params.id]
    );
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Erro ao listar manutenções" });
  }
});

app.post("/vehicles/:id/maintenances", async (req, res) => {
  const { servico, data_servico, km, custo } = req.body ?? {};

  if (!servico || !data_servico) {
    res.status(400).json({ error: "servico e data_servico são obrigatórios" });
    return;
  }

  try {
    const [result] = await pool.query<ResultSetHeader>(
      "INSERT INTO maintenances (veiculo_id, servico, data_servico, km, custo) VALUES (?, ?, ?, ?, ?)",
      [req.params.id, servico, data_servico, km ?? null, custo ?? null]
    );

    res.status(201).json({
      id: result.insertId,
      veiculo_id: Number(req.params.id),
      servico,
      data_servico,
      km: km ?? null,
      custo: custo ?? null,
    });
  } catch (error) {
    if (
      error instanceof Error &&
      "code" in error &&
      error.code === "ER_NO_REFERENCED_ROW_2"
    ) {
      res.status(404).json({ error: "Veículo não encontrado" });
      return;
    }
    console.error(error);
    res.status(500).json({ error: "Erro ao cadastrar manutenção" });
  }
});

app.get("/vehicles/:id", async (req, res) => {
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      "SELECT * FROM vehicles WHERE id = ?",
      [req.params.id]
    );

    if (rows.length === 0) {
      res.status(404).json({ error: "Veículo não encontrado" });
      return;
    }

    res.json(rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Erro ao buscar veículo" });
  }
});

app.delete("/maintenances/:id", async (req, res) => {
  try {
    const [result] = await pool.query<ResultSetHeader>(
      "DELETE FROM maintenances WHERE id = ?",
      [req.params.id]
    );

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

app.get("/summary", async (_req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT v.id AS veiculo_id,
              COUNT(m.id) AS total_manutencoes,
              COALESCE(SUM(m.custo), 0) AS total_gasto
       FROM vehicles AS v
       LEFT JOIN maintenances AS m ON v.id = m.veiculo_id
       GROUP BY v.id`
    );
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Erro ao gerar resumo" });
  }
});

const REMINDERS_STATUS_SQL = `
  SELECT
    t.id,
    t.veiculo_id,
    t.servico,
    t.intervalo_km,
    t.intervalo_meses,
    t.km_atual,
    t.ultima_data,
    t.proxima_data,
    t.proximo_km,
    CASE
      WHEN t.ultima_data IS NULL THEN 'sem_historico'
      WHEN t.proxima_data <= CURDATE() OR t.km_atual >= t.proximo_km THEN 'vencida'
      WHEN t.proxima_data <= DATE_ADD(CURDATE(), INTERVAL 30 DAY)
           OR t.km_atual >= t.proximo_km - 1000 THEN 'em_breve'
      ELSE 'em_dia'
    END AS status
  FROM (
    SELECT
      r.id, r.veiculo_id, r.servico, r.intervalo_km, r.intervalo_meses,
      v.km_atual,
      ult.ultima_data,
      DATE_ADD(ult.ultima_data, INTERVAL r.intervalo_meses MONTH) AS proxima_data,
      ult.ultimo_km + r.intervalo_km AS proximo_km
    FROM reminders AS r
    INNER JOIN vehicles AS v ON v.id = r.veiculo_id
    LEFT JOIN (
      SELECT veiculo_id, servico,
             MAX(data_servico) AS ultima_data,
             MAX(km) AS ultimo_km
      FROM maintenances
      GROUP BY veiculo_id, servico
    ) AS ult ON ult.veiculo_id = r.veiculo_id AND ult.servico = r.servico
  ) AS t
`;

app.get("/vehicles/:id/reminders", async (req, res) => {
  try {
    const [rows] = await pool.query(
      `${REMINDERS_STATUS_SQL} WHERE t.veiculo_id = ? ORDER BY t.id`,
      [req.params.id]
    );
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Erro ao listar lembretes" });
  }
});

app.post("/vehicles/:id/reminders", async (req, res) => {
  const { servico, intervalo_km, intervalo_meses } = req.body ?? {};

  const nome = typeof servico === "string" ? servico.trim() : "";
  const km = intervalo_km ?? null;
  const meses = intervalo_meses ?? null;

  if (!nome) {
    res.status(400).json({ error: "servico é obrigatório" });
    return;
  }

  if (km === null && meses === null) {
    res.status(400).json({ error: "informe intervalo_km ou intervalo_meses" });
    return;
  }

  const invalido = (n: unknown) => n !== null && (!Number.isInteger(n) || (n as number) <= 0);
  if (invalido(km) || invalido(meses)) {
    res.status(400).json({ error: "os intervalos devem ser números inteiros positivos" });
    return;
  }

  try {
    const [result] = await pool.query<ResultSetHeader>(
      "INSERT INTO reminders (veiculo_id, servico, intervalo_km, intervalo_meses) VALUES (?, ?, ?, ?)",
      [req.params.id, nome, km, meses]
    );

    res.status(201).json({
      id: result.insertId,
      veiculo_id: Number(req.params.id),
      servico: nome,
      intervalo_km: km,
      intervalo_meses: meses,
    });
  } catch (error) {
    if (
      error instanceof Error &&
      "code" in error &&
      error.code === "ER_NO_REFERENCED_ROW_2"
    ) {
      res.status(404).json({ error: "Veículo não encontrado" });
      return;
    }
    console.error(error);
    res.status(500).json({ error: "Erro ao cadastrar lembrete" });
  }
});

app.delete("/reminders/:id", async (req, res) => {
  try {
    const [result] = await pool.query<ResultSetHeader>(
      "DELETE FROM reminders WHERE id = ?",
      [req.params.id]
    );

    if (result.affectedRows === 0) {
      res.status(404).json({ error: "Lembrete não encontrado" });
      return;
    }

    res.status(204).send();
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Erro ao apagar lembrete" });
  }
});

app.listen(3000, () => {
  console.log("Servidor rodando em http://localhost:3000");
});