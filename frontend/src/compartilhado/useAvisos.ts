import { useQuery } from '@tanstack/react-query'
import type { ResumoConta } from '../../../shared/dominio/despesa'
import { api } from './api'
import { usePode } from './sessao'

const UMA_HORA = 60 * 60 * 1000

/** Contas atrasadas ou perto do vencimento; vazio para quem não vê despesas. */
export function useAvisos(): ResumoConta[] {
  const { data } = useQuery({
    queryKey: ['contas', 'avisos'],
    queryFn: () => api<ResumoConta[]>('/contas/avisos'),
    enabled: usePode('despesas'),
    refetchInterval: UMA_HORA,
  })
  return data ?? []
}
