import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import {
  FORMAS_PAGAMENTO,
  NOME_FORMA,
  situacaoDe,
  type CobrancaDetalhada,
  type FormaPagamento,
} from '../../../../shared/dominio/cobranca'
import { formatarCompetencia, formatarData, hojeNoBrasil } from '../../../../shared/dominio/data'
import { centavosParaTexto, formatarReais, lerCentavos } from '../../../../shared/dominio/dinheiro'
import { api } from '../../compartilhado/api'
import { lerCampo } from '../../compartilhado/numeros'
import { Aviso, Botao, Campo, JanelaFormulario, Selecao } from '../../compartilhado/ui'
import { Situacao } from './Situacao'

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
  const [data, setData] = useState(hojeNoBrasil())
  const [valor, setValor] = useState(centavosParaTexto(cobranca.totalCentavos))
  const [forma, setForma] = useState<FormaPagamento>('pix')
  const enviar = (acao: string, corpo: object) => api(`/cobrancas/${cobranca.id}/${acao}`, 'POST', corpo)

  const acoes = {
    receber: {
      botao: 'Registrar recebimento',
      enviar: async () =>
        enviar('pagamento', {
          data,
          forma,
          valorCentavos: lerCampo(valor, lerCentavos, 'valorCentavos', 'Valor inválido. Exemplo: 300,00'),
        }),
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
            <div className="grid gap-4 sm:grid-cols-3">
              <Campo rotulo="Recebido em" nome="data" type="date" value={data} mudar={setData} />
              <Campo
                rotulo="Valor recebido (R$)"
                nome="valorCentavos"
                inputMode="decimal"
                value={valor}
                mudar={setValor}
              />
              <Selecao
                rotulo="Forma"
                nome="forma"
                valor={forma}
                opcoes={FORMAS_PAGAMENTO.map((f) => [f, NOME_FORMA[f]] as const)}
                mudar={setForma}
              />
            </div>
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
        <Situacao valor={situacaoDe(c, hojeNoBrasil())} />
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
