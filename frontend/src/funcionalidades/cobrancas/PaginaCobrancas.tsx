import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import type { ContratoDoMes } from '../../../../shared/contratos/respostas'
import { normalizar } from '../../../../shared/dominio/texto'
import { api } from '../../compartilhado/api'
import { Aviso, CampoBusca, classeBotao, Filtro, SeletorDeMes, Titulo, Vazio } from '../../compartilhado/ui'
import { useMes } from '../../compartilhado/useMes'
import { CartaoDoContrato } from './CartaoDoContrato'
import { DetalheCobranca } from './DetalheCobranca'
import { GerarCobrancas } from './GerarCobrancas'
import { faltaContador } from './resumoDoMes'

const FILTROS = {
  todos: { nome: 'Todos os clientes', mostrar: () => true },
  contador: { nome: 'Falta o contador', mostrar: (c: ContratoDoMes) => c.impressoras.some(faltaContador) },
  receber: {
    nome: 'Falta receber',
    mostrar: (c: ContratoDoMes) => c.cobrancas.some((x) => x.status === 'aberta'),
  },
}
type NomeDoFiltro = keyof typeof FILTROS
const OPCOES = Object.entries(FILTROS).map(([valor, { nome }]) => [valor as NomeDoFiltro, nome] as const)

/** O mês inteiro em uma tela: informar contadores, gerar e receber. */
export function PaginaCobrancas() {
  const { mes, atual, mudar } = useMes()
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState<NomeDoFiltro>('todos')
  const [aberta, setAberta] = useState<string>()
  const { data, error } = useQuery({
    queryKey: ['cobrancas', 'mes', mes],
    queryFn: () => api<ContratoDoMes[]>(`/cobrancas/mes?competencia=${mes}`),
  })
  const visiveis = data?.filter(
    (c) => FILTROS[filtro].mostrar(c) && normalizar(c.clienteNome).includes(normalizar(busca)),
  )
  return (
    <>
      <Titulo
        acoes={
          <>
            <Link to="/cobrancas/todas" className={classeBotao('discreto')}>
              Todas as cobranças
            </Link>
            <SeletorDeMes valor={mes} mudar={mudar} ultimo={atual} />
          </>
        }
      >
        Cobranças
      </Titulo>
      {error && <Aviso>{error.message}</Aviso>}
      {data?.length === 0 && <Vazio>Nenhum contrato para cobrar neste mês.</Vazio>}
      {data && data.length > 0 && (
        <>
          <GerarCobrancas key={mes} contratos={data} competencia={mes} />
          <div className="mb-4 flex flex-wrap gap-2">
            <CampoBusca rotulo="Buscar cliente" valor={busca} mudar={setBusca} />
            <Filtro rotulo="Mostrar" valor={filtro} opcoes={OPCOES} mudar={setFiltro} />
          </div>
        </>
      )}
      {data && data.length > 0 && visiveis?.length === 0 && <Vazio>Nenhum cliente nesta situação.</Vazio>}
      <ul className="grid gap-4">
        {visiveis?.map((c) => (
          <CartaoDoContrato
            key={`${mes} ${c.contratoId}`}
            contrato={c}
            competencia={mes}
            abrirCobranca={setAberta}
          />
        ))}
      </ul>
      {aberta && <DetalheCobranca id={aberta} fechar={() => setAberta(undefined)} />}
    </>
  )
}
