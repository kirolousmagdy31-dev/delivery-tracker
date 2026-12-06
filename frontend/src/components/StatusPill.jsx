import { statusInfo } from '../utils/orderStatus.js'

export default function StatusPill({ status }) {
  const info = statusInfo(status)
  return <span className={`status-pill status-${info.tone}`}>{info.label}</span>
}
