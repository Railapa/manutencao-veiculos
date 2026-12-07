import { useState, type SubmitEvent } from "react"
import { API } from "../api"
import axios from "axios"
import type { Vehicle } from "../types"

type VehicleFormProps = {
    onSaved: (vehicle: Vehicle) => void
    vehicle?: Vehicle
}

export const VehicleForm = ({ onSaved, vehicle }: VehicleFormProps) => {

    const [client, setClient] = useState(vehicle?.cliente ?? "")
    const [brand, setBrand] = useState(vehicle?.marca ?? "")
    const [model, setModel] = useState(vehicle?.modelo ?? "")
    const [year, setYear] = useState(vehicle?.ano ?? String(vehicle?.ano ?? ""))
    const [mileage, setMileage] = useState(vehicle?.km_atual ?? String(vehicle?.km_atual ?? ""))
    const [formError, setFormError] = useState("")
    const [saving, setSaving] = useState(false)

    async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
        e.preventDefault()
        setFormError("")

        const objetoAPI = {
            cliente: client.trim(),
            marca: brand.trim(),
            modelo: model.trim(),
            ano: year === "" ? null : Number(year),
            km_atual: mileage === "" ? null : Number(mileage),
        }

        if (objetoAPI.marca === "") {
            return setFormError("Informe a marca do veículo")
        } else if (objetoAPI.modelo === "") {
            return setFormError("Informe o modelo do veículo")
        }

        try {
            setSaving(true)
            if (vehicle) {
                const putAPI = await axios.put<Vehicle>(`${API}/vehicles/${vehicle?.id}`, objetoAPI)
                onSaved(putAPI.data)

            } else {
                const postAPI = await axios.post<Vehicle>(`${API}/vehicles`, objetoAPI)
                setClient('')
                setBrand('')
                setModel('')
                setYear('')
                setMileage('')
                onSaved(postAPI.data)
            }

        } catch (err) {
            setFormError("Não foi possível salvar o veículo. Tente novamente")
            console.error(err)
        } finally {
            setSaving(false)
        }

    }

    return (
        <form onSubmit={handleSubmit} className={vehicle ? "form" : "form sheet sheet-sticky"}>
            {!vehicle && (
                <h2>Novo veículo</h2>
            )}

            <div className="fields two">
                <label className="field span-all">
                    Cliente
                    <input
                        value={client}
                        onChange={(e) => setClient(e.target.value)}
                        type="text"
                        placeholder="Nome do dono"
                    />
                </label>

                <label className="field">
                    Marca
                    <input
                        required
                        value={brand}
                        onChange={(e) => setBrand(e.target.value)}
                        type="text"
                        placeholder="Fiat"
                    />
                </label>

                <label className="field">
                    Modelo
                    <input
                        value={model}
                        required
                        onChange={(e) => setModel(e.target.value)}
                        type="text"
                        placeholder="Uno"
                    />
                </label>

                <label className="field">
                    Ano
                    <input
                        value={year}
                        onChange={(e) => setYear(e.target.value)}
                        type="number"
                        placeholder="2012"
                    />
                </label>

                <label className="field">
                    Quilometragem
                    <input
                        value={mileage}
                        onChange={(e) => setMileage(e.target.value)}
                        type="number"
                        placeholder="98000"
                    />
                </label>
            </div>

            {formError && (
                <p className="banner form-error">{formError}</p>
            )}

            <div className="form-actions">
                <button type="submit" disabled={saving} className="btn">
                    {saving ? "Salvando..." : vehicle ? "Salvar alterações" : "Guardar na lista"}
                </button>
            </div>
        </form>
    )
}