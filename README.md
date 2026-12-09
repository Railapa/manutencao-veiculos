# Manutenção de Veículos

Painel de oficina para cadastrar veículos, abrir ordens de serviço e acompanhar status, pagamento e revisões.

## Funcionalidades

- Cadastrar, listar, editar e apagar veículos, com placa única e WhatsApp
- Abrir uma ordem de serviço com título rápido, itens de peça ou mão de obra, vistoria de entrada, diagnóstico e alerta da próxima revisão
- Completar a descrição pelo catálogo de preços e guardar um item novo no catálogo
- Acompanhar o status (`orcamento`, `aprovado`, `em_execucao`, `pronto`, `entregue`) e o pagamento direto no histórico
- Imprimir o orçamento ou a OS em A4 e enviar o resumo pelo WhatsApp
- Filtrar a oficina por execução, aprovação, prontos, revisão vencida e pagamento pendente
- Ver o resumo de cada veículo (total gasto, a receber e status ativo) e o caixa do mês (faturado, a receber, peças e mão de obra)

## Tecnologias

**Front-end:** React, TypeScript, Vite, Tailwind CSS, React Router e Axios

**Back-end:** Node.js, Express, TypeScript e MySQL (mysql2)

## Como rodar

Pré-requisitos: Node.js e MySQL instalados.

1. Banco novo: execute `backend/database.sql` no MySQL. Ele cria as tabelas e um catálogo inicial de peças e serviços.
   Banco que já existe: execute, nesta ordem e uma vez cada,
   `backend/migrate.sql`, `backend/migrate-itens.sql` e `backend/migrate-catalog.sql`.
   O primeiro acrescenta placa, telefone e os campos da ordem de serviço. Veículos antigos recebem uma placa provisória `TMP-0001` (troque pela placa real) e o histórico já lançado entra como OS entregue e paga. Não rode o `UPDATE` desse arquivo de novo. Os dois seguintes criam os itens da OS e o catálogo, sem recriar as tabelas.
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
| GET | `/maintenances` | lista as ordens de serviço |
| GET | `/vehicles/:id/maintenances` | lista as ordens de um veículo |
| POST | `/vehicles/:id/maintenances` | abre uma ordem, com itens, vistoria, pagamento e próxima revisão |
| PATCH | `/maintenances/:id` | atualiza status, pagamento, observações e, quando enviados, os itens; o `custo` é a soma de peças e mão de obra |
| DELETE | `/maintenances/:id` | apaga uma ordem de serviço |
| GET | `/summary` | total gasto, total a receber e status ativo por veículo |
| GET | `/finance/summary` | faturado no mês, a receber e a divisão entre peças e mão de obra |
| GET | `/catalog` | lista o catálogo de preços |
| POST | `/catalog` | cadastra um item do catálogo |
| PUT | `/catalog/:id` | edita um item do catálogo |
| DELETE | `/catalog/:id` | apaga um item do catálogo |
