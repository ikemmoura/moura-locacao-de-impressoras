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
import { api } from '../../compartilhado/api'
import { Aviso, Botao, Titulo } from '../../compartilhado/ui'
import {
  AlterarValor,
  EncerrarContrato,
  InstalarImpressora,
  ReajustarContrato,
  RetirarImpressora,
} from './AcoesDoContrato'
import { FormularioContrato } from './FormularioContrato'

type Acao =
  | { tipo: 'editar' | 'instalar' | 'reajustar' | 'encerrar' }
  | { tipo: 'retirar' | 'valor'; instalacao: InstalacaoDetalhada }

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
  const instaladas = contrato.instalacoes.filter((i) => !i.retiradaEm)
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
              {!instaladas.length && (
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
        <section className="rounded-lg border border-linha bg-white p-5">
          <h2 className="text-lg font-semibold">Impressoras instaladas</h2>
          {!instaladas.length && <p className="mt-2 text-suave">Nenhuma impressora instalada.</p>}
          <ul className="divide-y divide-linha">
            {instaladas.map((i) => (
              <LinhaInstalada
                key={i.id}
                instalacao={i}
                fixo={contrato.modalidade === 'fixo'}
                agir={setAcao}
              />
            ))}
          </ul>
        </section>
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
    case 'valor':
      return <AlterarValor {...p} instalacao={acao.instalacao} />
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

function LinhaInstalada({
  instalacao: i,
  fixo,
  agir,
}: {
  instalacao: InstalacaoDetalhada
  fixo: boolean
  agir: (a: Acao) => void
}) {
  return (
    <li className="flex flex-wrap items-center gap-x-6 gap-y-2 py-3">
      <div className="min-w-56 flex-1">
        <p className="font-semibold">{i.impressora}</p>
        <p className="text-sm text-suave">
          Série {i.numeroSerie}
          {i.local && `, em ${i.local}`}, desde {formatarData(i.instaladaEm)}
        </p>
      </div>
      {fixo && <span className="font-semibold tabular-nums">{formatarReais(i.valorMensalCentavos)}</span>}
      <div className="-mx-2 flex">
        {fixo && (
          <Botao variante="discreto" className="!px-2" onClick={() => agir({ tipo: 'valor', instalacao: i })}>
            Mudar valor
          </Botao>
        )}
        <Botao variante="discreto" className="!px-2" onClick={() => agir({ tipo: 'retirar', instalacao: i })}>
          Retirar
        </Botao>
      </div>
    </li>
  )
}

function Retiradas({ instalacoes }: { instalacoes: InstalacaoDetalhada[] }) {
  return (
    <details className="rounded-lg border border-linha bg-white p-5">
      <summary className="cursor-pointer font-semibold">Impressoras retiradas: {instalacoes.length}</summary>
      <ul className="mt-2 divide-y divide-linha">
        {instalacoes.map((i) => (
          <li key={i.id} className="py-3">
            {i.impressora}, série {i.numeroSerie}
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
