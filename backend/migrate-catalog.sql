-- Catálogo de serviços e peças frequentes, para o MySQL que já existe.
-- Rode uma vez:
--   USE manutencao_veiculos;
--   SOURCE backend/migrate-catalog.sql

USE manutencao_veiculos;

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
