import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { afterEach, vi } from 'vitest'
import type { Papel } from '../../../shared/dominio/usuario'
import { ContextoUsuario } from './sessao'

// Apoio aos testes de interface: usuário, rotas e uma API de mentira.

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

type Resposta = { status?: number; corpo: unknown }
type Chamada = { metodo: string; rota: string; corpo: unknown }

/** `respostas` é indexado por "MÉTODO /rota", sem os parâmetros da URL. */
export function simularApi(respostas: Record<string, unknown | Resposta>): Chamada[] {
  const chamadas: Chamada[] = []
  vi.stubGlobal('fetch', async (url: string, opcoes: RequestInit = {}) => {
    const metodo = opcoes.method ?? 'GET'
    const rota = url.replace(/^\/api/, '')
    chamadas.push({ metodo, rota, corpo: opcoes.body ? JSON.parse(String(opcoes.body)) : undefined })
    const resposta = respostas[`${metodo} ${rota.split('?')[0]}`]
    if (resposta === undefined) throw new Error(`Rota não simulada: ${metodo} ${rota}`)
    const { status = 200, corpo } = ehResposta(resposta) ? resposta : { corpo: resposta }
    return Response.json(corpo, { status })
  })
  return chamadas
}
const ehResposta = (r: unknown): r is Resposta => typeof r === 'object' && r !== null && 'corpo' in r

export const pagina = <T,>(itens: T[]) => ({ itens, total: itens.length, pagina: 1, porPagina: 50 })

export function renderizar(conteudo: ReactNode, { papel = 'admin' as Papel, rota = '/' } = {}) {
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={cache}>
      <MemoryRouter initialEntries={[rota]}>
        <ContextoUsuario value={{ id: 'eu', email: 'eu@x.com', nome: 'Eu', papel, ativo: true }}>
          {conteudo}
        </ContextoUsuario>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}
