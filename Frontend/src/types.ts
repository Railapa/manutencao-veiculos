export type OsStatus = "orcamento" | "aprovado" | "em_execucao" | "pronto" | "entregue"

export type ItemTipo = "peca" | "mao_de_obra"

export type CatalogItem = {
  id: number,
  descricao: string,
  tipo: ItemTipo,
  preco_padrao: number,
}

export type MaintenanceItem = {
  id: number,
  descricao: string,
  tipo: ItemTipo,
  quantidade: number,
  valor_unitario: number,
}

export type ChecklistEntrada = {
  estepe: boolean,
  macaco: boolean,
  documentos: boolean,
  pertences: boolean,
}

export type Vehicle = {
  id: number,
  cliente: string | null,
  placa: string,
  telefone: string | null,
  marca: string,
  modelo: string,
  ano: number | null,
  km_atual: number | null,
}

export type Maintenance = {
  id: number,
  veiculo_id: number,
  servico: string,
  data_servico: string,
  km: number | null,
  custo: number | null,
  proxima_data: string | null,
  intervalo_km: number | null,
  status: OsStatus,
  valor_pecas: number,
  valor_mao_de_obra: number,
  observacoes: string | null,
  pago: boolean,
  forma_pagamento: string | null,
  nivel_combustivel: string | null,
  checklist_entrada: ChecklistEntrada | null,
  avarias_entrada: string | null,
  itens: MaintenanceItem[],
}

export type FinanceSummary = {
  faturado_mes: number,
  total_a_receber: number,
  total_pecas: number,
  total_mao_de_obra: number,
}

export type VehicleSummary = {
  veiculo_id: number,
  total_manutencoes: number,
  total_gasto: number,
  total_pendente: number,
  status_ativo: OsStatus | null,
}

export type ReminderStatus = "vencida" | "em_breve" | "sem_historico" | "em_dia"

export type Reminder = {
  id: number,
  veiculo_id: number,
  servico: string,
  intervalo_km: number | null,
  intervalo_meses: number | null,
  km_atual: number | null,
  ultima_data: string | null,
  proxima_data: string | null,
  proximo_km: number | string | null,
  status: ReminderStatus,
}
