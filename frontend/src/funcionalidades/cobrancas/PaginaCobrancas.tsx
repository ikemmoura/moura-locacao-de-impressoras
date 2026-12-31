import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { ResultadoGeracao } from '../../../../shared/contratos/respostas'
import { NOME_SITUACAO, type ResumoCobranca } from '../../../../shared/dominio/cobranca'
import { situacaoDe, SITUACOES } from '../../../../shared/dominio/pagamento'
import {
  competenciaDe,
  formatarCompetencia,
  formatarData,
  hojeNoBrasil,
} from '../../../../shared/dominio/data'
import { formatarReais } from '../../../../shared/dominio/dinheiro'
import { api } from '../../compartilhado/api'
import {
  Aviso,
  Botao,
  CampoBusca,
  EtiquetaSituacao,
  Filtro,
  Paginacao,
  SeletorDeMes,
  Tabela,
  Titulo,
  Vazio,
} from '../../compartilhado/ui'
import { useLista } from '../../compartilhado/useLista'
import { DetalheCobranca } from './DetalheCobranca'
import { ResultadoDaGeracao } from './ResultadoDaGeracao'

export function PaginaCobrancas() {
  const { data, error, filtros, filtrar } = useLista<ResumoCobranca>('cobrancas')
  const [aberta, setAberta] = useState<string>()
  const hoje = hojeNoBrasil()
  return (
    <>
      <Titulo>Cobranças</Titulo>
      <GerarCobrancas />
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

function GerarCobrancas() {
  const atual = competenciaDe(hojeNoBrasil())
  const [competencia, setCompetencia] = useState(atual)
  const [gerando, setGerando] = useState(false)
  const [resultado, setResultado] = useState<ResultadoGeracao>()
  const [erro, setErro] = useState('')
  const cache = useQueryClient()

  async function gerar() {
    setGerando(true)
    setErro('')
    setResultado(undefined)
    try {
      setResultado(await api<ResultadoGeracao>('/cobrancas/geracao', 'POST', { competencia }))
      void cache.invalidateQueries()
    } catch (e) {
      setErro((e as Error).message)
    }
    setGerando(false)
  }
  function mudarMes(mes: string) {
    setCompetencia(mes)
    setResultado(undefined)
    setErro('')
  }
  return (
    <section className="mb-5 grid gap-3 rounded-lg border border-linha bg-white p-5">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="flex-1 text-lg font-semibold">Gerar cobranças do mês</h2>
        <SeletorDeMes valor={competencia} mudar={mudarMes} ultimo={atual} />
        <Botao disabled={gerando} onClick={gerar}>
          {gerando ? 'Gerando…' : 'Gerar cobranças'}
        </Botao>
      </div>
      {erro && <Aviso>{erro}</Aviso>}
      {resultado && <ResultadoDaGeracao {...resultado} competencia={competencia} />}
    </section>
  )
}
