import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { formatarData, hojeNoBrasil } from '../../../../shared/dominio/data'
import {
  descreverPrazo,
  NOME_CATEGORIA,
  NOME_SITUACAO_CONTA,
  type ResumoConta,
} from '../../../../shared/dominio/despesa'
import { formatarReais } from '../../../../shared/dominio/dinheiro'
import { SITUACOES, situacaoDe } from '../../../../shared/dominio/pagamento'
import {
  Aviso,
  Botao,
  CampoBusca,
  classeBotao,
  EtiquetaSituacao,
  Filtro,
  Paginacao,
  Tabela,
  Titulo,
  Vazio,
} from '../../compartilhado/ui'
import { useLista } from '../../compartilhado/useLista'
import { OPCOES_CATEGORIA } from './CamposDaDespesa'
import { DetalheConta } from './DetalheConta'
import { FormularioConta } from './FormularioConta'

type Janela = { tipo: 'nova' } | { tipo: 'detalhe' | 'editar'; conta: ResumoConta }

export function PaginaDespesas() {
  const { data, error, filtros, filtrar } = useLista<ResumoConta>('contas')
  const [janela, setJanela] = useState<Janela>()
  const fechar = () => setJanela(undefined)
  return (
    <>
      <Titulo
        acoes={
          <>
            <Link to="/despesas/fixas" className={classeBotao('secundario')}>
              Despesas fixas
            </Link>
            <Botao onClick={() => setJanela({ tipo: 'nova' })}>
              <Plus size={18} />
              Nova conta
            </Botao>
          </>
        }
      >
        Despesas
      </Titulo>
      <div className="mb-4 flex flex-wrap gap-2">
        <CampoBusca
          rotulo="Buscar por descrição ou fornecedor"
          valor={filtros.get('q') ?? ''}
          mudar={(v) => filtrar('q', v)}
        />
        <Filtro
          rotulo="Situação"
          valor={filtros.get('situacao') ?? ''}
          opcoes={[
            ['', 'Em aberto'],
            ...SITUACOES.map((s) => [s, NOME_SITUACAO_CONTA[s]] as const),
            ['todas', 'Todas'],
          ]}
          mudar={(v) => filtrar('situacao', v)}
        />
        <Filtro
          rotulo="Categoria"
          valor={filtros.get('categoria') ?? ''}
          opcoes={[['', 'Todas as categorias'], ...OPCOES_CATEGORIA]}
          mudar={(v) => filtrar('categoria', v)}
        />
      </div>
      {error && <Aviso>{error.message}</Aviso>}
      {data &&
        (data.itens.length ? (
          <ListaDeContas contas={data.itens} abrir={(conta) => setJanela({ tipo: 'detalhe', conta })} />
        ) : (
          <Vazio>
            {filtros.size
              ? 'Nenhuma conta encontrada com estes filtros.'
              : 'Nenhuma conta em aberto. Cadastre aluguel, água e luz em Despesas fixas para lançar todo mês.'}
          </Vazio>
        ))}
      {data && <Paginacao {...data} mudar={(p) => filtrar('pagina', String(p))} />}
      {janela?.tipo === 'nova' && <FormularioConta fechar={fechar} />}
      {janela?.tipo === 'editar' && <FormularioConta conta={janela.conta} fechar={fechar} />}
      {janela?.tipo === 'detalhe' && (
        <DetalheConta
          conta={janela.conta}
          fechar={fechar}
          editar={() => setJanela({ tipo: 'editar', conta: janela.conta })}
        />
      )}
    </>
  )
}

function ListaDeContas({ contas, abrir }: { contas: ResumoConta[]; abrir: (c: ResumoConta) => void }) {
  const hoje = hojeNoBrasil()
  return (
    <Tabela
      itens={contas}
      abrir={abrir}
      colunas={[
        {
          titulo: 'Conta',
          celula: (c) => (
            <>
              {c.descricao}
              <span className="block font-normal text-suave">
                {c.status === 'aberta' ? descreverPrazo(c.vencimento, hoje) : NOME_CATEGORIA[c.categoria]}
              </span>
            </>
          ),
        },
        { titulo: 'Categoria', soTelaGrande: true, celula: (c) => NOME_CATEGORIA[c.categoria] },
        { titulo: 'Vencimento', soTelaGrande: true, celula: (c) => formatarData(c.vencimento) },
        {
          titulo: 'Situação',
          celula: (c) => <EtiquetaSituacao valor={situacaoDe(c, hoje)} nomes={NOME_SITUACAO_CONTA} />,
        },
        {
          titulo: 'Valor',
          direita: true,
          celula: (c) => (
            <span className="whitespace-nowrap">
              {formatarReais(c.pagamento?.valorCentavos ?? c.valorCentavos)}
              {c.prevista && <span className="block text-sm text-suave">previsto</span>}
            </span>
          ),
        },
      ]}
    />
  )
}
