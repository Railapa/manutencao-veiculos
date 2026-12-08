import { useState, type KeyboardEvent } from "react"
import axios from "axios"
import { API, readApiError } from "../api"
import { formatDate } from "../reminders"
import type { Maintenance, OsStatus } from "../types"
import { FORMAS_PAGAMENTO, OS_STATUSES, capitalizeFirst, formatMoney, isOsStatus, osWhatsappLink } from "../workshop"

type MaintenancePatch = {
  status?: OsStatus
  pago?: boolean
  forma_pagamento?: string | null
  observacoes?: string | null
  valor_pecas?: number
  valor_mao_de_obra?: number
}

type VehicleRef = {
  marca: string
  modelo: string
  placa: string
  telefone: string | null
}

type MaintenanceTableProps = {
  items: Maintenance[]
  vehicle: VehicleRef
  deletingId: number | null
  onUpdated: (item: Maintenance) => void
  onDelete: (item: Maintenance) => void
  onError: (message: string) => void
}

export function MaintenanceTable({ items, vehicle, deletingId, onUpdated, onDelete, onError }: MaintenanceTableProps) {
  if (items.length === 0) {
    return <p className="empty-history">Nenhuma ordem de serviço registrada.</p>
  }

  return (
    <div className="os-list">
      {items.map((item) => (
        <MaintenanceCard
          key={rowKey(item)}
          item={item}
          vehicle={vehicle}
          deleting={deletingId === item.id}
          onUpdated={onUpdated}
          onDelete={onDelete}
          onError={onError}
        />
      ))}
    </div>
  )
}

function rowKey(item: Maintenance) {
  return [
    item.id,
    item.status,
    item.pago,
    item.forma_pagamento ?? "",
    item.observacoes ?? "",
  ].join("|")
}

function MaintenanceCard({
  item,
  vehicle,
  deleting,
  onUpdated,
  onDelete,
  onError,
}: {
  item: Maintenance
  vehicle: VehicleRef
  deleting: boolean
  onUpdated: (item: Maintenance) => void
  onDelete: (item: Maintenance) => void
  onError: (message: string) => void
}) {
  const [status, setStatus] = useState(item.status)
  const [pago, setPago] = useState(item.pago)
  const [forma, setForma] = useState(item.forma_pagamento ?? "")
  const [obs, setObs] = useState(item.observacoes ?? "")
  const [pecas, setPecas] = useState(moneyField(item.valor_pecas))
  const [mao, setMao] = useState(moneyField(item.valor_mao_de_obra))
  const [saving, setSaving] = useState(false)

  const formas = [...FORMAS_PAGAMENTO] as string[]
  if (item.forma_pagamento && !formas.includes(item.forma_pagamento)) {
    formas.push(item.forma_pagamento)
  }

  const enviar = osWhatsappLink(vehicle.telefone, vehicle, {
    ...item,
    status,
    pago,
    forma_pagamento: forma || null,
    observacoes: obs.trim() || null,
    valor_pecas: Number(pecas) || 0,
    valor_mao_de_obra: Number(mao) || 0,
  })

  function revert() {
    setStatus(item.status)
    setPago(item.pago)
    setForma(item.forma_pagamento ?? "")
    setObs(item.observacoes ?? "")
    setPecas(moneyField(item.valor_pecas))
    setMao(moneyField(item.valor_mao_de_obra))
  }

  async function save(patch: MaintenancePatch) {
    setSaving(true)
    try {
      const response = await axios.patch<Maintenance>(`${API}/maintenances/${item.id}`, patch)
      onUpdated(response.data)
    } catch (err) {
      revert()
      onError(readApiError(err, "Não foi possível atualizar a ordem de serviço."))
      console.error(err)
    } finally {
      setSaving(false)
    }
  }

  function commitNotes() {
    const next = obs.trim()
    if (next === (item.observacoes ?? "")) return
    void save({ observacoes: next || null })
  }

  function commitMoney() {
    const nextPecas = pecas.trim() === "" ? 0 : Number(pecas)
    const nextMao = mao.trim() === "" ? 0 : Number(mao)
    if (!Number.isFinite(nextPecas) || nextPecas < 0 || !Number.isFinite(nextMao) || nextMao < 0) {
      onError("Os valores não podem ser negativos")
      revert()
      return
    }
    if (nextPecas === Number(item.valor_pecas) && nextMao === Number(item.valor_mao_de_obra)) return
    void save({ valor_pecas: nextPecas, valor_mao_de_obra: nextMao })
  }

  function onEnter(event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) {
    if (event.key === "Enter" && event.currentTarget.tagName !== "TEXTAREA") {
      event.preventDefault()
      event.currentTarget.blur()
    }
  }

  return (
    <article className={pago ? "os-card" : "os-card is-open"}>
      <div className="os-top">
        <div className="os-heading">
          <p className="os-date mono">
            {formatDate(item.data_servico)}
            {item.km !== null && <span>{item.km.toLocaleString("pt-BR")} km</span>}
          </p>
          <h3 className="os-title">{capitalizeFirst(item.servico)}</h3>
          {(item.proxima_data || item.intervalo_km) && (
            <span className="badge badge-em_breve">
              {item.proxima_data ? `Próxima ${formatDate(item.proxima_data)}` : "Próxima revisão"}
              {item.intervalo_km ? ` · ${item.intervalo_km.toLocaleString("pt-BR")} km` : ""}
            </span>
          )}
        </div>

        <div className="os-top-actions">
          <select
            className={`status-select badge-${status}`}
            value={status}
            disabled={saving}
            aria-label={`Status de ${item.servico}`}
            onChange={(event) => {
              const value = event.target.value
              if (!isOsStatus(value) || value === item.status) return
              setStatus(value)
              void save({ status: value })
            }}
          >
            {OS_STATUSES.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
          {enviar && (
            <a className="btn-whatsapp" href={enviar} target="_blank" rel="noreferrer">
              Enviar OS no WhatsApp
            </a>
          )}
          <button
            disabled={deleting || saving}
            onClick={() => onDelete(item)}
            type="button"
            className="btn-text danger"
          >
            Apagar
          </button>
        </div>
      </div>

      <div className="os-body">
        <label className="os-notes">
          Diagnóstico técnico ou relato do cliente
          <textarea
            value={obs}
            rows={4}
            maxLength={4000}
            aria-label={`Diagnóstico de ${item.servico}`}
            placeholder="Opcional"
            onChange={(event) => setObs(event.target.value)}
            onBlur={commitNotes}
          />
        </label>

        <div className="os-side">
          <div className="os-values">
            <label>
              Peças
              <input
                className="cell-money"
                type="number"
                min="0"
                step="0.01"
                value={pecas}
                aria-label={`Peças de ${item.servico}`}
                onChange={(event) => setPecas(event.target.value)}
                onBlur={commitMoney}
                onKeyDown={onEnter}
              />
            </label>
            <label>
              Mão de obra
              <input
                className="cell-money"
                type="number"
                min="0"
                step="0.01"
                value={mao}
                aria-label={`Mão de obra de ${item.servico}`}
                onChange={(event) => setMao(event.target.value)}
                onBlur={commitMoney}
                onKeyDown={onEnter}
              />
            </label>
            <div className="os-total">
              <span>Total</span>
              <strong className="mono">{item.custo === null ? "—" : formatMoney(item.custo)}</strong>
            </div>
          </div>

          <div className="os-pay">
            <label className="os-paid">
              <input
                type="checkbox"
                checked={pago}
                disabled={saving}
                onChange={(event) => {
                  setPago(event.target.checked)
                  void save({ pago: event.target.checked })
                }}
              />
              Pago
            </label>
            <label>
              Forma de pagamento
              <select
                value={forma}
                disabled={saving}
                aria-label={`Forma de pagamento de ${item.servico}`}
                onChange={(event) => {
                  setForma(event.target.value)
                  void save({ forma_pagamento: event.target.value || null })
                }}
              >
                <option value="">A definir</option>
                {formas.map((option) => (
                  <option key={option} value={option}>{option}</option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </div>
    </article>
  )
}

function moneyField(value: number) {
  return Number(value).toFixed(2)
}
