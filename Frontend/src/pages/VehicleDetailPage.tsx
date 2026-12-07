import { useEffect, useState } from "react"
import { useParams, Link } from "react-router-dom"
import type { Maintenance, Vehicle } from "../types"
import axios from "axios"
import { API } from "../api"
import { MaintenanceForm } from "../components/MaintenanceForm"
import { ConfirmDialog } from "../components/ConfirmDialog"
import { formatDate } from "../reminders"

export const VehicleDetailPage = () => {

    const { id } = useParams()
    const [vehicle, setVehicle] = useState<Vehicle | null>(null)
    const [maintenances, setMaintenances] = useState<Maintenance[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")
    const [deleteError, setDeleteError] = useState("")
    const [deletingId, setDeletingId] = useState<number | null>(null)
    const [pendingDelete, setPendingDelete] = useState<Maintenance | null>(null)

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
        setMaintenances((atuais) => [newMaintenance, ...atuais].sort((a, b) => b.data_servico.localeCompare(a.data_servico)))
        if (newMaintenance.km === null) return
        setVehicle((atual) => {
            if (!atual) return atual
            if (atual.km_atual !== null && atual.km_atual >= newMaintenance.km!) return atual
            return { ...atual, km_atual: newMaintenance.km }
        })
    }

    function deleteMaintenance(maintenanceId: number) {
        setMaintenances((atuais) => atuais.filter((t) => t.id !== maintenanceId))
    }

    async function handleDeleteMaintenance(maintenance: Maintenance) {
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
            setPendingDelete(null)
        }
    }

    const ordered = [...maintenances].sort((a, b) => b.data_servico.localeCompare(a.data_servico))
    const totalCost = ordered.reduce((soma, item) => soma + (item.custo ?? 0), 0)
    const lastDate = ordered[0]?.data_servico

    return (
        <main className="page">
            <div className="shell shell-narrow">
                <Link to="/" className="back-link">
                    ← Voltar para os veículos
                </Link>

                {loading && <p className="note stack-gap">Carregando a ficha...</p>}

                {error && (
                    <p className="banner stack-gap">
                        {error}
                    </p>
                )}

                {vehicle && (
                    <>
                        <header className="identity">
                            <p className="kicker">{vehicle.marca}</p>
                            <h1 className="vehicle-title">{vehicle.modelo}</h1>
                            {vehicle.cliente && <p className="owner">{vehicle.cliente}</p>}
                            <p className="identity-meta">
                                {vehicle.ano ?? "Ano não informado"}
                                {" · "}
                                {vehicle.km_atual === null
                                    ? "Km não informada"
                                    : `${vehicle.km_atual.toLocaleString("pt-BR")} km`}
                            </p>
                        </header>

                        <section className="stat-strip">
                            <article>
                                <span>Total gasto</span>
                                <strong>
                                    {totalCost.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                                </strong>
                            </article>

                            <article>
                                <span>Manutenções</span>
                                <strong>{maintenances.length}</strong>
                            </article>

                            <article>
                                <span>Última</span>
                                <strong>{lastDate ? formatDate(lastDate) : "—"}</strong>
                            </article>
                        </section>

                        <MaintenanceForm vehicleId={vehicle.id} onSaved={addMaintenance} />

                        <section className="sheet history">
                            <h2 className="section-title">Histórico</h2>

                            {deleteError && (
                                <p className="banner banner-inset">
                                    {deleteError}
                                </p>
                            )}

                            {ordered.length === 0 ? (
                                <p className="empty-history">Nenhuma manutenção registrada.</p>
                            ) : (
                                <div className="ledger-wrap">
                                    <table className="ledger">
                                        <thead>
                                            <tr>
                                                <th>Data</th>
                                                <th>Serviço</th>
                                                <th className="num">Custo</th>
                                                <th className="num"> </th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {ordered.map((m) => (
                                                <tr key={m.id}>
                                                    <td>{formatDate(m.data_servico)}</td>
                                                    <td className="service-name">{m.servico}</td>
                                                    <td className="num">
                                                        {m.custo === null
                                                            ? "—"
                                                            : m.custo.toLocaleString("pt-BR", {
                                                                style: "currency",
                                                                currency: "BRL",
                                                            })}
                                                    </td>
                                                    <td className="num">
                                                        <button
                                                            disabled={deletingId === m.id}
                                                            onClick={() => setPendingDelete(m)}
                                                            type="button"
                                                            className="btn-text danger"
                                                        >
                                                            Apagar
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

            {pendingDelete && (
                <ConfirmDialog
                    title="Apagar esta manutenção?"
                    message={`${pendingDelete.servico}, lançado em ${formatDate(pendingDelete.data_servico)}.`}
                    busy={deletingId === pendingDelete.id}
                    onCancel={() => { if (deletingId === null) setPendingDelete(null) }}
                    onConfirm={() => handleDeleteMaintenance(pendingDelete)}
                />
            )}
        </main>
    )
}
