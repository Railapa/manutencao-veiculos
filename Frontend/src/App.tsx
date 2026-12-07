import { useEffect, useState } from "react"
import axios from "axios"
import { VehicleCard } from "./components/VehicleCard"
import type { Maintenance, Vehicle, VehicleSummary } from "./types"
import { VehicleForm } from "./components/VehicleForm"
import { API } from "./api"
import { alertSummary, prazoStatus } from "./reminders"

function App() {

  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [summaries, setSummaries] = useState<VehicleSummary[]>([])
  const [maintenances, setMaintenances] = useState<Maintenance[]>([])
  const [maintenanceError, setMaintenanceError] = useState("")
  const [query, setQuery] = useState("")

  useEffect(() => {
    async function callAPI() {
      try {
        const [response, responseSumary] = await Promise.all([
          axios.get<Vehicle[]>(`${API}/vehicles`),
          axios.get<VehicleSummary[]>(`${API}/summary`),
        ])
        setSummaries(responseSumary.data)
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

  function addVehicle(newVehicle: Vehicle){
    setVehicles((atuais) => [...atuais, newVehicle])
  }

  function removeVehicle(id: number){
    setVehicles((atuais) => atuais.filter((item) => item.id !== id))
    setMaintenances((atuais) => atuais.filter((item) => item.veiculo_id !== id))
  }

  function updateVehicle(vehicleEdited: Vehicle){
    setVehicles((atuais) => (
      atuais.map((item) => (
        item.id === vehicleEdited.id ? vehicleEdited : item
      ))
    ))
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
  const prazoDaLista = alertSummary(prazos)

  function urgency(vehicleId: number) {
    const itens = prazos.filter((item) => item.veiculo_id === vehicleId)
    if (itens.some((item) => item.status === "vencida")) return 0
    if (itens.some((item) => item.status === "em_breve")) return 1
    return 2
  }

  const termo = query.trim().toLocaleLowerCase("pt-BR")
  const visiveis = vehicles
    .filter((item) => {
      if (!termo) return true
      return `${item.marca} ${item.modelo} ${item.cliente ?? ""}`.toLocaleLowerCase("pt-BR").includes(termo)
    })
    .sort((a, b) => urgency(a.id) - urgency(b.id) || a.modelo.localeCompare(b.modelo, "pt-BR"))

  return (
    <section className="page">
      <div className="shell">
        <header className="masthead">
          <p className="kicker">Oficina particular</p>
          <div className="masthead-row">
            <h1>Meus veículos</h1>
            {!loading && !error && (
              <p className="count">
                {vehicles.length}{" "}
                {vehicles.length === 1 ? "veículo cadastrado" : "veículos cadastrados"}
                {prazoDaLista && (
                  <span className={`count-alert ${prazoDaLista.tone}`}>
                    {prazoDaLista.text}
                  </span>
                )}
              </p>
            )}
          </div>
        </header>

        {error && <p className="banner">{error}</p>}
        {!error && maintenanceError && <p className="banner">{maintenanceError}</p>}

        <div className="home-layout">
          <VehicleForm onSaved={addVehicle} />

          <div className="fleet">
            {loading && <p className="note">Carregando a lista...</p>}

            {!loading && !error && vehicles.length > 0 && (
              <label className="field fleet-search">
                Buscar
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  type="search"
                  placeholder="Cliente, marca ou modelo"
                />
              </label>
            )}

            {!loading && !error && vehicles.length === 0 && (
              <p className="note">Nenhum veículo por aqui ainda.</p>
            )}

            {!loading && !error && vehicles.length > 0 && visiveis.length === 0 && (
              <p className="note">Nenhum veículo com esse nome.</p>
            )}

            {visiveis.map((item) => (
              <VehicleCard
                vehicle={item}
                key={item.id}
                onDelete={removeVehicle}
                onUpdate={updateVehicle}
                summary={summaries.find((s) => s.veiculo_id === item.id)}
                reminders={prazos.filter((prazo) => prazo.veiculo_id === item.id)}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

export default App
