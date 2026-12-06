export default function ChoiceGroup({ name, legend, options, value, onChange, error, disabled, columns, stackOnPhone }) {
  const errorId = `${name}-error`
  return (
    <fieldset
      className={`choice-group${error ? ' field-invalid' : ''}`}
      aria-describedby={error ? errorId : undefined}
      disabled={disabled}
    >
      <legend className="field-label">{legend}</legend>
      <div
        className={`choice-options${stackOnPhone ? ' choice-options-stack' : ''}`}
        style={columns ? { '--choice-columns': columns } : undefined}>
        {options.map((option, index) => (
          <label key={option.id} className="choice">
            <input
              type="radio"
              id={index === 0 ? name : undefined}
              name={name}
              value={option.id}
              checked={value === option.id}
              onChange={() => onChange(name, option.id)}
            />
            <span className="choice-title">{option.title}</span>
            {option.detail && <span className="choice-detail">{option.detail}</span>}
          </label>
        ))}
      </div>
      <p className="field-error" id={errorId} aria-live="polite">
        {error}
      </p>
    </fieldset>
  )
}
