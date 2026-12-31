import { useState } from 'react'
import { NOME_SITUACAO, type ResumoCobranca } from '../../../../shared/dominio/cobranca'
import { situacaoDe, SITUACOES } from '../../../../shared/dominio/pagamento'
import { formatarCompetencia, formatarData, hojeNoBrasil } from '../../../../shared/dominio/data'
import { formatarReais } from '../../../../shared/dominio/dinheiro'
import {
  Aviso,
  CampoBusca,
  EtiquetaSituacao,
  Filtro,
  Paginacao,
  Tabela,
  Titulo,
  Vazio,
  Voltar,
} from '../../compartilhado/ui'
import { useLista } from '../../compartilhado/useLista'
import { DetalheCobranca } from './DetalheCobranca'

export function PaginaTodasCobrancas() {
  const { data, error, filtros, filtrar } = useLista<ResumoCobranca>('cobrancas')
  const [aberta, setAberta] = useState<string>()
  const hoje = hojeNoBrasil()
  return (
    <>
      <Voltar para="/cobrancas">Cobranças do mês</Voltar>
      <Titulo>Todas as cobranças</Titulo>
      <div className="mb-4 flex flex-wrap gap-2">
        <CampoBusca
          rotulo="Buscar por cliente"
          valor={filtros.get('q') ?? ''}
          mudar={(v) => filtrar('q', v)}
        />
        <Filtro
          rotulo="Situação"
          valor={filtros.get('situacao') ?? ''}
          opcoes={[['', 'Todas as situações'], ...SITUACOES.map((s) => [s, NOME_SITUACAO[s]] as const)]}
          mudar={(v) => filtrar('situacao', v)}
        />
      </div>
      {error && <Aviso>{error.message}</Aviso>}
      {data &&
        (data.itens.length ? (
          <Tabela
            itens={data.itens}
            abrir={(c) => setAberta(c.id)}
            colunas={[
              {
                titulo: 'Cliente',
                celula: (c) => (
                  <>
                    {c.clienteNome}
                    <span className="block font-normal text-suave">
                      {formatarCompetencia(c.competencia)}, contrato {c.contratoNumero}
                    </span>
                  </>
                ),
              },
              { titulo: 'Vencimento', soTelaGrande: true, celula: (c) => formatarData(c.vencimento) },
              {
                titulo: 'Situação',
                celula: (c) => <EtiquetaSituacao valor={situacaoDe(c, hoje)} nomes={NOME_SITUACAO} />,
              },
              {
                titulo: 'Valor',
                direita: true,
                celula: (c) => <span className="whitespace-nowrap">{formatarReais(c.totalCentavos)}</span>,
              },
            ]}
          />
        ) : (
          <Vazio>
            {filtros.size
              ? 'Nenhuma cobrança encontrada com estes filtros.'
              : 'Nenhuma cobrança gerada ainda.'}
          </Vazio>
        ))}
      {data && <Paginacao {...data} mudar={(p) => filtrar('pagina', String(p))} />}
      {aberta && <DetalheCobranca id={aberta} fechar={() => setAberta(undefined)} />}
    </>
  )
}
