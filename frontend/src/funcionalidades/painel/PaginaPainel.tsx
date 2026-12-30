import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import type { ResumoPainel } from '../../../../shared/contratos/respostas'
import type { TotaisCobranca } from '../../../../shared/dominio/cobranca'
import { formatarReais } from '../../../../shared/dominio/dinheiro'
import { NOME_STATUS, STATUS_IMPRESSORA } from '../../../../shared/dominio/impressora'
import { Aviso, classeBotao, COR_STATUS, Titulo } from '../../compartilhado/ui'
import { api } from '../../compartilhado/api'
import { usePode } from '../../compartilhado/sessao'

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
      {data.financeiro && <Financeiro {...data.financeiro} />}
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
        <Link
          to="/clientes"
          className="self-start rounded-lg border border-linha bg-white p-5 hover:border-marca"
        >
          <span className="font-semibold">Clientes ativos</span>
          <span className="mt-2 block text-4xl font-semibold tabular-nums">{data.clientesAtivos}</span>
        </Link>
      </div>
    </>
  )
}

function Financeiro({ atrasadoCentavos, aReceberCentavos, recebidoCentavos }: TotaisCobranca) {
  const valores = [
    {
      nome: 'Atrasado',
      situacao: 'atrasada',
      centavos: atrasadoCentavos,
      cor: atrasadoCentavos ? 'text-erro' : '',
    },
    { nome: 'A receber', situacao: 'aberta', centavos: aReceberCentavos, cor: '' },
    { nome: 'Recebido neste mês', situacao: 'paga', centavos: recebidoCentavos, cor: '' },
  ]
  return (
    <section
      aria-label="Cobranças"
      className="mb-5 grid divide-y divide-linha rounded-lg border border-linha bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0"
    >
      {valores.map((v) => (
        <Link
          key={v.nome}
          to={`/cobrancas?situacao=${v.situacao}`}
          className="px-5 py-4 hover:bg-marca-clara"
        >
          <span className="text-suave">{v.nome}</span>
          <span className={`block text-2xl font-semibold tabular-nums ${v.cor}`}>
            {formatarReais(v.centavos)}
          </span>
        </Link>
      ))}
    </section>
  )
}
