export default function Field({
  id,
  label,
  hint,
  error,
  trailing,
  inputRef,
  describedBy: extraIds,
  as: Control = 'input',
  optional = false,
  children,
  className = '',
  ...controlProps
}) {
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = `${id}-error`
  const describedBy = [hintId, extraIds, error ? errorId : null].filter(Boolean).join(' ') || undefined

  return (
    <div className={`field${error ? ' field-invalid' : ''} ${className}`.trim()}>
      <label className="field-label" htmlFor={id}>
        {label}
        {optional && <span className="field-optional"> (optional)</span>}
      </label>
      <div className="field-control">
        <Control
          ref={inputRef}
          id={id}
          name={id}
          className={`field-input field-${Control}`}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy}
          {...controlProps}
        >
          {children}
        </Control>
        {trailing}
      </div>
      {hint && (
        <div className="field-hint" id={hintId}>
          {hint}
        </div>
      )}
      <p className="field-error" id={errorId} aria-live="polite">
        {error}
      </p>
    </div>
  )
}
