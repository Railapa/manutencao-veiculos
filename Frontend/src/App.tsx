import { useEffect, useState } from "react"
import axios from "axios"
import { CatalogModal } from "./components/CatalogModal"
import { VehicleCard } from "./components/VehicleCard"
import { VehicleModal } from "./components/VehicleModal"
import type { FinanceSummary, Maintenance, OsStatus, Vehicle, VehicleSummary } from "./types"
import { VehicleForm } from "./components/VehicleForm"
import { API } from "./api"
import { prazoStatus } from "./reminders"
import { featuredMaintenance, formatMoney, matchesVehicleQuery } from "./workshop"

type FleetFilter = "todos" | "em_execucao" | "orcamento" | "pronto" | "vencida" | "pendente"

const FILTERS: { id: FleetFilter, label: string }[] = [
  { id: "todos", label: "Todos" },
  { id: "em_execucao", label: "Em execução" },
  { id: "orcamento", label: "Aguardando aprovação" },
  { id: "pronto", label: "Prontos" },
  { id: "vencida", label: "Revisão vencida" },
  { id: "pendente", label: "Pagamento pendente" },
]

function App() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [summaries, setSummaries] = useState<VehicleSummary[]>([])
  const [maintenances, setMaintenances] = useState<Maintenance[]>([])
  const [maintenanceError, setMaintenanceError] = useState("")
  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState<FleetFilter>("todos")
  const [finance, setFinance] = useState<FinanceSummary | null>(null)
  const [catalogOpen, setCatalogOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [showFinance, setShowFinance] = useState(false)

  useEffect(() => {
    async function callAPI() {
      try {
        const [response, responseSummary, responseFinance] = await Promise.all([
          axios.get<Vehicle[]>(`${API}/vehicles`),
          axios.get<VehicleSummary[]>(`${API}/summary`),
          axios.get<FinanceSummary>(`${API}/finance/summary`),
        ])
        setSummaries(responseSummary.data)
        setFinance(responseFinance.data)
        setVehicles(response.data)

        try {
          const responseMaintenances = await axios.get<Maintenance[]>(`${API}/maintenances`)
          setMaintenances(responseMaintenances.data)
          setMaintenanceError("")
        } catch (err) {
          console.error(err)
          setMaintenanceError("Não foi possível carregar os prazos.")
        }
      } catch (err) {
        setError("Não foi possível carregar os veículos")
        console.error(err)
      } finally {
        setLoading(false)
      }
    }

    callAPI()
  }, [])

  function addVehicle(newVehicle: Vehicle) {
    setVehicles((atuais) => [...atuais, newVehicle])
    setSummaries((atuais) => {
      if (atuais.some((item) => item.veiculo_id === newVehicle.id)) return atuais
      return [...atuais, {
        veiculo_id: newVehicle.id,
        total_manutencoes: 0,
        total_gasto: 0,
        total_pendente: 0,
        status_ativo: null,
      }]
    })
  }

  function removeVehicle(id: number) {
    setVehicles((atuais) => atuais.filter((item) => item.id !== id))
    setMaintenances((atuais) => atuais.filter((item) => item.veiculo_id !== id))
    setSummaries((atuais) => atuais.filter((item) => item.veiculo_id !== id))
  }

  function updateVehicle(vehicleEdited: Vehicle) {
    setVehicles((atuais) => atuais.map((item) => (
      item.id === vehicleEdited.id ? vehicleEdited : item
    )))
  }

  const prazos = maintenances.map((item) => ({
    veiculo_id: item.veiculo_id,
    servico: item.servico,
    status: prazoStatus(
      item.proxima_data,
      item.km,
      item.intervalo_km,
      vehicles.find((vehicle) => vehicle.id === item.veiculo_id)?.km_atual ?? null,
    ),
  }))

  function statusOf(vehicleId: number): OsStatus | null {
    return summaries.find((item) => item.veiculo_id === vehicleId)?.status_ativo ?? null
  }

  function isOverdue(vehicleId: number) {
    return prazos.some((item) => item.veiculo_id === vehicleId && item.status === "vencida")
  }

  function pendingOf(vehicleId: number) {
    return Number(summaries.find((item) => item.veiculo_id === vehicleId)?.total_pendente ?? 0)
  }

  function matchesFilter(vehicleId: number, current: FleetFilter) {
    if (current === "todos") return true
    if (current === "vencida") return isOverdue(vehicleId)
    if (current === "pendente") return pendingOf(vehicleId) > 0
    return statusOf(vehicleId) === current
  }

  function urgency(vehicleId: number) {
    const itens = prazos.filter((item) => item.veiculo_id === vehicleId)
    if (itens.some((item) => item.status === "vencida")) return 0
    if (itens.some((item) => item.status === "em_breve")) return 1
    return 2
  }

  const emExecucao = vehicles.filter((item) => statusOf(item.id) === "em_execucao").length
  const prontos = vehicles.filter((item) => statusOf(item.id) === "pronto").length
  const vencidas = vehicles.filter((item) => isOverdue(item.id)).length
  const aguardando = vehicles.filter((item) => statusOf(item.id) === "orcamento").length
  const pendentes = vehicles.filter((item) => pendingOf(item.id) > 0).length

  function countOf(id: FleetFilter) {
    if (id === "todos") return vehicles.length
    if (id === "em_execucao") return emExecucao
    if (id === "pronto") return prontos
    if (id === "orcamento") return aguardando
    if (id === "pendente") return pendentes
    return vencidas
  }

  const visiveis = vehicles
    .filter((item) => matchesFilter(item.id, filter) && matchesVehicleQuery(item, query))
    .sort((a, b) => urgency(a.id) - urgency(b.id) || a.modelo.localeCompare(b.modelo, "pt-BR") || a.placa.localeCompare(b.placa))

  const ready = !loading && !error

  return (
    <section className="page">
      <div className="shell">
        <header className="topbar">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true" />
            <div>
              <p className="kicker">Painel operacional</p>
              <h1>Oficina</h1>
            </div>
          </div>

          <div className="topbar-side">
            <button type="button" className="btn-ghost btn-small" onClick={() => setCatalogOpen(true)}>
              Catálogo de preços
            </button>
            <button type="button" className="btn" onClick={() => setCreating(true)}>
              + Novo veículo
            </button>
            {ready && (
              <div className="stats">
                <button type="button" className={filter === "todos" ? "stat is-active" : "stat"} aria-pressed={filter === "todos"} onClick={() => setFilter("todos")}>
                  <strong className="mono">{vehicles.length}</strong>
                  <span>Veículos</span>
                </button>
                <button type="button" className={filter === "em_execucao" ? "stat is-active" : "stat"} aria-pressed={filter === "em_execucao"} onClick={() => setFilter("em_execucao")}>
                  <strong className="mono stat-work">{emExecucao}</strong>
                  <span>Em execução</span>
                </button>
                <button type="button" className={filter === "pronto" ? "stat is-active" : "stat"} aria-pressed={filter === "pronto"} onClick={() => setFilter("pronto")}>
                  <strong className="mono stat-ready">{prontos}</strong>
                  <span>Prontos</span>
                </button>
                <button type="button" className={filter === "vencida" ? "stat is-active" : "stat"} aria-pressed={filter === "vencida"} onClick={() => setFilter("vencida")}>
                  <strong className={vencidas > 0 ? "mono stat-alert" : "mono"}>{vencidas}</strong>
                  <span>Revisões vencidas</span>
                </button>
              </div>
            )}
          </div>
        </header>

        {ready && finance && (
          <div className="finance-toggle-row">
            <button
              type="button"
              className="btn-text"
              aria-expanded={showFinance}
              onClick={() => setShowFinance((aberto) => !aberto)}
            >
              {showFinance ? "Ocultar resumo financeiro" : "Ver resumo financeiro"}
            </button>
          </div>
        )}

        {ready && finance && showFinance && (
          <section className="finance-strip" aria-label="Caixa da oficina">
            <article>
              <span>Faturado no mês</span>
              <strong className="mono">{formatMoney(finance.faturado_mes)}</strong>
            </article>
            <button
              type="button"
              className={filter === "pendente" ? "is-active" : undefined}
              aria-pressed={filter === "pendente"}
              onClick={() => setFilter("pendente")}
            >
              <span>A receber</span>
              <strong className="mono">{formatMoney(finance.total_a_receber)}</strong>
            </button>
            <article>
              <span>Peças</span>
              <strong className="mono">{formatMoney(finance.total_pecas)}</strong>
            </article>
            <article>
              <span>Mão de obra</span>
              <strong className="mono">{formatMoney(finance.total_mao_de_obra)}</strong>
            </article>
          </section>
        )}

        {ready && vehicles.length > 0 && (
          <div className="toolbar">
            <label className="search">
              Buscar
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                type="search"
                placeholder="Placa, telefone, cliente, marca ou modelo"
              />
            </label>
            <div className="filters" role="tablist" aria-label="Filtro da oficina">
              {FILTERS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={filter === item.id}
                  className={filter === item.id ? "pill is-active" : "pill"}
                  onClick={() => setFilter(item.id)}
                >
                  {item.label}
                  <em>{countOf(item.id)}</em>
                </button>
              ))}
            </div>
          </div>
        )}

        {error && <p className="banner">{error}</p>}
        {!error && maintenanceError && <p className="banner">{maintenanceError}</p>}

        <div className="fleet">
          {loading && <p className="note">Carregando a lista...</p>}

          {!loading && !error && vehicles.length === 0 && (
            <p className="note">Nenhum veículo na oficina ainda.</p>
          )}

          {ready && vehicles.length > 0 && visiveis.length === 0 && (
            <p className="note">
              {query.trim() ? "Nenhum veículo encontrado nessa busca." : "Nenhum veículo neste filtro."}
            </p>
          )}

          {visiveis.map((item) => (
            <VehicleCard
              vehicle={item}
              key={item.id}
              onDelete={removeVehicle}
              onUpdate={updateVehicle}
              summary={summaries.find((entry) => entry.veiculo_id === item.id)}
              reminders={prazos.filter((prazo) => prazo.veiculo_id === item.id)}
              os={featuredMaintenance(maintenances.filter((entry) => entry.veiculo_id === item.id))}
            />
          ))}
        </div>
      </div>
      {creating && (
        <VehicleModal title="Novo veículo" onClose={() => setCreating(false)}>
          <VehicleForm
            embedded
            onSaved={(vehicle) => {
              addVehicle(vehicle)
              setCreating(false)
            }}
          />
        </VehicleModal>
      )}
      {catalogOpen && (
        <CatalogModal
          onClose={() => setCatalogOpen(false)}
          onChange={() => window.dispatchEvent(new Event("catalog-updated"))}
        />
      )}
    </section>
  )
}

export default App
