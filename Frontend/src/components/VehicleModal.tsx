import type { ReactNode } from "react"

type ModalProps = {
  title: string
  onClose: () => void
  children: ReactNode
}

export const VehicleModal = ({ title, onClose, children }: ModalProps) => {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="modal-head">
          <h2>{title}</h2>
          <button type="button" onClick={onClose} aria-label="Fechar" className="btn-text">
            Fechar
          </button>
        </div>

        {children}
      </div>
    </div>
  )
}