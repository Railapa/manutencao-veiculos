import type { OsStatus } from "../types"
import { OS_LABEL } from "../workshop"

export function StatusBadge({ status }: { status: OsStatus }) {
  return <span className={`badge badge-${status}`}>{OS_LABEL[status]}</span>
}
