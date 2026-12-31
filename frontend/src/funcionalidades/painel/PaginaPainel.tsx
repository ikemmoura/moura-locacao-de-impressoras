import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import type { ResumoPainel } from '../../../../shared/contratos/respostas'
import type { TotaisCobranca } from '../../../../shared/dominio/cobranca'
import type { TotaisContas } from '../../../../shared/dominio/despesa'
import { NOME_STATUS, STATUS_IMPRESSORA } from '../../../../shared/dominio/impressora'
import { Aviso, classeBotao, COR_STATUS, Titulo } from '../../compartilhado/ui'
import { api } from '../../compartilhado/api'
import { usePode } from '../../compartilhado/sessao'
import { Avisos } from './Avisos'
import { Totais, type Total } from './Totais'

export function PaginaPainel() {
  const { data, error } = useQuery({ queryKey: ['painel'], queryFn: () => api<ResumoPainel>('/painel') })
  const podeImportar = usePode('importacao')
  if (error) return <Aviso>{error.message}</Aviso>
  if (!data) return <p className="text-suave">Carregando…</p>
  const total = STATUS_IMPRESSORA.reduce((s, k) => s + data.impressoras[k], 0)
  return (
    <>
      <Titulo>Painel</Titulo>
      {total === 0 && data.clientesAtivos === 0 && (
        <div className="mb-5 rounded-lg border border-linha bg-white p-5">
          <h2 className="font-semibold">Comece pelos seus cadastros</h2>
          <p className="mt-1 mb-4 text-sm text-suave">
            Traga suas planilhas de clientes e impressoras ou cadastre um a um.
          </p>
          <div className="flex flex-wrap gap-2">
            {podeImportar && (
              <Link to="/importar" className={classeBotao()}>
                Importar planilha
              </Link>
            )}
            <Link to="/impressoras" className={classeBotao('secundario')}>
              Ver impressoras
            </Link>
          </div>
        </div>
      )}
      <Avisos />
      {data.financeiro && (
        <Totais titulo="Cobranças" rota="/cobrancas" totais={totaisDeCobranca(data.financeiro)} />
      )}
      {data.despesas && <Totais titulo="Despesas" rota="/despesas" totais={totaisDeContas(data.despesas)} />}
      <div className="grid gap-5 lg:grid-cols-[1fr_16rem]">
        <section className="rounded-lg border border-linha bg-white p-5">
          <div className="flex items-baseline justify-between">
            <h2 className="font-semibold">Impressoras</h2>
            <span className="text-sm text-suave">{total} no total</span>
          </div>
          {total > 0 && (
            <div className="mt-4 flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden>
              {STATUS_IMPRESSORA.filter((s) => data.impressoras[s]).map((s) => (
                <div key={s} className={COR_STATUS[s]} style={{ flexGrow: data.impressoras[s] }} />
              ))}
            </div>
          )}
          <ul className="mt-3 divide-y divide-linha">
            {STATUS_IMPRESSORA.map((s) => (
              <li key={s}>
                <Link
                  to={`/impressoras?status=${s}`}
                  className="flex items-center gap-3 py-3 hover:text-marca"
                >
                  <span className={`size-2.5 rounded-full ${COR_STATUS[s]}`} />
                  <span className="flex-1">{NOME_STATUS[s]}</span>
                  <span className="text-lg font-semibold tabular-nums">{data.impressoras[s]}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <div className="grid grid-cols-2 content-start gap-3 lg:grid-cols-1">
          <Numero nome="Clientes ativos" rota="/clientes" valor={data.clientesAtivos} />
          <Numero nome="Chamados abertos" rota="/manutencoes" valor={data.manutencoesAbertas} />
          <Numero
            nome="Produtos acabando"
            rota="/estoque?situacao=acabando"
            valor={data.produtosAcabando}
            alerta
          />
        </div>
      </div>
    </>
  )
}

type PropsNumero = { nome: string; rota: string; valor: number; alerta?: boolean }

/** `alerta` destaca o número quando não é zero. */
function Numero({ nome, rota, valor, alerta }: PropsNumero) {
  return (
    <Link to={rota} className="rounded-lg border border-linha bg-white p-4 hover:border-marca">
      <span className="font-semibold">{nome}</span>
      <span
        className={`mt-1 block text-3xl font-semibold tabular-nums ${alerta && valor ? 'text-erro' : ''}`}
      >
        {valor}
      </span>
    </Link>
  )
}

const totaisDeCobranca = (t: TotaisCobranca): Total[] => [
  { nome: 'Atrasado', situacao: 'atrasada', centavos: t.atrasadoCentavos, alerta: true },
  { nome: 'A receber', situacao: 'aberta', centavos: t.aReceberCentavos },
  { nome: 'Recebido neste mês', situacao: 'paga', centavos: t.recebidoCentavos },
]
const totaisDeContas = (t: TotaisContas): Total[] => [
  { nome: 'Atrasado', situacao: 'atrasada', centavos: t.atrasadoCentavos, alerta: true },
  { nome: 'A pagar', situacao: 'aberta', centavos: t.aPagarCentavos },
  { nome: 'Pago neste mês', situacao: 'paga', centavos: t.pagoCentavos },
]
