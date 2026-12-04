# Manutenção de Veículos

Aplicação web para registrar veículos e acompanhar o histórico de manutenções de cada um, com o total gasto.

## Funcionalidades

- Cadastrar, listar, editar e apagar veículos
- Registrar e apagar manutenções de cada veículo
- Resumo na página do veículo: total gasto, quantidade e data da última manutenção
- Totais de cada veículo na lista inicial
- Validação dos formulários e tratamento de erros da API

## Tecnologias

**Front-end:** React, TypeScript, Vite, Tailwind CSS, React Router e Axios

**Back-end:** Node.js, Express, TypeScript e MySQL (mysql2)

## Como rodar

Pré-requisitos: Node.js e MySQL instalados.

1. Crie o banco executando o arquivo `backend/database.sql` no MySQL.
2. Back-end:
   ```bash
   cd backend
   cp .env.example .env   # preencha a senha do seu MySQL
   npm install
   npm run dev            # http://localhost:3000
   ```
3. Front-end, em outro terminal:
   ```bash
   cd Frontend
   npm install
   npm run dev            # http://localhost:5173
   ```

## API

| Método | Rota | O que faz |
|---|---|---|
| GET | `/vehicles` | lista os veículos |
| GET | `/vehicles/:id` | busca um veículo |
| POST | `/vehicles` | cadastra um veículo |
| PUT | `/vehicles/:id` | edita um veículo |
| DELETE | `/vehicles/:id` | apaga um veículo (e suas manutenções) |
| GET | `/vehicles/:id/maintenances` | lista as manutenções de um veículo |
| POST | `/vehicles/:id/maintenances` | cadastra uma manutenção |
| DELETE | `/maintenances/:id` | apaga uma manutenção |
| GET | `/summary` | total gasto e quantidade de manutenções por veículo |
