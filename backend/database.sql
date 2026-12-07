CREATE DATABASE IF NOT EXISTS manutencao_veiculos;
USE manutencao_veiculos;

CREATE TABLE IF NOT EXISTS vehicles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  marca VARCHAR(50) NOT NULL,
  modelo VARCHAR(100) NOT NULL,
  ano INT,
  km_atual INT
);

CREATE TABLE IF NOT EXISTS maintenances (
  id INT AUTO_INCREMENT PRIMARY KEY,
  veiculo_id INT NOT NULL,
  servico VARCHAR(100) NOT NULL,
  data_servico DATE NOT NULL,
  km INT,
  custo DECIMAL(10,2),
  FOREIGN KEY (veiculo_id) REFERENCES vehicles(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS reminders (
  id INT AUTO_INCREMENT PRIMARY KEY,
  veiculo_id INT NOT NULL,
  servico VARCHAR(100) NOT NULL,
  intervalo_km INT,
  intervalo_meses INT,
  FOREIGN KEY (veiculo_id) REFERENCES vehicles(id) ON DELETE CASCADE
);