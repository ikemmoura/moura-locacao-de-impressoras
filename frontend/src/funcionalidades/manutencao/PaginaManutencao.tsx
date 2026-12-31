import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useParams } from 'react-router'
import { formatarData } from '../../../../shared/dominio/data'
import { formatarReais } from '../../../../shared/dominio/dinheiro'
import { custoTotal, type ManutencaoDetalhada } from '../../../../shared/dominio/manutencao'
import { descreverLugar } from '../../../../shared/dominio/setor'
import { api } from '../../compartilhado/api'
import { Aviso, Botao, Status, Termo, Titulo, Voltar } from '../../compartilhado/ui'
import { CancelarChamado, ConcluirChamado } from './EncerrarChamado'
import { EtiquetaManutencao } from './EtiquetaManutencao'
import { Pecas } from './Pecas'

export function PaginaManutencao() {
  const { id } = useParams()
  const { data: chamado, error } = useQuery({
    queryKey: ['manutencoes', id],
    queryFn: () => api<ManutencaoDetalhada>(`/manutencoes/${id}`),
  })
  const [janela, setJanela] = useState<'concluir' | 'cancelar'>()
  const cache = useQueryClient()
  const reabrir = useMutation({
    mutationFn: () => api(`/manutencoes/${id}/reabertura`, 'POST', {}),
    onSuccess: () => cache.invalidateQueries(),
  })
  if (error) return <Aviso>{error.message}</Aviso>
  if (!chamado) return <p className="text-suave">Carregando…</p>
  const fechar = () => setJanela(undefined)
  return (
    <>
      <Voltar para="/manutencoes">Manutenção</Voltar>
      <Titulo
        acoes={
          <>
            {chamado.status === 'aberta' && (
              <>
                <Botao variante="secundario" onClick={() => setJanela('cancelar')}>
                  Cancelar chamado
                </Botao>
                <Botao onClick={() => setJanela('concluir')}>Concluir</Botao>
              </>
            )}
            {chamado.status === 'concluida' && (
              <Botao variante="secundario" disabled={reabrir.isPending} onClick={() => reabrir.mutate()}>
                Reabrir
              </Botao>
            )}
          </>
        }
      >
        Chamado {chamado.numero}
      </Titulo>
      <div className="grid gap-5">
        {reabrir.error && <Aviso>{reabrir.error.message}</Aviso>}
        <Resumo chamado={chamado} />
        <Pecas chamado={chamado} />
        <Custos chamado={chamado} />
      </div>
      {janela === 'concluir' && <ConcluirChamado chamado={chamado} fechar={fechar} />}
      {janela === 'cancelar' && <CancelarChamado chamado={chamado} fechar={fechar} />}
    </>
  )
}

function Resumo({ chamado: c }: { chamado: ManutencaoDetalhada }) {
  return (
    <section className="rounded-lg border border-linha bg-white p-5">
      <p className="text-lg font-semibold whitespace-pre-wrap">{c.problema}</p>
      <dl className="mt-4 grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
        <Termo nome="Impressora">
          {c.impressora}
          <span className="block font-normal text-suave">Série {c.numeroSerie}</span>
        </Termo>
        <Termo nome="Onde estava">
          {c.clienteNome ?? 'Conosco'}
          <span className="block font-normal text-suave">{descreverLugar(c)}</span>
        </Termo>
        <Termo nome="Situação da impressora">
          <Status valor={c.statusImpressora} />
        </Termo>
        <Termo nome="Chamado">
          <EtiquetaManutencao valor={c.status} />
          <span className="block font-normal text-suave">Aberto em {formatarData(c.abertaEm)}</span>
        </Termo>
      </dl>
      {c.status === 'concluida' && c.conclusao && (
        <div className="mt-4 border-t border-linha pt-4">
          <h2 className="font-semibold">Concluído em {formatarData(c.conclusao.concluidaEm)}</h2>
          <p className="mt-1 whitespace-pre-wrap">{c.conclusao.solucao}</p>
        </div>
      )}
      {c.motivoCancelamento && <p className="mt-4">Motivo do cancelamento: {c.motivoCancelamento}</p>}
    </section>
  )
}

function Custos({ chamado: c }: { chamado: ManutencaoDetalhada }) {
  return (
    <section className="rounded-lg border border-linha bg-white p-5">
      <h2 className="font-semibold">Custos</h2>
      <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-4 lg:grid-cols-4">
        <Termo nome="Peças">{formatarReais(c.custoPecasCentavos)}</Termo>
        <Termo nome="Serviço">{formatarReais(c.conclusao?.custoServicoCentavos ?? 0)}</Termo>
        <Termo nome="Total do chamado">{formatarReais(custoTotal(c))}</Termo>
        <Termo nome="Esta impressora até hoje">{formatarReais(c.custoDaImpressoraCentavos)}</Termo>
      </dl>
      <p className="mt-3 text-sm text-suave">
        O custo da impressora soma toner, peças e serviços dos chamados concluídos.
      </p>
    </section>
  )
}
