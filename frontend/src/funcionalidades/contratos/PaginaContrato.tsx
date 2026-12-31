import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useParams } from 'react-router'
import {
  NOME_MODALIDADE,
  proximoReajuste,
  type ContratoDetalhado,
  type InstalacaoDetalhada,
} from '../../../../shared/dominio/contrato'
import { formatarData, hojeNoBrasil } from '../../../../shared/dominio/data'
import { descreverContador } from '../../../../shared/dominio/leitura'
import { descreverLugar } from '../../../../shared/dominio/setor'
import { api } from '../../compartilhado/api'
import { Aviso, Botao, Termo, Titulo, Voltar } from '../../compartilhado/ui'
import {
  AlterarInstalacao,
  EncerrarContrato,
  InstalarImpressora,
  ReajustarContrato,
  RetirarImpressora,
} from './AcoesDoContrato'
import { FormularioContrato } from './FormularioContrato'
import { Instaladas } from './Instaladas'

type Acao =
  | { tipo: 'editar' | 'instalar' | 'reajustar' | 'encerrar' }
  | { tipo: 'retirar' | 'alterar'; instalacao: InstalacaoDetalhada }

export function PaginaContrato() {
  const { id } = useParams()
  const { data: contrato, error } = useQuery({
    queryKey: ['contratos', id],
    queryFn: () => api<ContratoDetalhado>(`/contratos/${id}`),
  })
  const [acao, setAcao] = useState<Acao>()
  if (error) return <Aviso>{error.message}</Aviso>
  if (!contrato) return <p className="text-suave">Carregando…</p>

  const ativo = !contrato.encerradoEm
  const temInstalada = contrato.instalacoes.some((i) => !i.retiradaEm)
  const retiradas = contrato.instalacoes.filter((i) => i.retiradaEm)
  return (
    <>
      <Voltar para="/contratos">Contratos</Voltar>
      <Titulo
        acoes={
          ativo && (
            <>
              <Botao variante="secundario" onClick={() => setAcao({ tipo: 'editar' })}>
                Editar
              </Botao>
              {proximoReajuste(contrato) <= hojeNoBrasil() && (
                <Botao variante="secundario" onClick={() => setAcao({ tipo: 'reajustar' })}>
                  Reajustar
                </Botao>
              )}
              {!temInstalada && (
                <Botao variante="secundario" onClick={() => setAcao({ tipo: 'encerrar' })}>
                  Encerrar
                </Botao>
              )}
              <Botao onClick={() => setAcao({ tipo: 'instalar' })}>
                <Plus size={18} />
                Instalar impressora
              </Botao>
            </>
          )
        }
      >
        {contrato.clienteNome}
      </Titulo>
      <div className="grid gap-5">
        <Termos contrato={contrato} />
        <Instaladas contrato={contrato} agir={setAcao} />
        {retiradas.length > 0 && <Retiradas instalacoes={retiradas} />}
      </div>
      {acao && <JanelaDaAcao acao={acao} contrato={contrato} fechar={() => setAcao(undefined)} />}
    </>
  )
}

function JanelaDaAcao({ acao, ...p }: { acao: Acao; contrato: ContratoDetalhado; fechar: () => void }) {
  switch (acao.tipo) {
    case 'editar':
      return <FormularioContrato {...p} />
    case 'instalar':
      return <InstalarImpressora {...p} />
    case 'reajustar':
      return <ReajustarContrato {...p} />
    case 'encerrar':
      return <EncerrarContrato {...p} />
    case 'retirar':
      return <RetirarImpressora {...p} instalacao={acao.instalacao} />
    case 'alterar':
      return <AlterarInstalacao {...p} instalacao={acao.instalacao} />
  }
}

function Termos({ contrato }: { contrato: ContratoDetalhado }) {
  return (
    <section className="rounded-lg border border-linha bg-white p-5">
      <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
        <Termo nome="Contrato">{contrato.numero}</Termo>
        <Termo nome="Tipo">{NOME_MODALIDADE[contrato.modalidade]}</Termo>
        <Termo nome="Início">{formatarData(contrato.inicio)}</Termo>
        <Termo nome="Vencimento">Dia {contrato.diaVencimento} do mês seguinte</Termo>
        {contrato.vigenciaAte && <Termo nome="Vigência até">{formatarData(contrato.vigenciaAte)}</Termo>}
        {contrato.encerradoEm ? (
          <Termo nome="Encerrado em">{formatarData(contrato.encerradoEm)}</Termo>
        ) : (
          <Termo nome="Próximo reajuste">{formatarData(proximoReajuste(contrato))}</Termo>
        )}
      </dl>
      {contrato.observacoes && <p className="mt-4 whitespace-pre-wrap text-suave">{contrato.observacoes}</p>}
    </section>
  )
}

function Retiradas({ instalacoes }: { instalacoes: InstalacaoDetalhada[] }) {
  return (
    <details className="rounded-lg border border-linha bg-white p-5">
      <summary className="cursor-pointer font-semibold">Impressoras retiradas: {instalacoes.length}</summary>
      <ul className="mt-2 divide-y divide-linha">
        {instalacoes.map((i) => (
          <li key={i.id} className="py-3">
            {[`${i.impressora}, série ${i.numeroSerie}`, descreverLugar(i)].filter(Boolean).join(', ')}
            <span className="block text-sm text-suave">
              De {formatarData(i.instaladaEm)} a {formatarData(i.retiradaEm)}, contador final:{' '}
              {descreverContador(i.contadorFinal!)}
            </span>
          </li>
        ))}
      </ul>
    </details>
  )
}
