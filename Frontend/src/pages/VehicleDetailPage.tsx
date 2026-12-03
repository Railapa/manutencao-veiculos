import { useEffect, useState } from "react"
import { useParams, Link } from "react-router-dom"
import type { Maintenance, Vehicle } from "../types"
import axios from "axios"
import { API } from "../api"
import { MaintenanceForm } from "../components/MaintenanceForm"

function formatDate(date: string) {
    const dateSplit = date.split('-')
    const dateReverse = dateSplit.reverse()
    return dateReverse.join('/')
}

export const VehicleDetailPage = () => {

    const { id } = useParams()
    const [vehicle, setVehicle] = useState<Vehicle | null>(null)
    const [maintenances, setMaintenances] = useState<Maintenance[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")
    const [deleteError, setDeleteError] = useState("")
    const [deletingId, setDeletingId] = useState<number | null>(null)

    useEffect(() => {
        async function pageMaintenances() {
            if (!id) return

            setLoading(true)
            setError("")

            try {
                const getVehicleID = await axios.get<Vehicle>(`${API}/vehicles/${id}`)
                const getVehicleMaintenanceID = await axios.get<Maintenance[]>(`${API}/vehicles/${id}/maintenances`)
                setVehicle(getVehicleID.data)
                setMaintenances(getVehicleMaintenanceID.data)
            } catch (err) {
                setError("Não foi possível carregar o veículo.")
                console.error(err)
            } finally {
                setLoading(false)
            }
        }

        pageMaintenances()
    }, [id])

    function addMaintenance(newMaintenance: Maintenance) {
        setMaintenances((atuais) => [...atuais, newMaintenance].sort((a, b) => b.data_servico.localeCompare(a.data_servico)))
    }

    function deleteMaintenance(maintenanceId: number) {
        setMaintenances((atuais) => atuais.filter((t) => t.id !== maintenanceId))
    }

    async function handleDeleteMaintenance(maintenance: Maintenance) {
        const confirmDeleteMaintenance = confirm(`Tem certeza que deseja apagar o serviço ${maintenance.servico} do dia ${formatDate(maintenance.data_servico)}?`)
        if (confirmDeleteMaintenance === false) return
        setDeleteError("")
        setDeletingId(maintenance.id)

        try {
            await axios.delete(`${API}/maintenances/${maintenance.id}`)
            deleteMaintenance(maintenance.id)
        } catch (err) {
            console.error(err)
            setDeleteError('Erro ao remover o serviço do histórico de manutenções')
        } finally {
            setDeletingId(null)
        }
    }

    const totalCost = maintenances.reduce((soma, item) => soma + (item.custo ?? 0), 0)
    const lastDate = maintenances[0]?.data_servico

    return (
        <main className="min-h-screen bg-gray-100 px-4 py-8">
            <div className="mx-auto max-w-4xl">
                <Link to="/" className="text-sm font-semibold text-orange-600 hover:underline">
                    ← Voltar para os veículos
                </Link>

                {loading && <p className="mt-6 text-gray-500">Carregando...</p>}

                {error && (
                    <p className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
                        {error}
                    </p>
                )}

                {vehicle && (
                    <>
                        <header className="mb-8 mt-4">
                            <p className="text-xs font-semibold uppercase tracking-wide text-orange-600">
                                {vehicle.marca}
                            </p>
                            <h1 className="text-3xl font-bold text-gray-900">{vehicle.modelo}</h1>
                            <p className="mt-1 text-gray-500">
                                {vehicle.ano ?? "Ano não informado"} ·{" "}
                                {vehicle.km_atual === null
                                    ? "Km não informada"
                                    : `${vehicle.km_atual.toLocaleString("pt-BR")} km`}
                            </p>
                        </header>

                        <section className="mb-8 grid gap-4 sm:grid-cols-3">
                            <div className="rounded-xl bg-white p-5 shadow-sm">
                                <p className="text-xs text-gray-400">Total gasto</p>
                                <p className="text-2xl font-bold text-gray-900">
                                    {totalCost.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                                </p>
                            </div>

                            <div className="rounded-xl bg-white p-5 shadow-sm">
                                <p className="text-xs text-gray-400">Manutenções</p>
                                <p className="text-2xl font-bold text-gray-900">{maintenances.length}</p>
                            </div>

                            <div className="rounded-xl bg-white p-5 shadow-sm">
                                <p className="text-xs text-gray-400">Última manutenção</p>
                                <p className="text-2xl font-bold text-gray-900">
                                    {lastDate ? formatDate(lastDate) : "—"}
                                </p>
                            </div>
                        </section>

                        <MaintenanceForm vehicleId={vehicle.id} onSaved={addMaintenance} />

                        <section className="rounded-xl bg-white p-5 shadow-sm">
                            <h2 className="mb-4 text-lg font-bold text-gray-900">
                                Histórico de manutenções
                            </h2>

                            {deleteError && (
                                <p className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                                    {deleteError}
                                </p>
                            )}

                            {maintenances.length === 0 ? (
                                <p className="text-gray-500">Nenhuma manutenção registrada.</p>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-sm">
                                        <thead>
                                            <tr className="border-b border-gray-200 text-gray-500">
                                                <th className="py-2 pr-4 font-medium">Data</th>
                                                <th className="py-2 pr-4 font-medium">Serviço</th>
                                                <th className="py-2 pr-4 font-medium">Km</th>
                                                <th className="py-2 text-right font-medium">Custo</th>
                                                <th className="py-2 pl-4 text-right font-medium">
                                                    <span>Ações</span>
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {maintenances.map((m) => (
                                                <tr key={m.id} className="border-b border-gray-100 last:border-0">
                                                    <td className="py-3 pr-4 text-gray-700">
                                                        {formatDate(m.data_servico)}
                                                    </td>
                                                    <td className="py-3 pr-4 font-medium text-gray-900">
                                                        {m.servico}
                                                    </td>
                                                    <td className="py-3 pr-4 text-gray-700">
                                                        {m.km === null ? "—" : m.km.toLocaleString("pt-BR")}
                                                    </td>
                                                    <td className="py-3 text-right text-gray-900">
                                                        {m.custo === null
                                                            ? "—"
                                                            : m.custo.toLocaleString("pt-BR", {
                                                                style: "currency",
                                                                currency: "BRL",
                                                            })}
                                                    </td>
                                                    <td className="py-3 pl-4 text-right">
                                                        <button
                                                            disabled={deletingId === m.id}
                                                            onClick={() => handleDeleteMaintenance(m)}
                                                            type="button"
                                                            className="cursor-pointer rounded-lg px-2 py-1 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                                                        >
                                                            {deletingId === m.id ? 'Apagando...' : 'Apagar'}
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </section>
                    </>
                )}
            </div>
        </main>
    )
}
