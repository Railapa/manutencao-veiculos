import type { ReminderStatus } from "./types"

const RANK: Record<ReminderStatus, number> = {
  vencida: 0,
  em_breve: 1,
  sem_historico: 2,
  em_dia: 3,
}

export const STATUS_LABEL: Record<ReminderStatus, string> = {
  vencida: "Vencido",
  em_breve: "Em breve",
  sem_historico: "Sem histórico",
  em_dia: "Em dia",
}

export function formatDate(date: string) {
  const [year, month, day] = date.slice(0, 10).split("-")
  if (!year || !month || !day) return date
  return `${day}/${month}/${year}`
}

function todayISO() {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, "0")
  const day = String(now.getDate()).padStart(2, "0")
  return `${now.getFullYear()}-${month}-${day}`
}

function addDays(iso: string, days: number) {
  const [year, month, day] = iso.split("-").map(Number)
  const date = new Date(year, month - 1, day)
  date.setDate(date.getDate() + days)
  const nextMonth = String(date.getMonth() + 1).padStart(2, "0")
  const nextDay = String(date.getDate()).padStart(2, "0")
  return `${date.getFullYear()}-${nextMonth}-${nextDay}`
}

function worse(current: ReminderStatus, next: ReminderStatus) {
  return RANK[next] < RANK[current] ? next : current
}

export function prazoStatus(
  proximaData: string | null,
  kmServico: number | null,
  intervaloKm: number | null,
  kmAtual: number | null,
): ReminderStatus | null {
  const temData = Boolean(proximaData)
  const temIntervalo = intervaloKm !== null && intervaloKm > 0
  if (!temData && !temIntervalo) return null

  let status: ReminderStatus = "em_dia"

  if (proximaData) {
    const prazo = proximaData.slice(0, 10)
    const hoje = todayISO()
    if (prazo < hoje) status = "vencida"
    else if (prazo <= addDays(hoje, 30)) status = "em_breve"
  }

  const baseKm = kmServico ?? kmAtual
  if (temIntervalo && baseKm !== null && kmAtual !== null) {
    const falta = baseKm + (intervaloKm as number) - kmAtual
    if (falta <= 0) status = worse(status, "vencida")
    else if (falta <= 1000) status = worse(status, "em_breve")
  }

  return status
}

export function alertSummary(items: { status: ReminderStatus | null, servico: string }[]) {
  const vencidas = items.filter((item) => item.status === "vencida")
  const emBreve = items.filter((item) => item.status === "em_breve")

  if (vencidas.length === 1) {
    return { tone: "vencida" as const, text: `Vencido · ${sentence(vencidas[0].servico)}` }
  }
  if (vencidas.length > 1) {
    return { tone: "vencida" as const, text: `${vencidas.length} serviços vencidos` }
  }
  if (emBreve.length === 1) {
    return { tone: "em_breve" as const, text: `Em breve · ${sentence(emBreve[0].servico)}` }
  }
  if (emBreve.length > 1) {
    return { tone: "em_breve" as const, text: `${emBreve.length} serviços em breve` }
  }
  return null
}

function sentence(value: string) {
  const text = value.trim()
  if (!text) return value
  return text.charAt(0).toLocaleUpperCase("pt-BR") + text.slice(1)
}
