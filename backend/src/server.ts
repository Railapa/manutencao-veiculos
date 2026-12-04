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

app.listen(3000, () => {
  console.log("Servidor rodando em http://localhost:3000");
});