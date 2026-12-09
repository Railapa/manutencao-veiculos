import { useEffect, useState } from "react"
import axios from "axios"
import { API, readApiError } from "../api"
import type { CatalogItem, ItemTipo } from "../types"
import { formatMoney } from "../workshop"

type CatalogModalProps = {
  onClose: () => void
  onChange: () => void
}

export function CatalogModal({ onClose, onChange }: CatalogModalProps) {
  const [items, setItems] = useState<CatalogItem[]>([])
  const [query, setQuery] = useState("")
  const [descricao, setDescricao] = useState("")
  const [tipo, setTipo] = useState<ItemTipo>("peca")
  const [preco, setPreco] = useState("")
  const [editingId, setEditingId] = useState<number | null>(null)
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onClose])

  useEffect(() => {
    axios.get<CatalogItem[]>(`${API}/catalog`)
      .then((response) => setItems(response.data))
      .catch(() => setError("Não foi possível carregar o catálogo"))
  }, [])

  const visiveis = items.filter((item) => (
    item.descricao.toLocaleLowerCase("pt-BR").includes(query.trim().toLocaleLowerCase("pt-BR"))
  ))

  function resetForm() {
    setDescricao("")
    setTipo("peca")
    setPreco("")
    setEditingId(null)
  }

  async function handleSave() {
    setError("")
    const precoNumero = preco.trim() === "" ? 0 : Number(preco)
    if (descricao.trim() === "") {
      setError("Informe a descrição do item")
      return
    }
    if (!Number.isFinite(precoNumero) || precoNumero < 0) {
      setError("Preço padrão inválido")
      return
    }
    const payload = { descricao: descricao.trim(), tipo, preco_padrao: precoNumero }
    try {
      setSaving(true)
      if (editingId === null) {
        const response = await axios.post<CatalogItem>(`${API}/catalog`, payload)
        setItems((atuais) => [...atuais, response.data].sort((a, b) => a.descricao.localeCompare(b.descricao, "pt-BR")))
      } else {
        const response = await axios.put<CatalogItem>(`${API}/catalog/${editingId}`, payload)
        setItems((atuais) => atuais
          .map((item) => (item.id === editingId ? response.data : item))
          .sort((a, b) => a.descricao.localeCompare(b.descricao, "pt-BR")))
      }
      resetForm()
      onChange()
    } catch (err) {
      setError(readApiError(err, "Não foi possível salvar o item"))
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(item: CatalogItem) {
    setError("")
    try {
      await axios.delete(`${API}/catalog/${item.id}`)
      setItems((atuais) => atuais.filter((entry) => entry.id !== item.id))
      if (editingId === item.id) resetForm()
      onChange()
    } catch (err) {
      setError(readApiError(err, "Não foi possível apagar o item"))
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet catalog-sheet" role="dialog" aria-modal="true" aria-labelledby="catalog-title" onClick={(event) => event.stopPropagation()}>
        <div className="modal-head">
          <h2 id="catalog-title">Catálogo de preços</h2>
          <button type="button" className="btn-text" onClick={onClose}>Fechar</button>
        </div>

        <label className="field">
          Buscar
          <input value={query} onChange={(event) => setQuery(event.target.value)} type="search" placeholder="Óleo, filtro, alinhamento" />
        </label>

        <div className="catalog-form">
          <label className="field">
            Descrição
            <input value={descricao} onChange={(event) => setDescricao(event.target.value)} type="text" maxLength={150} placeholder="Filtro de óleo" />
          </label>
          <label className="field">
            Tipo
            <select value={tipo} onChange={(event) => setTipo(event.target.value as ItemTipo)}>
              <option value="peca">Peça</option>
              <option value="mao_de_obra">Mão de obra</option>
            </select>
          </label>
          <label className="field">
            Preço padrão (R$)
            <input className="input-mono" value={preco} onChange={(event) => setPreco(event.target.value)} type="number" min="0" step="0.01" placeholder="0" />
          </label>
          <div className="catalog-form-actions">
            {editingId !== null && (
              <button type="button" className="btn-text" onClick={resetForm}>Cancelar</button>
            )}
            <button type="button" className="btn" onClick={() => { void handleSave() }} disabled={saving}>
              {saving ? "Salvando..." : editingId === null ? "Cadastrar" : "Salvar"}
            </button>
          </div>
        </div>

        {error && <p className="banner">{error}</p>}

        <ul className="catalog-list">
          {visiveis.map((item) => (
            <li key={item.id}>
              <div>
                <strong>{item.descricao}</strong>
                <span className={`quiet-pill ${item.tipo === "peca" ? "" : "quiet-pill-work"}`}>
                  {item.tipo === "peca" ? "Peça" : "Mão de obra"}
                </span>
              </div>
              <span className="mono">{formatMoney(item.preco_padrao)}</span>
              <div className="catalog-row-actions">
                <button
                  type="button"
                  className="btn-text"
                  onClick={() => {
                    setEditingId(item.id)
                    setDescricao(item.descricao)
                    setTipo(item.tipo)
                    setPreco(String(item.preco_padrao))
                    setError("")
                  }}
                >
                  Editar
                </button>
                <button type="button" className="btn-text danger" onClick={() => { void handleDelete(item) }}>
                  Apagar
                </button>
              </div>
            </li>
          ))}
          {visiveis.length === 0 && <li className="catalog-empty">Nenhum item com esse nome.</li>}
        </ul>
      </div>
    </div>
  )
}
