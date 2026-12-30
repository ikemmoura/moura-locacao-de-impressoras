import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { NOME_SITUACAO, type CobrancaDetalhada } from '../../../../shared/dominio/cobranca'
import { NOME_FORMA, situacaoDe } from '../../../../shared/dominio/pagamento'
import { formatarCompetencia, formatarData, hojeNoBrasil } from '../../../../shared/dominio/data'
import { formatarReais } from '../../../../shared/dominio/dinheiro'
import { api } from '../../compartilhado/api'
import { CamposDePagamento, usePagamento } from '../../compartilhado/CamposDePagamento'
import { Aviso, Botao, Campo, EtiquetaSituacao, JanelaFormulario } from '../../compartilhado/ui'

export function DetalheCobranca({ id, fechar }: { id: string; fechar: () => void }) {
  const { data, error } = useQuery({
    queryKey: ['cobrancas', id],
    queryFn: () => api<CobrancaDetalhada>(`/cobrancas/${id}`),
    gcTime: 0,
  })
  if (error)
    return (
      <JanelaFormulario titulo="Cobrança" fechar={fechar} podeSalvar={false} salvar={async () => {}}>
        <Aviso>{error.message}</Aviso>
      </JanelaFormulario>
    )
  return data ? <Detalhe cobranca={data} fechar={fechar} /> : null
}

function Detalhe({ cobranca, fechar }: { cobranca: CobrancaDetalhada; fechar: () => void }) {
  const cache = useQueryClient()
  const [cancelando, setCancelando] = useState(false)
  const [motivo, setMotivo] = useState('')
  const pagamento = usePagamento(cobranca.totalCentavos)
  const enviar = (acao: string, corpo: object) => api(`/cobrancas/${cobranca.id}/${acao}`, 'POST', corpo)

  const acoes = {
    receber: {
      botao: 'Registrar recebimento',
      enviar: async () => enviar('pagamento', pagamento.ler()),
    },
    cancelar: { botao: 'Cancelar cobrança', enviar: async () => enviar('cancelamento', { motivo }) },
    reabrir: { botao: 'Desfazer recebimento', enviar: async () => enviar('reabertura', {}) },
  }
  const acao = cobranca.status === 'paga' ? acoes.reabrir : cancelando ? acoes.cancelar : acoes.receber

  async function salvar() {
    await acao.enviar()
    void cache.invalidateQueries()
    fechar()
  }
  return (
    <JanelaFormulario
      titulo={`${cobranca.clienteNome}, ${formatarCompetencia(cobranca.competencia)}`}
      textoSalvar={acao.botao}
      textoFechar="Fechar"
      podeSalvar={cobranca.status !== 'cancelada'}
      fechar={fechar}
      salvar={salvar}
    >
      <Resumo cobranca={cobranca} />
      {cobranca.status === 'aberta' && (
        <section className="mt-6">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-lg font-semibold">{cancelando ? 'Cancelar cobrança' : 'Recebimento'}</h3>
            <Botao variante="discreto" onClick={() => setCancelando(!cancelando)}>
              {cancelando ? 'Voltar ao recebimento' : 'Cancelar cobrança'}
            </Botao>
          </div>
          {cancelando ? (
            <Campo
              rotulo="Motivo"
              nome="motivo"
              dica="O mês volta a ficar livre para gerar outra cobrança."
              value={motivo}
              mudar={setMotivo}
            />
          ) : (
            <CamposDePagamento verbo="Recebido" {...pagamento} />
          )}
        </section>
      )}
    </JanelaFormulario>
  )
}

function Resumo({ cobranca: c }: { cobranca: CobrancaDetalhada }) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
        <EtiquetaSituacao valor={situacaoDe(c, hojeNoBrasil())} nomes={NOME_SITUACAO} />
        <span>Vence em {formatarData(c.vencimento)}</span>
        <Link to={`/contratos/${c.contratoId}`} className="text-marca underline">
          Contrato {c.contratoNumero}
        </Link>
      </div>
      <ul className="mt-4 divide-y divide-linha border-y border-linha">
        {c.itens.map((item, i) => (
          <li key={i} className="flex justify-between gap-4 py-2">
            <span>{item.descricao}</span>
            <span className="whitespace-nowrap tabular-nums">{formatarReais(item.valorCentavos)}</span>
          </li>
        ))}
      </ul>
      <p className="flex justify-between py-2 text-lg font-semibold">
        <span>Total</span>
        <span className="tabular-nums">{formatarReais(c.totalCentavos)}</span>
      </p>
      {c.pagamento && (
        <p>
          Recebido {formatarReais(c.pagamento.valorCentavos)} em {formatarData(c.pagamento.data)}, por{' '}
          {NOME_FORMA[c.pagamento.forma]}.
        </p>
      )}
      {c.motivoCancelamento && <p>Motivo do cancelamento: {c.motivoCancelamento}</p>}
    </>
  )
}
