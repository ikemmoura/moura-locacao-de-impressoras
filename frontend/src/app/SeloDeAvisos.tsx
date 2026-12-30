import { useAvisos } from '../compartilhado/useAvisos'

/** Quantas contas pedem atenção, ao lado do item do menu. */
export function SeloDeAvisos() {
  const total = useAvisos().length
  if (!total) return null
  return (
    <span className="min-w-5 rounded-full bg-erro px-1.5 text-center text-xs leading-5 font-semibold text-white md:ml-auto">
      <span aria-hidden>{total}</span>
      <span className="sr-only">
        {total === 1 ? ', 1 conta pede atenção' : `, ${total} contas pedem atenção`}
      </span>
    </span>
  )
}
