import completa from './logo-completa.webp'
import moura from './logo-moura.webp'

/** Só o nome e as setas: para espaços pequenos. Sempre sobre fundo claro. */
export function LogoMoura({ className = '' }: { className?: string }) {
  return <img src={moura} width={640} height={254} alt="Moura" className={`h-auto ${className}`} />
}

/** Com slogan, telefone e fita: para telas de abertura. */
export function LogoCompleta({ className = '' }: { className?: string }) {
  return (
    <img
      src={completa}
      width={1000}
      height={625}
      alt="Moura. Um nome forte em informática. 54 3343-1858"
      className={`h-auto ${className}`}
    />
  )
}
