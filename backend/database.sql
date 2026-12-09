-- Banco novo. Se as tabelas já existem, não rode este arquivo:
-- use backend/migrate.sql para acrescentar placa, telefone e a ordem de serviço.

CREATE DATABASE IF NOT EXISTS manutencao_veiculos;
USE manutencao_veiculos;

CREATE TABLE IF NOT EXISTS vehicles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  cliente VARCHAR(120),
  placa VARCHAR(8) NOT NULL,
  telefone VARCHAR(20),
  marca VARCHAR(50) NOT NULL,
  modelo VARCHAR(100) NOT NULL,
  ano INT,
  km_atual INT,
  UNIQUE KEY uq_vehicles_placa (placa)
);

CREATE TABLE IF NOT EXISTS maintenances (
  id INT AUTO_INCREMENT PRIMARY KEY,
  veiculo_id INT NOT NULL,
  servico VARCHAR(100) NOT NULL,
  data_servico DATE NOT NULL,
  km INT,
  custo DECIMAL(10,2),
  proxima_data DATE,
  intervalo_km INT,
  status ENUM('orcamento', 'aprovado', 'em_execucao', 'pronto', 'entregue') NOT NULL DEFAULT 'orcamento',
  valor_pecas DECIMAL(10,2) NOT NULL DEFAULT 0,
  valor_mao_de_obra DECIMAL(10,2) NOT NULL DEFAULT 0,
  observacoes TEXT,
  pago TINYINT(1) NOT NULL DEFAULT 0,
  forma_pagamento VARCHAR(40),
  nivel_combustivel VARCHAR(20),
  checklist_entrada JSON,
  avarias_entrada TEXT,
  FOREIGN KEY (veiculo_id) REFERENCES vehicles(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS maintenance_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  maintenance_id INT NOT NULL,
  descricao VARCHAR(150) NOT NULL,
  tipo ENUM('peca', 'mao_de_obra') NOT NULL,
  quantidade INT NOT NULL DEFAULT 1,
  valor_unitario DECIMAL(10,2) NOT NULL,
  FOREIGN KEY (maintenance_id) REFERENCES maintenances(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS catalog_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  descricao VARCHAR(150) NOT NULL,
  tipo ENUM('peca', 'mao_de_obra') NOT NULL,
  preco_padrao DECIMAL(10,2) NOT NULL DEFAULT 0
);

INSERT INTO catalog_items (descricao, tipo, preco_padrao)
SELECT seed.descricao, seed.tipo, seed.preco_padrao
FROM (
  SELECT 'Troca de óleo 5W30' AS descricao, 'peca' AS tipo, 89.90 AS preco_padrao
  UNION ALL SELECT 'Filtro de óleo', 'peca', 35.00
  UNION ALL SELECT 'Filtro de ar', 'peca', 45.00
  UNION ALL SELECT 'Alinhamento e balanceamento', 'mao_de_obra', 120.00
  UNION ALL SELECT 'Pastilha de freio dianteira', 'peca', 180.00
  UNION ALL SELECT 'Mão de obra troca de óleo', 'mao_de_obra', 60.00
) AS seed
WHERE NOT EXISTS (
  SELECT 1 FROM catalog_items AS atual WHERE atual.descricao = seed.descricao
);

CREATE TABLE IF NOT EXISTS reminders (
  id INT AUTO_INCREMENT PRIMARY KEY,
  veiculo_id INT NOT NULL,
  servico VARCHAR(100) NOT NULL,
  intervalo_km INT,
  intervalo_meses INT,
  FOREIGN KEY (veiculo_id) REFERENCES vehicles(id) ON DELETE CASCADE
);
