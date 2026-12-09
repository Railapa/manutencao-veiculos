import { useEffect, useState } from "react"
import { Link, useParams } from "react-router-dom"
import axios from "axios"
import { API } from "../api"
import { ConfirmDialog } from "../components/ConfirmDialog"
import { MaintenanceForm } from "../components/MaintenanceForm"
import { MaintenanceTable } from "../components/MaintenanceTable"
import { Plate } from "../components/Plate"
import { StatusBadge } from "../components/StatusBadge"
import { formatDate } from "../reminders"
import type { Maintenance, Vehicle } from "../types"
import { activeStatus, capitalizeFirst, formatKm, formatMoney, formatPhone, whatsappLink } from "../workshop"

export const VehicleDetailPage = () => {
  const { id } = useParams()
  const [vehicle, setVehicle] = useState<Vehicle | null>(null)
  const [maintenances, setMaintenances] = useState<Maintenance[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [deleteError, setDeleteError] = useState("")
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [pendingDelete, setPendingDelete] = useState<Maintenance | null>(null)
  const [creatingOrder, setCreatingOrder] = useState(false)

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
    setCreatingOrder(false)
    setMaintenances((atuais) => [newMaintenance, ...atuais].sort((a, b) => (
      b.data_servico.localeCompare(a.data_servico) || b.id - a.id
    )))
    if (newMaintenance.km === null) return
    setVehicle((atual) => {
      if (!atual) return atual
      if (atual.km_atual !== null && atual.km_atual >= newMaintenance.km!) return atual
      return { ...atual, km_atual: newMaintenance.km }
    })
  }

  function updateMaintenance(updated: Maintenance) {
    setMaintenances((atuais) => atuais.map((item) => (item.id === updated.id ? updated : item)))
  }

  async function handleDeleteMaintenance(maintenance: Maintenance) {
    setDeleteError("")
    setDeletingId(maintenance.id)

    try {
      await axios.delete(`${API}/maintenances/${maintenance.id}`)
      setMaintenances((atuais) => atuais.filter((item) => item.id !== maintenance.id))
    } catch (err) {
      console.error(err)
      setDeleteError("Erro ao remover o serviço do histórico de manutenções")
    } finally {
      setDeletingId(null)
      setPendingDelete(null)
    }
  }

  const ordered = [...maintenances].sort((a, b) => b.data_servico.localeCompare(a.data_servico) || b.id - a.id)
  const totalCost = ordered.reduce((soma, item) => soma + (item.custo ?? 0), 0)
  const pendente = ordered.filter((item) => !item.pago).reduce((soma, item) => soma + (item.custo ?? 0), 0)
  const lastDate = ordered[0]?.data_servico
  const statusAtivo = activeStatus(ordered)
  const contato = vehicle ? whatsappLink(vehicle.telefone) : null

  return (
    <main className="page">
      <div className="shell">
        <Link to="/" className="back-link">
          ← Voltar para a oficina
        </Link>

        {loading && <p className="note stack-gap">Carregando a ficha...</p>}
        {error && <p className="banner stack-gap">{error}</p>}

        {vehicle && (
          <>
            <section className="dossier">
            <header className="identity">
              <Plate placa={vehicle.placa} size="lg" />
              <div className="identity-copy">
                <p className="kicker">{capitalizeFirst(vehicle.marca)}</p>
                <h1>{capitalizeFirst(vehicle.modelo)}</h1>
                <p className="identity-meta">
                  {vehicle.cliente ?? "Cliente não informado"}
                  {" · "}
                  {vehicle.ano ?? "Ano —"}
                  {" · "}
                  <span className="mono">{formatKm(vehicle.km_atual)}</span>
                </p>
                <div className="identity-actions">
                  {statusAtivo && <StatusBadge status={statusAtivo} />}
                  {vehicle.telefone && <span className="phone mono">{formatPhone(vehicle.telefone)}</span>}
                  {contato && (
                    <a className="btn-whatsapp" href={contato} target="_blank" rel="noreferrer">
                      WhatsApp
                    </a>
                  )}
                </div>
              </div>
            </header>

            <section className="stat-strip">
              <article>
                <span>Total gasto</span>
                <strong>{formatMoney(totalCost)}</strong>
              </article>
              <article>
                <span>A receber</span>
                <strong className={pendente > 0 ? "pending" : undefined}>{formatMoney(pendente)}</strong>
              </article>
              <article>
                <span>Ordens</span>
                <strong>{maintenances.length}</strong>
              </article>
              <article>
                <span>Última</span>
                <strong>{lastDate ? formatDate(lastDate) : "—"}</strong>
              </article>
            </section>
            </section>

            <div className="os-launch">
              <button
                type="button"
                className={creatingOrder ? "btn-ghost" : "btn"}
                onClick={() => setCreatingOrder((aberto) => !aberto)}
              >
                {creatingOrder ? "Fechar formulário" : "+ Nova ordem de serviço"}
              </button>
            </div>
            {creatingOrder && (
              <MaintenanceForm vehicleId={vehicle.id} onSaved={addMaintenance} />
            )}

            <section className="sheet history">
              <h2 className="section-title">Histórico</h2>
              <p className="section-hint">O status muda direto no card. O restante abre em Editar.</p>

              {deleteError && <p className="banner banner-inset">{deleteError}</p>}

              <MaintenanceTable
                items={ordered}
                vehicle={vehicle}
                deletingId={deletingId}
                onUpdated={updateMaintenance}
                onDelete={setPendingDelete}
                onError={setDeleteError}
              />
            </section>
          </>
        )}
      </div>

      {pendingDelete && (
        <ConfirmDialog
          title="Apagar esta ordem de serviço?"
          message={`${capitalizeFirst(pendingDelete.servico)}, lançado em ${formatDate(pendingDelete.data_servico)}.`}
          busy={deletingId === pendingDelete.id}
          onCancel={() => { if (deletingId === null) setPendingDelete(null) }}
          onConfirm={() => handleDeleteMaintenance(pendingDelete)}
        />
      )}
    </main>
  )
}
