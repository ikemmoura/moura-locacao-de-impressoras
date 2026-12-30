/** A fita colorida da logo como divisa entre uma área branca e uma violeta. Usar uma vez por tela. */
export function Fita({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 224 30" preserveAspectRatio="none" aria-hidden className={`block w-full ${className}`}>
      <defs>
        <linearGradient id="cores-da-fita">
          <stop offset="0" stopColor="var(--color-fita-vermelho)" />
          <stop offset=".24" stopColor="var(--color-fita-laranja)" />
          <stop offset=".45" stopColor="var(--color-fita-amarelo)" />
          <stop offset=".72" stopColor="var(--color-fita-verde)" />
          <stop offset="1" stopColor="var(--color-fita-petroleo)" />
        </linearGradient>
      </defs>
      <path d="M0 6C40 27 92 26 136 18.5S200 9.5 224 15.5V30H0Z" className="fill-marca-noite" />
      <path
        d="M0 0C40 24 92 22 134 15S200 6 224 12V19C200 13 176 15 138 22S36 30 0 12Z"
        fill="url(#cores-da-fita)"
      />
    </svg>
  )
}
