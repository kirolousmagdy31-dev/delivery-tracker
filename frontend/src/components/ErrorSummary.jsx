import { CircleAlert } from 'lucide-react'

export default function ErrorSummary({ ref, title, items = [], message, onRetry }) {
  return (
    <div className="error-summary" role="alert" tabIndex={-1} ref={ref} aria-labelledby="error-summary-title">
      <CircleAlert size={16} className="error-summary-icon" aria-hidden="true" />
      <div>
        <h2 id="error-summary-title">{title}</h2>
        {message ? (
          <p>
            {message}
            {onRetry && (
              <>
                {' '}
                <button type="button" className="text-button" onClick={onRetry}>
                  Try again
                </button>
              </>
            )}
          </p>
        ) : (
          <ul>
            {items.map((item) => (
              <li key={item.field}>
                <a
                  href={`#${item.field}`}
                  onClick={(e) => {
                    e.preventDefault()
                    document.getElementById(item.field)?.focus()
                  }}
                >
                  {item.label}: {item.message}
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
