import { useQuery } from '@tanstack/react-query'
import type { ResumoConta } from '../../../shared/dominio/despesa'
import { api } from './api'

const UMA_HORA = 60 * 60 * 1000

/** Contas atrasadas ou perto do vencimento. */
export function useAvisos(): ResumoConta[] {
  const { data } = useQuery({
    queryKey: ['contas', 'avisos'],
    queryFn: () => api<ResumoConta[]>('/contas/avisos'),
    refetchInterval: UMA_HORA,
  })
  return data ?? []
}
