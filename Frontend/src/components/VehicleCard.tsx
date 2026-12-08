import { useState } from "react"
import axios from "axios"
import { Link } from "react-router-dom"
import { API } from "../api"
import type { Maintenance, ReminderStatus, Vehicle, VehicleSummary } from "../types"
import { alertSummary } from "../reminders"
import { capitalizeFirst, formatKm, formatMoney, formatPhone, osWhatsappLink, whatsappLink } from "../workshop"
import { ConfirmDialog } from "./ConfirmDialog"
import { Plate } from "./Plate"
import { StatusBadge } from "./StatusBadge"
import { VehicleForm } from "./VehicleForm"
import { VehicleModal } from "./VehicleModal"

type VehicleProps = {
  vehicle: Vehicle
  onDelete: (id: number) => void
  onUpdate: (vehicle: Vehicle) => void
  summary?: VehicleSummary
  reminders?: { status: ReminderStatus | null, servico: string }[]
  os?: Maintenance | null
}

export const VehicleCard = ({ vehicle, onDelete, onUpdate, summary, reminders = [], os = null }: VehicleProps) => {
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
      setDeleteError(`Erro ao apagar o veículo ${capitalizeFirst(vehicle.marca)} ${capitalizeFirst(vehicle.modelo)}`)
    } finally {
      setDeleting(false)
      setConfirming(false)
    }
  }

  const alerta = alertSummary(reminders)
  const contato = whatsappLink(vehicle.telefone)
  const enviarOs = os ? osWhatsappLink(vehicle.telefone, vehicle, os) : null
  const gasto = Number(summary?.total_gasto ?? 0)
  const pendente = Number(summary?.total_pendente ?? 0)
  const totalOs = Number(summary?.total_manutencoes ?? 0)

  const cliente = vehicle.cliente ? capitalizeFirst(vehicle.cliente) : ""

  return (
    <>
      <article className="vehicle">
        <div className="vehicle-top">
          <Plate placa={vehicle.placa} />
          <div className="vehicle-id">
            <h2 className="model">
              {capitalizeFirst(vehicle.modelo)}
              <span className="year"> · {vehicle.ano ?? "Ano —"}</span>
            </h2>
            <p className="owner">
              {capitalizeFirst(vehicle.marca)}
              {cliente ? ` · ${cliente}` : ""}
            </p>
            {vehicle.telefone && <p className="phone mono">{formatPhone(vehicle.telefone)}</p>}
          </div>
          {summary?.status_ativo && <StatusBadge status={summary.status_ativo} />}
        </div>

        <div className="vehicle-bottom">
          <div className="vehicle-facts">
            <div>
              <span>Quilometragem</span>
              <strong className={vehicle.km_atual === null ? "mono empty-value" : "mono"}>
                {formatKm(vehicle.km_atual)}
              </strong>
            </div>
            <div>
              <span>Ordens</span>
              <strong className="mono">{totalOs}</strong>
            </div>
            <div>
              <span>Total</span>
              <strong className="mono">{formatMoney(gasto)}</strong>
            </div>
            <div>
              <span>A receber</span>
              <strong className={pendente > 0 ? "mono pending" : "mono"}>{formatMoney(pendente)}</strong>
            </div>
            {alerta && <span className={`badge badge-${alerta.tone}`}>{alerta.text}</span>}
          </div>

          {deleteError && <p className="banner card-error">{deleteError}</p>}

          <div className="vehicle-actions">
            <Link to={`/veiculos/${vehicle.id}`} className="btn-ghost btn-small">
              Ficha
            </Link>
            <button onClick={() => setModal(true)} type="button" className="btn-text">
              Editar
            </button>
            {contato && (
              <a className="btn-whatsapp" href={contato} target="_blank" rel="noreferrer">
                WhatsApp
              </a>
            )}
            {enviarOs && (
              <a className="btn-whatsapp" href={enviarOs} target="_blank" rel="noreferrer">
                Enviar OS
              </a>
            )}
            <button onClick={() => setConfirming(true)} disabled={deleting} type="button" className="btn-text danger">
              Apagar
            </button>
          </div>
        </div>
      </article>

      {confirming && (
        <ConfirmDialog
          title="Apagar este veículo?"
          message={`${vehicle.placa} · ${capitalizeFirst(vehicle.marca)} ${capitalizeFirst(vehicle.modelo)} sai da lista, com as ordens de serviço e os prazos.`}
          busy={deleting}
          onCancel={() => { if (!deleting) setConfirming(false) }}
          onConfirm={handleDelete}
        />
      )}

      {modal && (
        <VehicleModal title="Editar veículo" onClose={() => setModal(false)}>
          <VehicleForm
            vehicle={vehicle}
            onSaved={(saved) => {
              onUpdate(saved)
              setModal(false)
            }}
          />
        </VehicleModal>
      )}
    </>
  )
}
