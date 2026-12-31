import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import type { Pagina } from '../../../../shared/contratos/respostas'
import { api } from '../api'
import { Botao } from './Botao'
import { Campo } from './campos'

const MAX_OPCOES = 6

type Props<T> = {
  rotulo: string
  nome: string
  /** Rota de listagem, já com os filtros fixos. */
  rota: string
  descrever: (item: T) => string
  escolhido: T | undefined
  escolher: (item: T | undefined) => void
  /** O que fazer quando a busca não acha nada. */
  seNaoAchar?: string
}

/** Escolhe um registro (cliente, modelo) digitando parte dele. As opções aparecem ao entrar no campo. */
export function EscolhaComBusca<T extends { id: string }>({
  rotulo,
  nome,
  rota,
  descrever,
  escolhido,
  escolher,
  seNaoAchar = '',
}: Props<T>) {
  const [texto, setTexto] = useState('')
  const [aberta, setAberta] = useState(false)
  const { data, error } = useQuery({
    queryKey: ['escolha', rota, texto],
    queryFn: () => api<Pagina<T>>(`${rota}${rota.includes('?') ? '&' : '?'}q=${encodeURIComponent(texto)}`),
    enabled: !escolhido,
    placeholderData: (anterior) => anterior,
  })
  if (escolhido)
    return (
      <div>
        <p className="mb-1 text-sm font-medium">{rotulo}</p>
        <div className="flex items-center justify-between rounded-md border border-linha bg-marca-clara pl-3">
          <span className="font-semibold">{descrever(escolhido)}</span>
          <Botao variante="discreto" onClick={() => escolher(undefined)}>
            Trocar
          </Botao>
        </div>
      </div>
    )
  return (
    <div onFocus={() => setAberta(true)}>
      <Campo
        rotulo={rotulo}
        nome={nome}
        type="search"
        placeholder="Digite para buscar"
        value={texto}
        mudar={setTexto}
      />
      {aberta && (
        <ul className="mt-1 divide-y divide-linha overflow-hidden rounded-md border border-linha">
          {error && <li className="px-3 py-2 text-sm text-erro">{error.message}</li>}
          {data?.itens.length === 0 && (
            <li className="px-3 py-2 text-sm text-suave">Nada encontrado. {seNaoAchar}</li>
          )}
          {data?.itens.slice(0, MAX_OPCOES).map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className="w-full px-3 py-2 text-left hover:bg-marca-clara"
                onClick={() => escolher(item)}
              >
                {descrever(item)}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
