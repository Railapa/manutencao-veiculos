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
    const [km, setKm] = useState("")
    const [cost, setCost] = useState("")
    const [formError, setFormError] = useState("")
    const [saving, setSaving] = useState(false)

    async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
        e.preventDefault()
        setFormError("")

        const objectAPI = {
            servico: service.trim(),
            data_servico: date,
            km: km === "" ? null : Number(km),
            custo: cost === "" ? null : Number(cost)
        }

        if (objectAPI.servico === "") {
            return setFormError("Informe o serviço de manutenção do veículo")
        } else if (objectAPI.data_servico === "") {
            return setFormError("Informe a data da manutenção do veículo")
        }

        try {
            setSaving(true)
            const postMaintenance = await axios.post<Maintenance>(`${API}/vehicles/${vehicleId}/maintenances`, objectAPI)
            setService('')
            setDate('')
            setKm('')
            setCost('')
            onSaved(postMaintenance.data)
        } catch (err) {
            setFormError("Não foi possível salvar a manutenção. Tente novamente.")
            console.error(err)
        } finally {
            setSaving(false)
        }

    }

    return (
        <form className="mb-8 rounded-xl bg-white p-5 shadow-sm" onSubmit={handleSubmit}>
            <h2 className="mb-4 text-lg font-bold text-gray-900">Registrar manutenção</h2>

            <div className="grid gap-4 sm:grid-cols-3">
                <label className="block text-sm font-medium text-gray-700 sm:col-span-3">
                    Serviço
                    <input
                        value={service}
                        onChange={(e) => setService(e.target.value)}
                        type="text"
                        placeholder="Ex.: Troca de óleo"
                        className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
                    />
                </label>

                <label className="block text-sm font-medium text-gray-700">
                    Data
                    <input
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        type="date"
                        className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
                    />
                </label>

                <label className="block text-sm font-medium text-gray-700">
                    Quilometragem
                    <input
                        value={km}
                        onChange={(e) => setKm(e.target.value)}
                        type="number"
                        min="0"
                        placeholder="Ex.: 99000"
                        className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
                    />
                </label>

                <label className="block text-sm font-medium text-gray-700">
                    Custo (R$)
                    <input
                        value={cost}
                        onChange={(e) => setCost(e.target.value)}
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="Ex.: 180.00"
                        className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
                    />
                </label>
            </div>

            {formError && (
                <p className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    {formError}
                </p>
            )}

            <div className="mt-5 flex justify-end">
                <button
                    disabled={saving}
                    type="submit"
                    className="rounded-lg bg-orange-500 px-5 py-2 font-semibold text-white hover:bg-orange-600 disabled:cursor-not-allowed disabled:bg-orange-300"
                >
                    {saving ? 'Salvando...' : 'Salvar'}
                </button>
            </div>
        </form>
    )
}