import { useState } from 'react'
import { Check, Eye, EyeOff } from 'lucide-react'
import Field from './Field.jsx'
import { PASSWORD_RULES } from '../utils/validation.js'

export function PasswordRules({ id, value }) {
  return (
    <ul className="password-rules" id={id}>
      {PASSWORD_RULES.map((rule) => {
        const met = rule.test(value)
        return (
          <li key={rule.id} className={met ? 'is-met' : undefined}>
            <span className="password-rule-mark" aria-hidden="true">
              {met && <Check size={12} strokeWidth={3} />}
            </span>
            {rule.label}
            <span className="visually-hidden">{met ? ' (done)' : ' (not yet)'}</span>
          </li>
        )
      })}
    </ul>
  )
}

export default function PasswordField(props) {
  const [visible, setVisible] = useState(false)

  const toggle = (
    <button
      type="button"
      className="field-toggle"
      onClick={() => setVisible((v) => !v)}
      aria-label={visible ? 'Hide password' : 'Show password'}
      aria-pressed={visible}
    >
      {visible ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
    </button>
  )

  return <Field {...props} type={visible ? 'text' : 'password'} trailing={toggle} spellCheck={false} />
}
