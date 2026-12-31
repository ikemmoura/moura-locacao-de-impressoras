import { useContext, useState, type ReactNode } from 'react'
import { ErroDoCampo } from './campos'

type Props = {
  rotulo?: string
  /** Começa aberto, para não esconder o que já está preenchido. */
  aberto?: boolean
  /** Campos (ou listas) de dentro: um erro em algum deles abre a seção. */
  campos: readonly string[]
  children: ReactNode
}

/** Guarda o que raramente é preenchido. */
export function MaisOpcoes({ rotulo = 'Mais opções', aberto = false, campos, children }: Props) {
  const [expandido, setExpandido] = useState(aberto)
  const erro = useContext(ErroDoCampo)
  const temErro = campos.some((c) => erro === c || erro?.startsWith(`${c}.`))
  return (
    <details
      className="mt-5 border-t border-linha pt-4"
      open={expandido || temErro}
      onToggle={(e) => setExpandido(e.currentTarget.open)}
    >
      <summary className="cursor-pointer font-semibold text-marca">{rotulo}</summary>
      <div className="mt-4">{children}</div>
    </details>
  )
}
