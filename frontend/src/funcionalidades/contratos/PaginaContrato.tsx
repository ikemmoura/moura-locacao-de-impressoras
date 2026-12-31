import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Plus } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import {
  NOME_MODALIDADE,
  proximoReajuste,
  type ContratoDetalhado,
  type InstalacaoDetalhada,
} from '../../../../shared/dominio/contrato'
import { formatarData, hojeNoBrasil } from '../../../../shared/dominio/data'
import { formatarPrecoPorPagina, formatarReais } from '../../../../shared/dominio/dinheiro'
import { descreverContador } from '../../../../shared/dominio/leitura'
import { descreverLugar } from '../../../../shared/dominio/setor'
import { api } from '../../compartilhado/api'
import { Aviso, Botao, Titulo } from '../../compartilhado/ui'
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
      <Link to="/contratos" className="mb-3 inline-flex items-center gap-1 text-marca hover:underline">
        <ArrowLeft size={18} />
        Contratos
      </Link>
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
  const { paginas } = contrato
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
        {paginas && (
          <>
            <Termo nome="Valor mínimo">{formatarReais(paginas.valorMinimoCentavos)}</Termo>
            <Termo nome="Franquia P&B">
              {paginas.franquiaPb.toLocaleString('pt-BR')} páginas, depois{' '}
              {formatarPrecoPorPagina(paginas.precoPb)}
            </Termo>
            <Termo nome="Franquia colorida">
              {paginas.franquiaCor.toLocaleString('pt-BR')} páginas, depois{' '}
              {formatarPrecoPorPagina(paginas.precoCor)}
            </Termo>
          </>
        )}
      </dl>
      {contrato.observacoes && <p className="mt-4 whitespace-pre-wrap text-suave">{contrato.observacoes}</p>}
    </section>
  )
}

function Termo({ nome, children }: { nome: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-suave">{nome}</dt>
      <dd className="font-semibold">{children}</dd>
    </div>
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
