-- Migração única do MySQL já existente. Não apaga dados e não recria tabelas.
-- No cliente MySQL, dentro da pasta do projeto:
--   USE manutencao_veiculos;
--   SOURCE backend/migrate.sql
-- Se um ALTER avisar que a coluna ou o índice já existe, essa etapa já foi aplicada.
-- Não rode o UPDATE final de novo: ele fecha o histórico antigo que ainda está em orçamento.

USE manutencao_veiculos;

ALTER TABLE vehicles
  ADD COLUMN placa VARCHAR(8) NULL AFTER cliente,
  ADD COLUMN telefone VARCHAR(20) NULL AFTER placa;

UPDATE vehicles
SET placa = CONCAT('TMP-', LPAD(id, 4, '0'))
WHERE placa IS NULL OR TRIM(placa) = '';

ALTER TABLE vehicles
  MODIFY COLUMN placa VARCHAR(8) NOT NULL;

ALTER TABLE vehicles
  ADD UNIQUE KEY uq_vehicles_placa (placa);

ALTER TABLE maintenances
  ADD COLUMN status ENUM('orcamento', 'aprovado', 'em_execucao', 'pronto', 'entregue') NOT NULL DEFAULT 'orcamento' AFTER intervalo_km,
  ADD COLUMN valor_pecas DECIMAL(10,2) NOT NULL DEFAULT 0 AFTER status,
  ADD COLUMN valor_mao_de_obra DECIMAL(10,2) NOT NULL DEFAULT 0 AFTER valor_pecas,
  ADD COLUMN observacoes TEXT NULL AFTER valor_mao_de_obra,
  ADD COLUMN pago TINYINT(1) NOT NULL DEFAULT 0 AFTER observacoes,
  ADD COLUMN forma_pagamento VARCHAR(40) NULL AFTER pago;

-- Histórico que já existia vira OS entregue e paga.
-- O valor que estava em custo passa para mão de obra, e o custo continua a soma dos dois.
UPDATE maintenances
SET valor_pecas = 0,
    valor_mao_de_obra = COALESCE(custo, 0),
    custo = COALESCE(custo, 0),
    status = 'entregue',
    pago = 1
WHERE status = 'orcamento'
  AND valor_pecas = 0
  AND valor_mao_de_obra = 0;
