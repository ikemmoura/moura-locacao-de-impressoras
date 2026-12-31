import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Printer } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { formatarData } from '../../../../shared/dominio/data'
import { emAndamento, NOME_STATUS_ORDEM, type OrdemDetalhada } from '../../../../shared/dominio/ordem'
import { api } from '../../compartilhado/api'
import { usePode } from '../../compartilhado/sessao'
import { Aviso, Botao, EtiquetaSituacao, Termo, Titulo, Voltar } from '../../compartilhado/ui'
import { CancelarOrdem, EntregarOrdem, ReabrirOrdem } from './AcoesDaOrdem'
import { EditarOrdem } from './EditarOrdem'
import { FolhaDaOrdem } from './FolhaDaOrdem'
import { ValoresDaOrdem } from './ValoresDaOrdem'

const JANELAS = {
  editar: EditarOrdem,
  entregar: EntregarOrdem,
  cancelar: CancelarOrdem,
  reabrir: ReabrirOrdem,
}
type Acao = keyof typeof JANELAS

export function PaginaOrdem() {
  const { id } = useParams()
  const { data: ordem, error } = useQuery({
    queryKey: ['ordens', id],
    queryFn: () => api<OrdemDetalhada>(`/ordens/${id}`),
  })
  const [acao, setAcao] = useState<Acao>()
  if (error) return <Aviso>{error.message}</Aviso>
  if (!ordem) return <p className="text-suave">Carregando…</p>
  const Janela = acao && JANELAS[acao]
  return (
    <>
      <div className="print:hidden">
        <Voltar para="/ordens">Ordens de serviço</Voltar>
        <Titulo acoes={<Acoes ordem={ordem} agir={setAcao} />}>{ordem.cliente.nome}</Titulo>
        <div className="grid gap-5">
          <Resumo ordem={ordem} />
          <Servico ordem={ordem} />
        </div>
      </div>
      <FolhaDaOrdem ordem={ordem} />
      {Janela && <Janela ordem={ordem} fechar={() => setAcao(undefined)} />}
    </>
  )
}

function Acoes({ ordem, agir }: { ordem: OrdemDetalhada; agir: (acao: Acao) => void }) {
  const cache = useQueryClient()
  const podeReabrir = usePode('cobrancas')
  const mudar = useMutation({
    mutationFn: (status: 'aberta' | 'pronta') => api(`/ordens/${ordem.id}/situacao`, 'POST', { status }),
    onSettled: () => cache.invalidateQueries(),
  })
  const aberta = ordem.status === 'aberta'
  return (
    <>
      {mudar.error && <Aviso>{mudar.error.message}</Aviso>}
      <Botao variante="secundario" onClick={() => window.print()}>
        <Printer size={18} />
        Imprimir
      </Botao>
      {emAndamento(ordem) && (
        <>
          <Botao variante="secundario" onClick={() => agir('cancelar')}>
            Cancelar
          </Botao>
          <Botao
            variante="secundario"
            disabled={mudar.isPending}
            onClick={() => mudar.mutate(aberta ? 'pronta' : 'aberta')}
          >
            {aberta ? 'Marcar como pronta' : 'Voltar para aberta'}
          </Botao>
          <Botao variante={aberta ? 'primario' : 'secundario'} onClick={() => agir('editar')}>
            Preencher serviço
          </Botao>
          <Botao variante={aberta ? 'secundario' : 'primario'} onClick={() => agir('entregar')}>
            Entregar
          </Botao>
        </>
      )}
      {ordem.status === 'entregue' && podeReabrir && (
        <Botao variante="secundario" onClick={() => agir('reabrir')}>
          Reabrir
        </Botao>
      )}
    </>
  )
}

function Resumo({ ordem }: { ordem: OrdemDetalhada }) {
  return (
    <section className="rounded-lg border border-linha bg-white p-5">
      <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
        <Termo nome="Ordem de serviço">{ordem.numero}</Termo>
        <Termo nome="Situação">
          <EtiquetaSituacao valor={ordem.status} nomes={NOME_STATUS_ORDEM} />
        </Termo>
        <Termo nome="Aberta em">{formatarData(ordem.abertaEm)}</Termo>
        {ordem.entregueEm && <Termo nome="Entregue em">{formatarData(ordem.entregueEm)}</Termo>}
        <Termo nome="Equipamento">{ordem.equipamento}</Termo>
        {ordem.numeroSerie && <Termo nome="Número de série">{ordem.numeroSerie}</Termo>}
        {ordem.cliente.telefone && <Termo nome="Telefone">{ordem.cliente.telefone}</Termo>}
      </dl>
      <h2 className="mt-5 font-semibold">Defeito relatado</h2>
      <p className="whitespace-pre-wrap">{ordem.defeito}</p>
      {ordem.observacoes && <p className="mt-3 whitespace-pre-wrap text-suave">{ordem.observacoes}</p>}
    </section>
  )
}

function Servico({ ordem }: { ordem: OrdemDetalhada }) {
  return (
    <section className="rounded-lg border border-linha bg-white p-5">
      <h2 className="font-semibold">Serviço feito</h2>
      <p className={`mb-4 whitespace-pre-wrap ${ordem.servico ? '' : 'text-suave'}`}>
        {ordem.servico ?? 'Ainda não preenchido.'}
      </p>
      <ValoresDaOrdem ordem={ordem} />
      {ordem.cobranca && <SituacaoDoPagamento ordem={ordem} cobranca={ordem.cobranca} />}
    </section>
  )
}

type PropsPagamento = { ordem: OrdemDetalhada; cobranca: NonNullable<OrdemDetalhada['cobranca']> }

function SituacaoDoPagamento({ ordem, cobranca: { pagamento, vencimento } }: PropsPagamento) {
  const podeReceber = usePode('cobrancas')
  return (
    <p className="mt-3">
      {pagamento
        ? `Recebido em ${formatarData(pagamento.data)}.`
        : `A receber, vence em ${formatarData(vencimento)}.`}{' '}
      {podeReceber && (
        <Link
          to={`/cobrancas/todas?q=${encodeURIComponent(ordem.cliente.nome)}`}
          className="text-marca underline"
        >
          Ver em Cobranças
        </Link>
      )}
    </p>
  )
}
