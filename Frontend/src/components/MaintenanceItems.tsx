import type { ItemTipo, MaintenanceItem } from "../types"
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

  function update(key: string, patch: Partial<ItemDraft>) {
    onChange(items.map((item) => (item.key === key ? { ...item, ...patch } : item)))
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

      {items.length === 0 && <p className="hint">Nenhum item lançado. O total da OS antiga permanece até você salvar uma lista.</p>}

      <div className="item-list">
        {items.map((item) => (
          <div className="item-row" key={item.key}>
            <label className="field">
              Descrição
              <input
                value={item.descricao}
                onChange={(event) => update(item.key, { descricao: event.target.value })}
                type="text"
                maxLength={150}
                placeholder="Filtro de óleo"
              />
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
