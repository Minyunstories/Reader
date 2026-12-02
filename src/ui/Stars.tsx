import { Icon } from './Icon'

/** Rating from 0 to 5 stars. A click on the current rating clears it. */
export function Stars({ value, onChange, size = 22 }: { value: number; onChange?: (value: number) => void; size?: number }) {
  if (!onChange) {
    if (value <= 0) return null
    return (
      <span className="stars readonly" aria-label={`${value} von 5 Sternen`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className={n <= value ? 'on' : ''}>
            <Icon name="star" size={size} filled={n <= value} />
          </span>
        ))}
      </span>
    )
  }
  return (
    <span className="stars" role="radiogroup" aria-label="Bewertung">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} ${n === 1 ? 'Stern' : 'Sterne'}`}
          className={`star-button ${n <= value ? 'on' : ''}`}
          onClick={() => onChange(value === n ? 0 : n)}
        >
          <Icon name="star" size={size} filled={n <= value} />
        </button>
      ))}
    </span>
  )
}
