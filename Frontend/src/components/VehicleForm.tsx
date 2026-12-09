import { useState, type SubmitEvent } from "react"
import axios from "axios"
import { API, readApiError } from "../api"
import type { Vehicle } from "../types"
import { formatPhone, isValidPlaca, isValidTelefone, normalizePlaca } from "../workshop"

type VehicleFormProps = {
  onSaved: (vehicle: Vehicle) => void
  vehicle?: Vehicle
  embedded?: boolean
}

export const VehicleForm = ({ onSaved, vehicle, embedded = false }: VehicleFormProps) => {
  const [client, setClient] = useState(vehicle?.cliente ?? "")
  const [plate, setPlate] = useState(vehicle?.placa ?? "")
  const [phone, setPhone] = useState(vehicle?.telefone ? formatPhone(vehicle.telefone) : "")
  const [brand, setBrand] = useState(vehicle?.marca ?? "")
  const [model, setModel] = useState(vehicle?.modelo ?? "")
  const [year, setYear] = useState(vehicle?.ano == null ? "" : String(vehicle.ano))
  const [mileage, setMileage] = useState(vehicle?.km_atual == null ? "" : String(vehicle.km_atual))
  const [formError, setFormError] = useState("")
  const [saving, setSaving] = useState(false)

  function edit<T>(setter: (value: T) => void) {
    return (value: T) => {
      setFormError("")
      setter(value)
    }
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError("")

    const placa = normalizePlaca(plate)
    if (!isValidPlaca(placa)) {
      return setFormError("Informe uma placa válida, como ABC-1D23")
    }
    if (!isValidTelefone(phone)) {
      return setFormError("Informe um telefone com DDD, ou deixe em branco")
    }
    if (brand.trim() === "") return setFormError("Informe a marca do veículo")
    if (model.trim() === "") return setFormError("Informe o modelo do veículo")

    const payload = {
      cliente: client.trim(),
      placa,
      telefone: phone.trim(),
      marca: brand.trim(),
      modelo: model.trim(),
      ano: year === "" ? null : Number(year),
      km_atual: mileage === "" ? null : Number(mileage),
    }

    try {
      setSaving(true)
      if (vehicle) {
        const response = await axios.put<Vehicle>(`${API}/vehicles/${vehicle.id}`, payload)
        onSaved(response.data)
      } else {
        const response = await axios.post<Vehicle>(`${API}/vehicles`, payload)
        setClient("")
        setPlate("")
        setPhone("")
        setBrand("")
        setModel("")
        setYear("")
        setMileage("")
        onSaved(response.data)
      }
    } catch (err) {
      setFormError(readApiError(err, "Não foi possível salvar o veículo. Tente novamente"))
      console.error(err)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className={vehicle || embedded ? "form" : "form sheet sheet-sticky"}>
      {!vehicle && <h2>Cadastrar veículo</h2>}

      <div className="fields two">
        <label className="field span-all">
          Cliente
          <input
            value={client}
            onChange={(event) => edit(setClient)(event.target.value)}
            type="text"
            placeholder="Nome do dono"
          />
        </label>

        <label className="field">
          Placa
          <input
            required
            className="input-plate"
            value={plate}
            onChange={(event) => edit(setPlate)(event.target.value.toUpperCase())}
            onBlur={() => { if (plate.trim()) setPlate(normalizePlaca(plate)) }}
            type="text"
            maxLength={8}
            placeholder="ABC-1D23"
            autoComplete="off"
          />
        </label>

        <label className="field">
          WhatsApp
          <input
            className="input-mono"
            value={phone}
            onChange={(event) => edit(setPhone)(event.target.value)}
            onBlur={() => { if (phone.trim()) setPhone(formatPhone(phone)) }}
            type="tel"
            placeholder="(11) 98888-7777"
          />
        </label>

        <label className="field">
          Marca
          <input
            required
            value={brand}
            onChange={(event) => edit(setBrand)(event.target.value)}
            type="text"
            placeholder="Honda"
          />
        </label>

        <label className="field">
          Modelo
          <input
            required
            value={model}
            onChange={(event) => edit(setModel)(event.target.value)}
            type="text"
            placeholder="Civic"
          />
        </label>

        <label className="field">
          Ano
          <input
            className="input-mono"
            value={year}
            onChange={(event) => edit(setYear)(event.target.value)}
            type="number"
            placeholder="2018"
          />
        </label>

        <label className="field">
          Quilometragem
          <input
            className="input-mono"
            value={mileage}
            onChange={(event) => edit(setMileage)(event.target.value)}
            type="number"
            min="0"
            placeholder="84200"
          />
        </label>
      </div>

      {formError && <p className="banner form-error">{formError}</p>}

      <div className="form-actions">
        <button type="submit" disabled={saving} className="btn">
          {saving ? "Salvando..." : vehicle ? "Salvar alterações" : "Cadastrar veículo"}
        </button>
      </div>
    </form>
  )
}
