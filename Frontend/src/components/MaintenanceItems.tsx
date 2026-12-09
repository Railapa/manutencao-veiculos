import { useEffect, useState } from "react"
import axios from "axios"
import { API, readApiError } from "../api"
import type { CatalogItem, ItemTipo, MaintenanceItem } from "../types"
import { formatMoney } from "../workshop"

export type ItemDraft = {
  key: string
  descricao: string
  tipo: ItemTipo
  quantidade: string
  valor_unitario: string
}

export const FUEL_LEVELS = ["Reserva", "1/4", "1/2", "3/4", "Cheio"]

export function emptyItem(): ItemDraft {
  return {
    key: crypto.randomUUID(),
    descricao: "",
    tipo: "peca",
    quantidade: "1",
    valor_unitario: "",
  }
}

export function draftsFrom(items: MaintenanceItem[]): ItemDraft[] {
  return items.map((item) => ({
    key: String(item.id),
    descricao: item.descricao,
    tipo: item.tipo,
    quantidade: String(item.quantidade),
    valor_unitario: Number(item.valor_unitario).toFixed(2),
  }))
}

export function itemPayload(items: ItemDraft[]) {
  return items
    .filter((item) => item.descricao.trim() !== "" || item.valor_unitario.trim() !== "")
    .map((item) => ({
      descricao: item.descricao.trim(),
      tipo: item.tipo,
      quantidade: Number(item.quantidade),
      valor_unitario: Number(item.valor_unitario),
    }))
}

export function itemTotals(items: ItemDraft[]) {
  let pecas = 0
  let mao = 0
  for (const item of items) {
    const quantidade = Number(item.quantidade)
    const valor = Number(item.valor_unitario)
    if (!Number.isFinite(quantidade) || !Number.isFinite(valor) || quantidade < 0 || valor < 0) continue
    const linha = quantidade * valor
    if (item.tipo === "peca") pecas += linha
    else mao += linha
  }
  return { pecas, mao, geral: pecas + mao }
}

export function itemError(items: ItemDraft[]) {
  for (const item of itemPayload(items)) {
    if (item.descricao === "") return "Informe a descrição de cada item"
    if (!Number.isInteger(item.quantidade) || item.quantidade < 1) return "A quantidade do item precisa ser pelo menos 1"
    if (!Number.isFinite(item.valor_unitario) || item.valor_unitario < 0) return "O valor unitário não pode ser negativo"
  }
  return ""
}

type EditorProps = {
  items: ItemDraft[]
  onChange: (items: ItemDraft[]) => void
  onSave?: () => void
  saving?: boolean
  dirty?: boolean
}

export function MaintenanceItemsEditor({ items, onChange, onSave, saving = false, dirty = false }: EditorProps) {
  const totais = itemTotals(items)
  const [catalog, setCatalog] = useState<CatalogItem[]>([])
  const [openKey, setOpenKey] = useState<string | null>(null)
  const [catalogError, setCatalogError] = useState("")

  useEffect(() => {
    let active = true
    axios.get<CatalogItem[]>(`${API}/catalog`)
      .then((response) => { if (active) setCatalog(response.data) })
      .catch(() => { if (active) setCatalog([]) })
    function refresh() {
      axios.get<CatalogItem[]>(`${API}/catalog`)
        .then((response) => setCatalog(response.data))
        .catch(() => undefined)
    }
    window.addEventListener("catalog-updated", refresh)
    return () => {
      active = false
      window.removeEventListener("catalog-updated", refresh)
    }
  }, [])

  function update(key: string, patch: Partial<ItemDraft>) {
    onChange(items.map((item) => (item.key === key ? { ...item, ...patch } : item)))
  }

  function suggestionsFor(descricao: string) {
    const termo = descricao.trim().toLocaleLowerCase("pt-BR")
    if (termo.length < 1) return []
    return catalog
      .filter((item) => item.descricao.toLocaleLowerCase("pt-BR").includes(termo))
      .slice(0, 6)
  }

  function known(descricao: string) {
    const termo = descricao.trim().toLocaleLowerCase("pt-BR")
    if (!termo) return true
    return catalog.some((item) => item.descricao.toLocaleLowerCase("pt-BR") === termo)
  }

  async function saveToCatalog(item: ItemDraft) {
    setCatalogError("")
    const preco = item.valor_unitario.trim() === "" ? 0 : Number(item.valor_unitario)
    if (!Number.isFinite(preco) || preco < 0) {
      setCatalogError("Informe um valor unitário válido antes de salvar no catálogo")
      return
    }
    try {
      const response = await axios.post<CatalogItem>(`${API}/catalog`, {
        descricao: item.descricao.trim(),
        tipo: item.tipo,
        preco_padrao: preco,
      })
      setCatalog((atuais) => [...atuais, response.data].sort((a, b) => a.descricao.localeCompare(b.descricao, "pt-BR")))
      window.dispatchEvent(new Event("catalog-updated"))
    } catch (err) {
      setCatalogError(readApiError(err, "Não foi possível salvar no catálogo"))
    }
  }

  return (
    <div className="item-editor">
      <div className="item-editor-head">
        <p className="group-label">Itens da ordem de serviço</p>
        <button
          type="button"
          className="btn-ghost btn-small"
          onClick={() => onChange([...items, emptyItem()])}
        >
          + Adicionar item
        </button>
      </div>

      {catalogError && <p className="banner">{catalogError}</p>}
      {items.length === 0 && <p className="hint">Nenhum item lançado. O total da OS antiga permanece até você salvar uma lista.</p>}

      <div className="item-list">
        {items.map((item) => (
          <div className="item-row" key={item.key}>
            <label className="field">
              Descrição
              <span className="suggest">
                <input
                  value={item.descricao}
                  onChange={(event) => {
                    update(item.key, { descricao: event.target.value })
                    setOpenKey(item.key)
                  }}
                  onFocus={() => setOpenKey(item.key)}
                  onBlur={() => window.setTimeout(() => setOpenKey((atual) => (atual === item.key ? null : atual)), 120)}
                  type="text"
                  maxLength={150}
                  placeholder="Filtro de óleo"
                  autoComplete="off"
                />
                {openKey === item.key && suggestionsFor(item.descricao).length > 0 && (
                  <ul className="suggest-menu">
                    {suggestionsFor(item.descricao).map((sugestao) => (
                      <li key={sugestao.id}>
                        <button
                          type="button"
                          onMouseDown={(event) => event.preventDefault()}
                          onClick={() => {
                            update(item.key, {
                              descricao: sugestao.descricao,
                              tipo: sugestao.tipo,
                              valor_unitario: Number(sugestao.preco_padrao).toFixed(2),
                            })
                            setOpenKey(null)
                          }}
                        >
                          <span>{sugestao.descricao}</span>
                          <span className="suggest-meta">
                            {sugestao.tipo === "peca" ? "Peça" : "Mão de obra"}
                            <strong className="mono">{formatMoney(sugestao.preco_padrao)}</strong>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </span>
              {item.descricao.trim() !== "" && !known(item.descricao) && (
                <button type="button" className="btn-text catalog-save" onClick={() => { void saveToCatalog(item) }}>
                  Salvar no catálogo
                </button>
              )}
            </label>
            <label className="field">
              Tipo
              <select
                value={item.tipo}
                onChange={(event) => update(item.key, { tipo: event.target.value as ItemTipo })}
              >
                <option value="peca">Peça</option>
                <option value="mao_de_obra">Mão de obra</option>
              </select>
            </label>
            <label className="field">
              Qtd
              <input
                className="input-mono"
                value={item.quantidade}
                onChange={(event) => update(item.key, { quantidade: event.target.value })}
                type="number"
                min="1"
                step="1"
              />
            </label>
            <label className="field">
              Valor unitário (R$)
              <input
                className="input-mono"
                value={item.valor_unitario}
                onChange={(event) => update(item.key, { valor_unitario: event.target.value })}
                type="number"
                min="0"
                step="0.01"
                placeholder="0"
              />
            </label>
            <button
              type="button"
              className="btn-text danger item-remove"
              onClick={() => onChange(items.filter((entry) => entry.key !== item.key))}
            >
              Remover
            </button>
          </div>
        ))}
      </div>

      <div className="item-totals">
        <div>
          <span>Total peças</span>
          <strong className="mono">{formatMoney(totais.pecas)}</strong>
        </div>
        <div>
          <span>Total mão de obra</span>
          <strong className="mono">{formatMoney(totais.mao)}</strong>
        </div>
        <div>
          <span>Total geral</span>
          <strong className="mono">{formatMoney(totais.geral)}</strong>
        </div>
      </div>

      {onSave && (
        <div className="form-actions">
          <button type="button" className="btn" onClick={onSave} disabled={!dirty || saving}>
            {saving ? "Salvando..." : "Salvar itens"}
          </button>
        </div>
      )}
    </div>
  )
}
