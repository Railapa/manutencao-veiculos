import { formatDate } from "./reminders"
import type { Maintenance, OsStatus } from "./types"

export const OS_STATUSES: { value: OsStatus, label: string }[] = [
  { value: "orcamento", label: "Orçamento" },
  { value: "aprovado", label: "Aprovado" },
  { value: "em_execucao", label: "Em execução" },
  { value: "pronto", label: "Pronto" },
  { value: "entregue", label: "Entregue" },
]

export const OS_LABEL: Record<OsStatus, string> = {
  orcamento: "Orçamento",
  aprovado: "Aprovado",
  em_execucao: "Em execução",
  pronto: "Pronto",
  entregue: "Entregue",
}

const ACTIVE_RANK: Record<OsStatus, number> = {
  em_execucao: 0,
  pronto: 1,
  aprovado: 2,
  orcamento: 3,
  entregue: 4,
}

export const FORMAS_PAGAMENTO = ["Dinheiro", "PIX", "Débito", "Crédito", "Boleto", "Transferência"] as const

export function isOsStatus(value: string): value is OsStatus {
  return OS_STATUSES.some((item) => item.value === value)
}

export function activeStatus(items: { status: OsStatus, data_servico: string, id: number }[]) {
  const open = items.filter((item) => item.status !== "entregue")
  if (open.length === 0) return null
  open.sort((a, b) => (
    ACTIVE_RANK[a.status] - ACTIVE_RANK[b.status]
    || b.data_servico.localeCompare(a.data_servico)
    || b.id - a.id
  ))
  return open[0]?.status ?? null
}

export function normalizePlaca(value: string) {
  const raw = value.toUpperCase().replace(/[^A-Z0-9]/g, "")
  if (raw.length !== 7) return value.trim().toUpperCase()
  return `${raw.slice(0, 3)}-${raw.slice(3)}`
}

export function isValidPlaca(value: string) {
  return /^[A-Z]{3}-[0-9][A-Z0-9][0-9]{2}$/.test(normalizePlaca(value))
}

export function phoneDigits(value: string) {
  return value.replace(/\D/g, "")
}

export function isValidTelefone(value: string) {
  if (value.trim() === "") return true
  const digits = phoneDigits(value)
  return digits.length >= 10 && digits.length <= 13
}

export function formatPhone(value: string | null) {
  if (!value) return ""
  let digits = phoneDigits(value)
  if (digits.startsWith("55") && digits.length > 11) digits = digits.slice(2)
  if (digits.length === 11) return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`
  if (digits.length === 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`
  return value
}

export function whatsappLink(value: string | null) {
  if (!value) return null
  const digits = phoneDigits(value)
  if (digits.length < 10) return null
  const withCountry = digits.startsWith("55") ? digits : `55${digits}`
  return `https://wa.me/${withCountry}`
}

export function formatMoney(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
}

export function capitalizeFirst(value: string) {
  const text = value.trim()
  if (!text) return value
  return text.charAt(0).toLocaleUpperCase("pt-BR") + text.slice(1)
}

export function featuredMaintenance(items: Maintenance[]) {
  if (items.length === 0) return null
  const open = items.filter((item) => item.status !== "entregue")
  const pool = open.length > 0 ? open : items
  return [...pool].sort((a, b) => (
    ACTIVE_RANK[a.status] - ACTIVE_RANK[b.status]
    || b.data_servico.localeCompare(a.data_servico)
    || b.id - a.id
  ))[0] ?? null
}

export function osWhatsappLink(
  telefone: string | null,
  vehicle: { marca: string, modelo: string, placa: string },
  item: Maintenance,
) {
  const base = whatsappLink(telefone)
  if (!base) return null

  const revisao = [
    item.proxima_data ? formatDate(item.proxima_data) : "",
    item.intervalo_km ? `${item.intervalo_km.toLocaleString("pt-BR")} km` : "",
  ].filter(Boolean)

  const lines = [
    `${capitalizeFirst(vehicle.marca)} ${capitalizeFirst(vehicle.modelo)} - ${vehicle.placa}`,
    `Serviço: ${capitalizeFirst(item.servico)}`,
    `Diagnóstico: ${item.observacoes?.trim() || "—"}`,
    ...(item.itens.length > 0
      ? ["Itens:", ...item.itens.map((line) => {
        const tipo = line.tipo === "peca" ? "Peça" : "Mão de obra"
        const linha = line.quantidade * line.valor_unitario
        return `- ${line.descricao} (${tipo}) ${line.quantidade} x ${formatMoney(line.valor_unitario)} = ${formatMoney(linha)}`
      })]
      : [
        `Peças: ${formatMoney(item.valor_pecas)}`,
        `Mão de obra: ${formatMoney(item.valor_mao_de_obra)}`,
      ]),
    `Total: ${item.custo === null ? "—" : formatMoney(item.custo)}`,
    `Status: ${OS_LABEL[item.status]}`,
  ]
  if (item.km !== null) lines.push(`Km do serviço: ${item.km.toLocaleString("pt-BR")}`)
  if (revisao.length > 0) lines.push(`Próxima revisão: ${revisao.join(" · ")}`)
  return `${base}?text=${encodeURIComponent(lines.join("\n"))}`
}

export function formatKm(value: number | null) {
  if (value === null) return "Não informada"
  return `${value.toLocaleString("pt-BR")} km`
}

export function matchesVehicleQuery(
  vehicle: { marca: string, modelo: string, cliente: string | null, placa: string, telefone: string | null },
  query: string,
) {
  const termo = query.trim().toLocaleLowerCase("pt-BR")
  if (!termo) return true
  const compact = (value: string) => value.toLocaleLowerCase("pt-BR").replace(/[^a-z0-9]/g, "")
  const needle = compact(termo)
  const haystack = compact(`${vehicle.marca} ${vehicle.modelo} ${vehicle.cliente ?? ""} ${vehicle.placa}`)
  if (needle && haystack.includes(needle)) return true
  const digits = termo.replace(/\D/g, "")
  if (digits.length >= 3 && phoneDigits(vehicle.telefone ?? "").includes(digits)) return true
  return false
}
