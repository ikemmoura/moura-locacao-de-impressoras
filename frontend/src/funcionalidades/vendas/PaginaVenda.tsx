import { useQuery } from '@tanstack/react-query'
import { Printer } from 'lucide-react'
import { useState } from 'react'
import { useParams } from 'react-router'
import { formatarData } from '../../../../shared/dominio/data'
import { VENDA_NO_BALCAO, type VendaDetalhada } from '../../../../shared/dominio/venda'
import { api } from '../../compartilhado/api'
import { SituacaoDoPagamento, VerEmCobrancas } from '../../compartilhado/SituacaoDoPagamento'
import { Aviso, Botao, Termo, Titulo, Voltar } from '../../compartilhado/ui'
import { CancelarVenda } from './CancelarVenda'
import { FolhaDaVenda } from './FolhaDaVenda'
import { ParcelasDaVenda } from './ParcelasDaVenda'
import { ValoresDaVenda } from './ValoresDaVenda'

export function PaginaVenda() {
  const { id } = useParams()
  const { data: venda, error } = useQuery({
    queryKey: ['vendas', id],
    queryFn: () => api<VendaDetalhada>(`/vendas/${id}`),
  })
  const [cancelando, setCancelando] = useState(false)
  if (error) return <Aviso>{error.message}</Aviso>
  if (!venda) return <p className="text-suave">Carregando…</p>
  const clienteNome = venda.cliente?.nome ?? VENDA_NO_BALCAO
  return (
    <>
      <div className="print:hidden">
        <Voltar para="/vendas">Vendas</Voltar>
        <Titulo
          acoes={
            <>
              {!venda.canceladaEm && (
                <Botao variante="secundario" onClick={() => setCancelando(true)}>
                  Cancelar venda
                </Botao>
              )}
              <Botao onClick={() => window.print()}>
                <Printer size={18} />
                Imprimir
              </Botao>
            </>
          }
        >
          {clienteNome}
        </Titulo>
        <section className="rounded-lg border border-linha bg-white p-5">
          <dl className="mb-4 grid gap-x-6 gap-y-4 sm:grid-cols-3">
            <Termo nome="Venda">{venda.numero}</Termo>
            <Termo nome="Data">{formatarData(venda.data)}</Termo>
            {venda.canceladaEm && <Termo nome="Cancelada em">{formatarData(venda.canceladaEm)}</Termo>}
          </dl>
          <ValoresDaVenda venda={venda} />
          <Pagamento cobrancas={venda.cobrancas} clienteNome={clienteNome} />
        </section>
      </div>
      <FolhaDaVenda venda={venda} />
      {cancelando && <CancelarVenda venda={venda} fechar={() => setCancelando(false)} />}
    </>
  )
}

function Pagamento({ cobrancas, clienteNome }: Pick<VendaDetalhada, 'cobrancas'> & { clienteNome: string }) {
  const [primeira] = cobrancas
  if (!primeira) return null
  if (primeira.parcelas === 1) return <SituacaoDoPagamento cobranca={primeira} clienteNome={clienteNome} />
  return (
    <section className="mt-6">
      <div className="flex items-baseline justify-between">
        <h2 className="font-semibold">Parcelas</h2>
        <VerEmCobrancas clienteNome={clienteNome} />
      </div>
      <ParcelasDaVenda cobrancas={cobrancas} />
    </section>
  )
}
