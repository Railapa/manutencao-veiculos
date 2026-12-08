-- Etapa 1 da ordem de serviço, para o MySQL que já existe.
-- Não recria tabelas e não altera OSs antigas.
-- Rode uma vez:
--   USE manutencao_veiculos;
--   SOURCE backend/migrate-itens.sql

USE manutencao_veiculos;

CREATE TABLE IF NOT EXISTS maintenance_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  maintenance_id INT NOT NULL,
  descricao VARCHAR(150) NOT NULL,
  tipo ENUM('peca', 'mao_de_obra') NOT NULL,
  quantidade INT NOT NULL DEFAULT 1,
  valor_unitario DECIMAL(10,2) NOT NULL,
  FOREIGN KEY (maintenance_id) REFERENCES maintenances(id) ON DELETE CASCADE
);

ALTER TABLE maintenances
  ADD COLUMN nivel_combustivel VARCHAR(20) NULL AFTER forma_pagamento,
  ADD COLUMN checklist_entrada JSON NULL AFTER nivel_combustivel,
  ADD COLUMN avarias_entrada TEXT NULL AFTER checklist_entrada;
