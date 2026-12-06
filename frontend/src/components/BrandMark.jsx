import { Link } from 'react-router-dom'

export default function BrandMark() {
  return (
    <Link to="/" className="brand" aria-label="Shipr home">
      <span className="brand-name">Shipr</span>
    </Link>
  )
}
