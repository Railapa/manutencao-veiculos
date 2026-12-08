import { useEffect } from "react"
import { createPortal } from "react-dom"
import { formatDate } from "../reminders"
import type { Maintenance } from "../types"
import { OS_LABEL, capitalizeFirst, formatKm, formatMoney, formatPhone } from "../workshop"
import { Plate } from "./Plate"

type ReceiptVehicle = {
  cliente: string | null
  marca: string
  modelo: string
  ano: number | null
  placa: string
  telefone: string | null
}

type OsReceiptProps = {
  item: Maintenance
  vehicle: ReceiptVehicle
  onClose: () => void
}

export function OsReceipt({ item, vehicle, onClose }: OsReceiptProps) {
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onClose])

  const titulo = item.status === "orcamento" ? "ORÇAMENTO" : "ORDEM DE SERVIÇO"
  const conferidos = [
    item.checklist_entrada?.estepe ? "Estepe" : "",
    item.checklist_entrada?.macaco ? "Macaco / Chave de roda" : "",
    item.checklist_entrada?.documentos ? "Documentos" : "",
    item.checklist_entrada?.pertences ? "Pertences retirados" : "",
  ].filter(Boolean)
  const linhas = receiptLines(item)
  const temVistoria = Boolean(item.nivel_combustivel || conferidos.length > 0 || item.avarias_entrada)
  const temRevisao = Boolean(item.proxima_data || item.intervalo_km)

  return createPortal(
    <div className="modal-backdrop print-backdrop" onClick={onClose}>
      <div
        className="modal-sheet print-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="receipt-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="print-actions">
          <button type="button" className="btn" onClick={() => window.print()}>
            Imprimir / Salvar PDF
          </button>
          <button type="button" className="btn-ghost" onClick={onClose}>
            Fechar
          </button>
        </div>

        <article className="print-sheet">
          <header className="print-head">
            <p className="print-shop">Oficina</p>
            <h1 id="receipt-title">{titulo} #{item.id}</h1>
            <p className="print-meta">
              <span className="mono">{formatDate(item.data_servico)}</span>
              <span>{OS_LABEL[item.status]}</span>
            </p>
          </header>

          <section className="print-grid">
            <div>
              <h2>Cliente</h2>
              <p>{vehicle.cliente ? capitalizeFirst(vehicle.cliente) : "Não informado"}</p>
              <p>{vehicle.telefone ? formatPhone(vehicle.telefone) : "Telefone não informado"}</p>
            </div>
            <div>
              <h2>Veículo</h2>
              <p>
                {capitalizeFirst(vehicle.marca)} {capitalizeFirst(vehicle.modelo)}
                {vehicle.ano ? ` · ${vehicle.ano}` : ""}
              </p>
              <p>Quilometragem do serviço: <span className="mono">{formatKm(item.km)}</span></p>
            </div>
            <Plate placa={vehicle.placa} size="lg" />
          </section>

          {temVistoria && (
            <section className="print-block">
              <h2>Vistoria de entrada</h2>
              {item.nivel_combustivel && <p>Combustível: {item.nivel_combustivel}</p>}
              {conferidos.length > 0 && <p>Conferido: {conferidos.join(", ")}</p>}
              {item.avarias_entrada && <p>Avarias pré-existentes: {item.avarias_entrada}</p>}
            </section>
          )}

          {item.observacoes && (
            <section className="print-block">
              <h2>Diagnóstico técnico ou relato do cliente</h2>
              <p>{item.observacoes}</p>
            </section>
          )}

          <section className="print-block">
            <h2>Serviços e peças</h2>
            <table className="print-table">
              <thead>
                <tr>
                  <th>Descrição</th>
                  <th>Tipo</th>
                  <th className="num">Qtd</th>
                  <th className="num">Valor unitário</th>
                  <th className="num">Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {linhas.map((linha, index) => (
                  <tr key={`${index}-${linha.tipo}-${linha.descricao}`}>
                    <td>{linha.descricao}</td>
                    <td>{linha.tipo}</td>
                    <td className="num mono">{linha.qtd}</td>
                    <td className="num mono">{linha.unitario}</td>
                    <td className="num mono">{linha.subtotal}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="print-summary">
            <p><span>Total de peças</span><strong className="mono">{formatMoney(item.valor_pecas)}</strong></p>
            <p><span>Total de mão de obra</span><strong className="mono">{formatMoney(item.valor_mao_de_obra)}</strong></p>
            <p className="print-grand"><span>Total geral</span><strong className="mono">{formatMoney(item.custo ?? item.valor_pecas + item.valor_mao_de_obra)}</strong></p>
            <p><span>Forma de pagamento</span><strong>{item.forma_pagamento ?? "A definir"}</strong></p>
            <p><span>Situação</span><strong>{item.pago ? "Pago" : "A receber"}</strong></p>
            {temRevisao && (
              <p>
                <span>Próxima revisão</span>
                <strong className="mono">
                  {item.proxima_data ? formatDate(item.proxima_data) : "Sem data"}
                  {item.intervalo_km ? ` · ${item.intervalo_km.toLocaleString("pt-BR")} km` : ""}
                </strong>
              </p>
            )}
          </section>

          <footer className="print-signs">
            <div>
              <span />
              <p>Cliente</p>
            </div>
            <div>
              <span />
              <p>Responsável técnico / Oficina</p>
            </div>
          </footer>
        </article>
      </div>
    </div>,
    document.body,
  )
}

function receiptLines(item: Maintenance) {
  if (item.itens.length > 0) {
    return item.itens.map((line) => ({
      descricao: line.descricao,
      tipo: line.tipo === "peca" ? "Peça" : "Mão de obra",
      qtd: String(line.quantidade),
      unitario: formatMoney(line.valor_unitario),
      subtotal: formatMoney(line.quantidade * line.valor_unitario),
    }))
  }

  const titulo = capitalizeFirst(item.servico)
  return [
    {
      descricao: titulo,
      tipo: "Peças",
      qtd: "—",
      unitario: formatMoney(item.valor_pecas),
      subtotal: formatMoney(item.valor_pecas),
    },
    {
      descricao: titulo,
      tipo: "Mão de obra",
      qtd: "—",
      unitario: formatMoney(item.valor_mao_de_obra),
      subtotal: formatMoney(item.valor_mao_de_obra),
    },
  ]
}
