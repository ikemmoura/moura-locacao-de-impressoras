import { Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { classeCampo } from './campos'

export function CampoBusca({
  valor,
  mudar,
  rotulo,
}: {
  valor: string
  mudar: (v: string) => void
  rotulo: string
}) {
  const [texto, setTexto] = useState(valor)
  useEffect(() => {
    if (texto === valor) return
    const t = setTimeout(() => mudar(texto), 300)
    return () => clearTimeout(t)
  }, [texto])
  return (
    <div className="relative min-w-56 flex-1">
      <Search size={18} className="absolute top-1/2 left-3 -translate-y-1/2 text-suave" />
      <input
        type="search"
        aria-label={rotulo}
        placeholder={rotulo}
        className={`${classeCampo} pl-10`}
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
      />
    </div>
  )
}

export function Filtro<T extends string>({
  rotulo,
  valor,
  opcoes,
  mudar,
}: {
  rotulo: string
  valor: T
  opcoes: readonly (readonly [T, string])[]
  mudar: (v: T) => void
}) {
  return (
    <select
      aria-label={rotulo}
      className={`${classeCampo} !w-auto`}
      value={valor}
      onChange={(e) => mudar(e.target.value as T)}
    >
      {opcoes.map(([v, t]) => (
        <option key={v} value={v}>
          {t}
        </option>
      ))}
    </select>
  )
}
