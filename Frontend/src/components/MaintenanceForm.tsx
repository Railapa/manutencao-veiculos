import { useState } from "react"
import { API } from "../api"
import axios from "axios"
import type { Maintenance } from "../types"
import type { SubmitEvent } from "react"

type MaintenanceFormProps = {
    vehicleId: number,
    onSaved: (newMaintenance: Maintenance) => void
}

export const MaintenanceForm = ({ vehicleId, onSaved }: MaintenanceFormProps) => {

    const [service, setService] = useState("")
    const [date, setDate] = useState("")
    const [cost, setCost] = useState("")
    const [formError, setFormError] = useState("")
    const [saving, setSaving] = useState(false)

    async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
        e.preventDefault()
        setFormError("")

        const custo = cost.trim() === "" ? null : Number(cost)

        if (service.trim() === "") {
            return setFormError("Informe o serviço")
        }
        if (date === "") {
            return setFormError("Informe a data do serviço")
        }
        if (custo !== null && (Number.isNaN(custo) || custo < 0)) {
            return setFormError("O custo não pode ser negativo")
        }

        try {
            setSaving(true)
            const postMaintenance = await axios.post<Maintenance>(`${API}/vehicles/${vehicleId}/maintenances`, {
                servico: service.trim(),
                data_servico: date,
                km: null,
                custo,
                proxima_data: null,
                intervalo_km: null,
            })
            setService("")
            setDate("")
            setCost("")
            onSaved(postMaintenance.data)
        } catch (err) {
            setFormError("Não foi possível salvar a manutenção. Tente novamente.")
            console.error(err)
        } finally {
            setSaving(false)
        }
    }

    return (
        <form className="form sheet" onSubmit={handleSubmit}>
            <h2>Registrar manutenção</h2>

            <div className="fields two">
                <label className="field span-all">
                    Serviço
                    <input
                        value={service}
                        onChange={(e) => setService(e.target.value)}
                        type="text"
                        placeholder="Troca de óleo"
                    />
                </label>

                <label className="field">
                    Data
                    <input
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        type="date"
                    />
                </label>

                <label className="field">
                    Custo (R$)
                    <input
                        value={cost}
                        onChange={(e) => setCost(e.target.value)}
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="180,00"
                    />
                </label>
            </div>

            {formError && (
                <p className="banner form-error">{formError}</p>
            )}

            <div className="form-actions">
                <button disabled={saving} type="submit" className="btn">
                    {saving ? "Salvando..." : "Lançar no histórico"}
                </button>
            </div>
        </form>
    )
}
