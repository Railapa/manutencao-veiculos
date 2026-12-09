import { useState } from "react"
import axios from "axios"
import { API, readApiError } from "../api"
import { formatDate } from "../reminders"
import type { Maintenance, OsStatus } from "../types"
import { draftsFrom, itemError, itemPayload, itemTotals, MaintenanceItemsEditor } from "./MaintenanceItems"
import { OsReceipt } from "./OsReceipt"
import { FORMAS_PAGAMENTO, OS_STATUSES, capitalizeFirst, formatMoney, isOsStatus, osWhatsappLink } from "../workshop"

type MaintenancePatch = {
  status?: OsStatus
  pago?: boolean
  forma_pagamento?: string | null
  observacoes?: string | null
  itens?: ReturnType<typeof itemPayload>
}

type VehicleRef = {
  cliente: string | null
  marca: string
  modelo: string
  ano: number | null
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
    item.itens.map((entry) => `${entry.id}:${entry.descricao}:${entry.tipo}:${entry.quantidade}:${entry.valor_unitario}`).join(","),
    item.nivel_combustivel ?? "",
    item.avarias_entrada ?? "",
    item.checklist_entrada ? JSON.stringify(item.checklist_entrada) : "",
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
  const [drafts, setDrafts] = useState(() => draftsFrom(item.itens))
  const [saving, setSaving] = useState(false)
  const [savingEdition, setSavingEdition] = useState(false)
  const [editing, setEditing] = useState(false)
  const [receipt, setReceipt] = useState(false)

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
  })
  const savedPayload = JSON.stringify(itemPayload(draftsFrom(item.itens)))
  const draftPayload = JSON.stringify(itemPayload(drafts))
  const itemsDirty = savedPayload !== draftPayload
  const live = itemTotals(drafts)
  const usandoItens = item.itens.length > 0 || itemPayload(drafts).length > 0
  const totalPecas = usandoItens ? live.pecas : item.valor_pecas
  const totalMao = usandoItens ? live.mao : item.valor_mao_de_obra
  const totalGeral = usandoItens ? live.geral : (item.custo ?? item.valor_pecas + item.valor_mao_de_obra)

  function revert() {
    setStatus(item.status)
    setPago(item.pago)
    setForma(item.forma_pagamento ?? "")
    setObs(item.observacoes ?? "")
    setDrafts(draftsFrom(item.itens))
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

  function cancelEdition() {
    revert()
    setEditing(false)
  }

  async function saveEdition() {
    const erro = itemError(drafts)
    if (erro) {
      onError(erro)
      return
    }
    const patch: MaintenancePatch = {}
    if (itemsDirty) patch.itens = itemPayload(drafts)
    if (obs.trim() !== (item.observacoes ?? "")) patch.observacoes = obs.trim() || null
    if (pago !== item.pago) patch.pago = pago
    if ((forma || null) !== (item.forma_pagamento ?? null)) patch.forma_pagamento = forma || null
    if (Object.keys(patch).length === 0) {
      setEditing(false)
      return
    }
    setSavingEdition(true)
    try {
      const response = await axios.patch<Maintenance>(`${API}/maintenances/${item.id}`, patch)
      onUpdated(response.data)
      setEditing(false)
    } catch (err) {
      onError(readApiError(err, "Não foi possível salvar a ordem de serviço."))
      console.error(err)
    } finally {
      setSavingEdition(false)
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
            <a className="btn-ghost btn-small" href={enviar} target="_blank" rel="noreferrer">
              WhatsApp
            </a>
          )}
          <button type="button" className="btn-ghost btn-small" onClick={() => setReceipt(true)}>
            Imprimir / PDF
          </button>
          {!editing && (
            <button type="button" className="btn-ghost btn-small" onClick={() => setEditing(true)}>
              Editar
            </button>
          )}
        </div>
      </div>

      {!editing && (
        <div className="os-read">
          {item.itens.length > 0 ? (
            <ul className="os-read-items">
              {item.itens.map((line) => (
                <li key={line.id}>
                  <span>{line.descricao}</span>
                  <span>{line.tipo === "peca" ? "Peça" : "Mão de obra"}</span>
                  <span className="mono">{line.quantidade} × {formatMoney(line.valor_unitario)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="hint">Sem itens discriminados.</p>
          )}
          {item.observacoes && (
            <p className="os-read-note"><strong>Diagnóstico.</strong> {item.observacoes}</p>
          )}
          <EntrySummary
            fuel={item.nivel_combustivel}
            checklist={item.checklist_entrada}
            damages={item.avarias_entrada}
          />
          <div className="os-values">
            <div className="os-total">
              <span>Peças</span>
              <strong className="mono">{formatMoney(item.valor_pecas)}</strong>
            </div>
            <div className="os-total">
              <span>Mão de obra</span>
              <strong className="mono">{formatMoney(item.valor_mao_de_obra)}</strong>
            </div>
            <div className="os-total">
              <span>Total</span>
              <strong className="mono">{formatMoney(item.custo ?? item.valor_pecas + item.valor_mao_de_obra)}</strong>
            </div>
            <span className={item.pago ? "badge badge-pronto" : "badge badge-orcamento"}>
              {item.pago ? "Pago" : "A receber"}
              {item.forma_pagamento ? ` · ${item.forma_pagamento}` : ""}
            </span>
          </div>
        </div>
      )}

      {editing && (
        <>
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
              />
            </label>
            <div className="os-side">
              <div className="os-values">
                <div className="os-total">
                  <span>Total peças</span>
                  <strong className="mono">{formatMoney(totalPecas)}</strong>
                </div>
                <div className="os-total">
                  <span>Total mão de obra</span>
                  <strong className="mono">{formatMoney(totalMao)}</strong>
                </div>
                <div className="os-total">
                  <span>Total</span>
                  <strong className="mono">{formatMoney(totalGeral)}</strong>
                </div>
              </div>
              <div className="os-pay">
                <label className="os-paid">
                  <input
                    type="checkbox"
                    checked={pago}
                    disabled={savingEdition}
                    onChange={(event) => setPago(event.target.checked)}
                  />
                  Pago
                </label>
                <label>
                  Forma de pagamento
                  <select
                    value={forma}
                    disabled={savingEdition}
                    aria-label={`Forma de pagamento de ${item.servico}`}
                    onChange={(event) => setForma(event.target.value)}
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
          <MaintenanceItemsEditor items={drafts} onChange={setDrafts} />
          <div className="os-edit-actions">
            <button type="button" className="btn" onClick={() => { void saveEdition() }} disabled={savingEdition}>
              {savingEdition ? "Salvando..." : "Salvar"}
            </button>
            <button type="button" className="btn-ghost" onClick={cancelEdition} disabled={savingEdition}>
              Cancelar
            </button>
            <button
              disabled={deleting || saving || savingEdition}
              onClick={() => onDelete(item)}
              type="button"
              className="btn-text danger"
            >
              Apagar
            </button>
          </div>
        </>
      )}

      {receipt && <OsReceipt item={item} vehicle={vehicle} onClose={() => setReceipt(false)} />}
    </article>
  )
}

function EntrySummary({
  fuel,
  checklist,
  damages,
}: {
  fuel: string | null
  checklist: Maintenance["checklist_entrada"]
  damages: string | null
}) {
  const marks = [
    checklist?.estepe ? "Estepe" : "",
    checklist?.macaco ? "Macaco / Chave de roda" : "",
    checklist?.documentos ? "Documentos" : "",
    checklist?.pertences ? "Pertences retirados" : "",
  ].filter(Boolean)
  if (!fuel && marks.length === 0 && !damages) return null

  return (
    <div className="entry-summary">
      {fuel && <span className="quiet-pill">Combustível {fuel}</span>}
      {marks.map((mark) => <span className="quiet-pill" key={mark}>{mark}</span>)}
      {damages && <p className="entry-damage">{damages}</p>}
    </div>
  )
}
