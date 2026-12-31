import type {
  CondicoesPaginas,
  ContratoDetalhado,
  InstalacaoDetalhada,
} from '../../../../shared/dominio/contrato'
import { formatarData } from '../../../../shared/dominio/data'
import { formatarPrecoPorPagina, formatarReais } from '../../../../shared/dominio/dinheiro'
import { agruparPorSetor, type GrupoDeSetor } from '../../../../shared/dominio/setor'
import { Botao } from '../../compartilhado/ui'

type AcaoDaInstalacao = { tipo: 'retirar' | 'alterar'; instalacao: InstalacaoDetalhada }
type Props = { agir: (a: AcaoDaInstalacao) => void }

export function Instaladas({ contrato, agir }: { contrato: ContratoDetalhado; agir: Props['agir'] }) {
  const grupos = agruparPorSetor(contrato.instalacoes.filter((i) => !i.retiradaEm))
  return (
    <section className="rounded-lg border border-linha bg-white p-5">
      <h2 className="text-lg font-semibold">Impressoras instaladas</h2>
      {!grupos.length && (
        <p className="mt-2 text-suave">
          Nenhuma ainda. O valor do contrato é a soma das impressoras: clique em Instalar impressora para
          informar o modelo, o número de série, o tipo de cobrança e o valor.
        </p>
      )}
      {grupos.map((grupo) => (
        <div key={grupo.setor ?? ''} className="mt-4 first-of-type:mt-2">
          {grupos.some((g) => g.setor) && <CabecalhoDoSetor grupo={grupo} />}
          <ul className="divide-y divide-linha">
            {grupo.itens.map((i) => (
              <Linha key={i.id} instalacao={i} agir={agir} />
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}

function CabecalhoDoSetor({ grupo }: { grupo: GrupoDeSetor<InstalacaoDetalhada> }) {
  const porPaginas = grupo.itens.some((i) => i.paginas)
  const total = grupo.itens.length
  const valor = grupo.itens.reduce((soma, i) => soma + i.valorMensalCentavos, 0)
  return (
    <div className="flex flex-wrap justify-between gap-x-4 rounded-md bg-fundo px-3 py-2">
      <h3 className="font-semibold">{grupo.setor ?? 'Sem setor'}</h3>
      <span className="text-suave tabular-nums">
        {total === 1 ? '1 impressora' : `${total} impressoras`}, {porPaginas && 'mín. '}
        {formatarReais(valor)}
      </span>
    </div>
  )
}

function Linha({ instalacao: i, agir }: Props & { instalacao: InstalacaoDetalhada }) {
  return (
    <li className="flex flex-wrap items-center gap-x-6 gap-y-2 py-3">
      <div className="min-w-56 flex-1">
        <p className="font-semibold">{i.impressora}</p>
        <p className="text-sm text-suave">
          Série {i.numeroSerie}
          {i.local && `, em ${i.local}`}, desde {formatarData(i.instaladaEm)}
        </p>
        {i.paginas && <p className="text-sm text-suave">{descreverFranquia(i.paginas)}</p>}
      </div>
      <span className="font-semibold tabular-nums">
        {i.paginas && 'mín. '}
        {formatarReais(i.valorMensalCentavos)}
      </span>
      <div className="-mx-2 flex">
        <Botao variante="discreto" className="!px-2" onClick={() => agir({ tipo: 'alterar', instalacao: i })}>
          Alterar
        </Botao>
        <Botao variante="discreto" className="!px-2" onClick={() => agir({ tipo: 'retirar', instalacao: i })}>
          Retirar
        </Botao>
      </div>
    </li>
  )
}

const descreverFranquia = ({ franquia, preco }: CondicoesPaginas) =>
  `${franquia.toLocaleString('pt-BR')} páginas incluídas, depois ${formatarPrecoPorPagina(preco)}`
