export type OsStatus = "orcamento" | "aprovado" | "em_execucao" | "pronto" | "entregue"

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
