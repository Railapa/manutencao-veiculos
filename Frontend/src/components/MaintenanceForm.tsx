import { useEffect, useState, type SubmitEvent } from "react"
import axios from "axios"
import { API, readApiError } from "../api"
import type { ChecklistEntrada, Maintenance, OsStatus } from "../types"
import { FUEL_LEVELS, MaintenanceItemsEditor, emptyItem, itemError, itemPayload, itemTotals, type ItemDraft } from "./MaintenanceItems"
import { FORMAS_PAGAMENTO, OS_STATUSES, formatMoney } from "../workshop"

type MaintenanceFormProps = {
  vehicleId: number
  onSaved: (maintenance: Maintenance) => void
}

function todayISO() {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, "0")
  const day = String(now.getDate()).padStart(2, "0")
  return `${now.getFullYear()}-${month}-${day}`
}

export const MaintenanceForm = ({ vehicleId, onSaved }: MaintenanceFormProps) => {
  const [service, setService] = useState("")
  const [date, setDate] = useState(todayISO)
  const [km, setKm] = useState("")
  const [items, setItems] = useState<ItemDraft[]>([emptyItem()])
  const [fuel, setFuel] = useState("")
  const [checklist, setChecklist] = useState<ChecklistEntrada>({
    estepe: false,
    macaco: false,
    documentos: false,
    pertences: false,
  })
  const [damages, setDamages] = useState("")
  const [nextDate, setNextDate] = useState("")
  const [intervalKm, setIntervalKm] = useState("")
  const [notes, setNotes] = useState("")
  const [status, setStatus] = useState<OsStatus>("orcamento")
  const [paid, setPaid] = useState(false)
  const [method, setMethod] = useState("")
  const [formError, setFormError] = useState("")
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setFormError("")
  }, [vehicleId])

  function edit<T>(setter: (value: T) => void) {
    return (value: T) => {
      setFormError("")
      setter(value)
    }
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError("")

    const kmServico = km.trim() === "" ? null : Number(km)
    const intervalo = intervalKm.trim() === "" ? null : Number(intervalKm)

    if (service.trim() === "") return setFormError("Informe o serviço")
    if (date === "") return setFormError("Informe a data do serviço")
    if (kmServico !== null && (!Number.isInteger(kmServico) || kmServico < 0)) {
      return setFormError("Quilometragem do serviço inválida")
    }
    const itensErro = itemError(items)
    if (itensErro) return setFormError(itensErro)
    if (intervalo !== null && (!Number.isInteger(intervalo) || intervalo <= 0)) {
      return setFormError("Intervalo em km inválido")
    }

    try {
      setSaving(true)
      const response = await axios.post<Maintenance>(`${API}/vehicles/${vehicleId}/maintenances`, {
        servico: service.trim(),
        data_servico: date,
        km: kmServico,
        itens: itemPayload(items),
        nivel_combustivel: fuel || null,
        checklist_entrada: checklist,
        avarias_entrada: damages.trim() || null,
        proxima_data: nextDate || null,
        intervalo_km: intervalo,
        observacoes: notes.trim() || null,
        status,
        pago: paid,
        forma_pagamento: method || null,
      })
      setService("")
      setDate(todayISO())
      setKm("")
      setItems([emptyItem()])
      setFuel("")
      setChecklist({ estepe: false, macaco: false, documentos: false, pertences: false })
      setDamages("")
      setNextDate("")
      setIntervalKm("")
      setNotes("")
      setStatus("orcamento")
      setPaid(false)
      setMethod("")
      onSaved(response.data)
    } catch (err) {
      setFormError(readApiError(err, "Não foi possível salvar a manutenção. Tente novamente."))
      console.error(err)
    } finally {
      setSaving(false)
    }
  }

  const totais = itemTotals(items)
  const atalhos = ["Revisão geral", "Troca de óleo", "Freios", "Alinhamento"]

  return (
    <form className="form sheet os-composer" onSubmit={handleSubmit}>
      <div className="os-composer-main">
        <div className="title-chips" aria-label="Atalhos de serviço">
          {atalhos.map((atalho) => (
            <button
              key={atalho}
              type="button"
              className={service === atalho ? "btn-ghost btn-small is-selected" : "btn-ghost btn-small"}
              onClick={() => edit(setService)(atalho)}
            >
              {atalho}
            </button>
          ))}
        </div>

        <div className="fields two">
          <label className="field span-all">
            Título do serviço
            <input
              value={service}
              onChange={(event) => edit(setService)(event.target.value)}
              type="text"
              placeholder="Revisão 10.000 km"
            />
          </label>
          <label className="field">
            Data
            <input className="input-mono" value={date} onChange={(event) => edit(setDate)(event.target.value)} type="date" />
          </label>
          <label className="field">
            Km do serviço
            <input
              className="input-mono"
              value={km}
              onChange={(event) => edit(setKm)(event.target.value)}
              type="number"
              min="0"
              step="1"
              placeholder="84200"
            />
          </label>
        </div>

        <div className="os-items-box">
          <MaintenanceItemsEditor
            items={items}
            onChange={(next) => {
              setFormError("")
              setItems(next)
            }}
          />
        </div>

        <details className="vistoria">
          <summary>Vistoria de entrada</summary>
          <div className="vistoria-body">
            <label className="field">
              Nível de combustível
              <select value={fuel} onChange={(event) => edit(setFuel)(event.target.value)}>
                <option value="">Não informado</option>
                {FUEL_LEVELS.map((level) => (
                  <option key={level} value={level}>{level}</option>
                ))}
              </select>
            </label>
            <div className="vistoria-checks">
              <label className="field check">
                <input type="checkbox" checked={checklist.estepe} onChange={(event) => edit(setChecklist)({ ...checklist, estepe: event.target.checked })} />
                Estepe
              </label>
              <label className="field check">
                <input type="checkbox" checked={checklist.macaco} onChange={(event) => edit(setChecklist)({ ...checklist, macaco: event.target.checked })} />
                Macaco / Chave de roda
              </label>
              <label className="field check">
                <input type="checkbox" checked={checklist.documentos} onChange={(event) => edit(setChecklist)({ ...checklist, documentos: event.target.checked })} />
                Documentos
              </label>
              <label className="field check">
                <input type="checkbox" checked={checklist.pertences} onChange={(event) => edit(setChecklist)({ ...checklist, pertences: event.target.checked })} />
                Pertences retirados
              </label>
            </div>
            <label className="field span-all">
              Avarias pré-existentes
              <input
                value={damages}
                onChange={(event) => edit(setDamages)(event.target.value)}
                type="text"
                maxLength={500}
                placeholder="Risco na porta direita"
              />
            </label>
          </div>
        </details>

        <details className="vistoria">
          <summary>Próxima revisão (alerta)</summary>
          <div className="fields two accordion-body">
            <label className="field">
              Data
              <span className="hint">Dispara o alerta de prazo</span>
              <input className="input-mono" value={nextDate} onChange={(event) => edit(setNextDate)(event.target.value)} type="date" />
            </label>
            <label className="field">
              Intervalo (km)
              <span className="hint">Dispara o alerta por quilometragem</span>
              <input
                className="input-mono"
                value={intervalKm}
                onChange={(event) => edit(setIntervalKm)(event.target.value)}
                type="number"
                min="1"
                step="1"
                placeholder="10000"
              />
            </label>
          </div>
        </details>

        <details className="vistoria">
          <summary>Diagnóstico / observações</summary>
          <label className="field accordion-body">
            Diagnóstico técnico ou relato do cliente
            <textarea
              value={notes}
              onChange={(event) => edit(setNotes)(event.target.value)}
              rows={3}
              maxLength={4000}
              placeholder="Opcional"
            />
          </label>
        </details>

        {formError && <p className="banner form-error">{formError}</p>}
      </div>

      <aside className="os-composer-side">
        <p className="group-label">Fechamento</p>
        <div className="os-side-line">
          <span>Peças</span>
          <strong className="mono">{formatMoney(totais.pecas)}</strong>
        </div>
        <div className="os-side-line">
          <span>Mão de obra</span>
          <strong className="mono">{formatMoney(totais.mao)}</strong>
        </div>
        <div className="os-side-grand">
          <span>Total geral</span>
          <strong className="mono">{formatMoney(totais.geral)}</strong>
        </div>
        <label className="field">
          Status da OS
          <select value={status} onChange={(event) => edit(setStatus)(event.target.value as OsStatus)}>
            {OS_STATUSES.map((item) => (
              <option key={item.value} value={item.value}>{item.label}</option>
            ))}
          </select>
        </label>
        <label className="field">
          Forma de pagamento
          <select value={method} onChange={(event) => edit(setMethod)(event.target.value)}>
            <option value="">A definir</option>
            {FORMAS_PAGAMENTO.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
        </label>
        <label className="field check">
          <input type="checkbox" checked={paid} onChange={(event) => edit(setPaid)(event.target.checked)} />
          Pagamento recebido
        </label>
        <button disabled={saving} type="submit" className="btn os-open">
          {saving ? "Salvando..." : "Abrir OS"}
        </button>
      </aside>
    </form>
  )
}
