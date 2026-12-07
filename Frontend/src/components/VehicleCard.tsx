import axios from "axios"
import type { ReminderStatus, Vehicle, VehicleSummary } from "../types"
import { alertSummary } from "../reminders"
import { API } from "../api"
import { useState } from "react"
import { VehicleModal } from "./VehicleModal"
import { VehicleForm } from "./VehicleForm"
import { ConfirmDialog } from "./ConfirmDialog"
import { Link } from "react-router-dom"

type VehicleProps = {
  vehicle: Vehicle,
  onDelete: (id: number) => void,
  onUpdate: (vehicle: Vehicle) => void,
  summary?: VehicleSummary
  reminders?: { status: ReminderStatus | null, servico: string }[]
}

export const VehicleCard = ({ vehicle, onDelete, onUpdate, summary, reminders = [] }: VehicleProps) => {

  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState("")
  const [modal, setModal] = useState(false)
  const [confirming, setConfirming] = useState(false)

  async function handleDelete() {
    setDeleteError("")
    try {
      setDeleting(true)
      await axios.delete(`${API}/vehicles/${vehicle.id}`)
      onDelete(vehicle.id)
    } catch (err) {
      console.error(err)
      setDeleteError(`Erro ao apagar o veículo ${vehicle.marca} ${vehicle.modelo}`)
    } finally {
      setDeleting(false)
      setConfirming(false)
    }
  }

  const alerta = alertSummary(reminders)

  return (
    <>
      <article className="vehicle">
        <div className="vehicle-top">
          <p className="marque">{vehicle.marca}</p>
          <p className="year">{vehicle.ano === null ? "Ano —" : vehicle.ano}</p>
        </div>
        <h2 className="model">{vehicle.modelo}</h2>
        {vehicle.cliente && <p className="owner">{vehicle.cliente}</p>}

        <p className="odo">
          <span>Quilometragem</span>
          {vehicle.km_atual === null ? (
            <strong className="empty-value">Não informada</strong>
          ) : (
            <strong>
              {vehicle.km_atual.toLocaleString("pt-BR")}
              <em>km</em>
            </strong>
          )}
        </p>

        <div className="meta-row">
          <div>
            <span>Manutenções</span>
            <strong>{summary?.total_manutencoes ?? 0}</strong>
          </div>
          <div>
            <span>Total gasto</span>
            <strong>
              {(summary?.total_gasto ?? 0).toLocaleString("pt-BR", {
                style: "currency",
                currency: "BRL",
              })}
            </strong>
          </div>
        </div>

        {alerta && <p className={`card-alert ${alerta.tone}`}>{alerta.text}</p>}

        {deleteError && <p className="banner card-error">{deleteError}</p>}

        <div className="vehicle-actions">
          <Link to={`/veiculos/${vehicle.id}`} className="text-link">
            Ver manutenções
          </Link>

          <button onClick={() => setModal(true)} type="button" className="btn-text">
            Editar
          </button>

          <button onClick={() => setConfirming(true)} disabled={deleting} type="button" className="btn-text danger">
            Apagar
          </button>
        </div>
      </article>

      {confirming && (
        <ConfirmDialog
          title="Apagar este veículo?"
          message={`${vehicle.marca} ${vehicle.modelo} sai da lista. As manutenções e os prazos dele também são apagados.`}
          busy={deleting}
          onCancel={() => { if (!deleting) setConfirming(false) }}
          onConfirm={handleDelete}
        />
      )}

      {modal && (
        <VehicleModal title="Editar veículo" onClose={() => setModal(false)}>
          <VehicleForm vehicle={vehicle} onSaved={(vehicle) => {
            onUpdate(vehicle)
            setModal(false)
          }} />
        </VehicleModal>
      )}
    </>
  )
}
