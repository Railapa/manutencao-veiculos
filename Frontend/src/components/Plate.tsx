type PlateProps = {
  placa: string
  size?: "md" | "lg"
}

export function Plate({ placa, size = "md" }: PlateProps) {
  return (
    <span className={`plate plate-${size}`} aria-label={`Placa ${placa}`}>
      <span className="plate-band" aria-hidden="true">Brasil</span>
      <span className="plate-code">{placa}</span>
    </span>
  )
}
