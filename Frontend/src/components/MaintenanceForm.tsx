import { useState, type SubmitEvent } from "react"
import axios from "axios"
import { API, readApiError } from "../api"
import type { Maintenance, OsStatus } from "../types"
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
  const [parts, setParts] = useState("")
  const [labor, setLabor] = useState("")
  const [nextDate, setNextDate] = useState("")
  const [intervalKm, setIntervalKm] = useState("")
  const [notes, setNotes] = useState("")
  const [status, setStatus] = useState<OsStatus>("orcamento")
  const [paid, setPaid] = useState(false)
  const [method, setMethod] = useState("")
  const [formError, setFormError] = useState("")
  const [saving, setSaving] = useState(false)

  const partsValue = parts.trim() === "" ? 0 : Number(parts)
  const laborValue = labor.trim() === "" ? 0 : Number(labor)
  const preview = (Number.isFinite(partsValue) ? partsValue : 0) + (Number.isFinite(laborValue) ? laborValue : 0)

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
    if (!Number.isFinite(partsValue) || partsValue < 0 || !Number.isFinite(laborValue) || laborValue < 0) {
      return setFormError("Os valores não podem ser negativos")
    }
    if (intervalo !== null && (!Number.isInteger(intervalo) || intervalo <= 0)) {
      return setFormError("Intervalo em km inválido")
    }

    try {
      setSaving(true)
      const response = await axios.post<Maintenance>(`${API}/vehicles/${vehicleId}/maintenances`, {
        servico: service.trim(),
        data_servico: date,
        km: kmServico,
        valor_pecas: parts.trim() === "" ? 0 : partsValue,
        valor_mao_de_obra: labor.trim() === "" ? 0 : laborValue,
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
      setParts("")
      setLabor("")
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

  return (
    <form className="form sheet" onSubmit={handleSubmit}>
      <h2>Nova ordem de serviço</h2>

      <div className="fields two">
        <label className="field span-all">
          Serviço
          <input
            value={service}
            onChange={(event) => edit(setService)(event.target.value)}
            type="text"
            placeholder="Troca de óleo e filtro"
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

        <label className="field">
          Status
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

        <label className="field">
          Peças (R$)
          <input
            className="input-mono"
            value={parts}
            onChange={(event) => edit(setParts)(event.target.value)}
            type="number"
            min="0"
            step="0.01"
            placeholder="0"
          />
        </label>

        <label className="field">
          Mão de obra (R$)
          <input
            className="input-mono"
            value={labor}
            onChange={(event) => edit(setLabor)(event.target.value)}
            type="number"
            min="0"
            step="0.01"
            placeholder="0"
          />
        </label>

        <div className="cost-preview span-all">
          <span>Custo da OS</span>
          <strong>{formatMoney(preview)}</strong>
        </div>

        <p className="group-label">Próxima revisão</p>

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

        <label className="field span-all">
          Diagnóstico técnico ou relato do cliente
          <textarea
            value={notes}
            onChange={(event) => edit(setNotes)(event.target.value)}
            rows={3}
            maxLength={4000}
            placeholder="Opcional"
          />
        </label>

        <label className="field check">
          <input type="checkbox" checked={paid} onChange={(event) => edit(setPaid)(event.target.checked)} />
          Pagamento recebido
        </label>
      </div>

      {formError && <p className="banner form-error">{formError}</p>}

      <div className="form-actions">
        <button disabled={saving} type="submit" className="btn">
          {saving ? "Salvando..." : "Abrir OS"}
        </button>
      </div>
    </form>
  )
}
