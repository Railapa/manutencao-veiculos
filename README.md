# Manutenção de Veículos

Aplicação web para registrar veículos e acompanhar o histórico de manutenções de cada um, com o total gasto.

## Funcionalidades

- Cadastrar, listar, editar e apagar veículos, com placa única e WhatsApp
- Abrir ordem de serviço com peças, mão de obra, diagnóstico e próxima revisão
- Acompanhar status (`orcamento`, `aprovado`, `em_execucao`, `pronto`, `entregue`) e pagamento direto no histórico
- Filtrar a oficina por execução, aprovação, prontos e revisão vencida
- Resumo com total gasto, total a receber e status ativo de cada veículo

## Tecnologias

**Front-end:** React, TypeScript, Vite, Tailwind CSS, React Router e Axios

**Back-end:** Node.js, Express, TypeScript e MySQL (mysql2)

## Como rodar

Pré-requisitos: Node.js e MySQL instalados.

1. Banco novo: execute `backend/database.sql` no MySQL.
   Banco que já existe: execute `backend/migrate.sql` uma vez. Ele adiciona placa, telefone e os campos da ordem de serviço sem recriar as tabelas. Veículos antigos recebem uma placa provisória `TMP-0001` (troque pela placa real) e o histórico já lançado entra como OS entregue e paga.
2. Back-end:
   ```bash
   cd backend
   cp .env.example .env   # preencha a senha do MySQL e, se publicar, o FRONTEND_URL
   npm install
   npm run dev            # http://localhost:3000
   ```
3. Front-end, em outro terminal:
   ```bash
   cd Frontend
   cp .env.example .env   # VITE_API_URL aponta para a API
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
| PATCH | `/maintenances/:id` | atualiza status, pagamento, observações e valores; o `custo` vira a soma de peças e mão de obra |
| GET | `/summary` | total gasto, total a receber e status ativo por veículo |
| GET | `/finance/summary` | faturado no mês, a receber e a divisão entre peças e mão de obra |
| GET | `/catalog` | lista o catálogo de preços |
| POST | `/catalog` | cadastra um item do catálogo |
| PUT | `/catalog/:id` | edita um item do catálogo |
| DELETE | `/catalog/:id` | apaga um item do catálogo |
