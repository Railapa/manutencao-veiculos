import { useEffect, useState } from "react"
import axios from "axios"
import { VehicleCard } from "./components/VehicleCard"
import type { Vehicle, VehicleSummary } from "./types"
import { VehicleForm } from "./components/VehicleForm"
import { API } from "./api"

function App() {

  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [summaries, setSummaries] = useState<VehicleSummary[]>([])

  useEffect(() => {
    async function callAPI() {
      try {
        const response = await axios.get<Vehicle[]>(`${API}/vehicles`)
        const responseSumary = await axios.get<VehicleSummary[]>(`${API}/summary`)
        setSummaries(responseSumary.data)
        setVehicles(response.data)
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
  }

  function updateVehicle(vehicleEdited: Vehicle){
    setVehicles((atuais) => (
      atuais.map((item) => (
        item.id === vehicleEdited.id ? vehicleEdited : item
      ))
    ))
  }

  return (
    <section className="min-h-screen bg-gray-100 px-4 py-8">
      <div className="mx-auto max-w-6xl">
        <header className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Meus Veículos</h1>
          {!loading && !error && (
            <p className="mt-1 text-gray-500">
              {vehicles.length}{" "}
              {vehicles.length === 1 ? "veículo cadastrado" : "veículos cadastrados"}
            </p>
          )}
        </header>

        {loading && <p className="text-gray-500">Carregando...</p>}

        {error && (
          <p className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
            {error}
          </p>
        )}

        <VehicleForm onSaved={addVehicle} />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {vehicles.map((item) => (
            <VehicleCard vehicle={item} key={item.id} onDelete={removeVehicle} onUpdate={updateVehicle} summary={summaries.find((s) => s.veiculo_id === item.id)} />
          ))}
        </div>
      </div>
    </section>
  )
}

export default App
