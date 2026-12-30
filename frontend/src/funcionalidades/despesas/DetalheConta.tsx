import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { formatarData, hojeNoBrasil } from '../../../../shared/dominio/data'
import { NOME_CATEGORIA, NOME_SITUACAO_CONTA, type ResumoConta } from '../../../../shared/dominio/despesa'
import { formatarReais } from '../../../../shared/dominio/dinheiro'
import { NOME_FORMA, situacaoDe } from '../../../../shared/dominio/pagamento'
import { api } from '../../compartilhado/api'
import { CamposDePagamento, usePagamento } from '../../compartilhado/CamposDePagamento'
import { Botao, Campo, EtiquetaSituacao, JanelaFormulario } from '../../compartilhado/ui'

type Props = { conta: ResumoConta; editar: () => void; fechar: () => void }

export function DetalheConta({ conta, editar, fechar }: Props) {
  const cache = useQueryClient()
  const [cancelando, setCancelando] = useState(false)
  const [motivo, setMotivo] = useState('')
  // Com valor previsto, quem paga precisa digitar o valor que veio na conta.
  const pagamento = usePagamento(conta.prevista ? null : conta.valorCentavos)
  const enviar = (acao: string, corpo: object) => api(`/contas/${conta.id}/${acao}`, 'POST', corpo)

  const acoes = {
    pagar: { botao: 'Registrar pagamento', enviar: async () => enviar('pagamento', pagamento.ler()) },
    cancelar: { botao: 'Cancelar conta', enviar: async () => enviar('cancelamento', { motivo }) },
    reabrir: { botao: 'Reabrir conta', enviar: async () => enviar('reabertura', {}) },
  }
  const aberta = conta.status === 'aberta'
  const acao = !aberta ? acoes.reabrir : cancelando ? acoes.cancelar : acoes.pagar

  async function salvar() {
    await acao.enviar()
    void cache.invalidateQueries()
    fechar()
  }
  return (
    <JanelaFormulario
      titulo={conta.descricao}
      textoSalvar={acao.botao}
      textoFechar="Fechar"
      fechar={fechar}
      salvar={salvar}
    >
      <Resumo conta={conta} />
      {aberta && (
        <section className="mt-6">
          <div className="mb-3 flex flex-wrap items-center justify-between">
            <h3 className="text-lg font-semibold">{cancelando ? 'Cancelar conta' : 'Pagamento'}</h3>
            <div className="flex">
              {!cancelando && (
                <Botao variante="discreto" onClick={editar}>
                  Editar
                </Botao>
              )}
              <Botao variante="discreto" onClick={() => setCancelando(!cancelando)}>
                {cancelando ? 'Voltar ao pagamento' : 'Cancelar conta'}
              </Botao>
            </div>
          </div>
          {cancelando ? (
            <Campo
              rotulo="Motivo"
              nome="motivo"
              dica="Cancela só esta conta. Os próximos meses de uma despesa fixa continuam."
              value={motivo}
              mudar={setMotivo}
            />
          ) : (
            <CamposDePagamento verbo="Pago" {...pagamento} />
          )}
        </section>
      )}
    </JanelaFormulario>
  )
}

function Resumo({ conta: c }: { conta: ResumoConta }) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
        <EtiquetaSituacao valor={situacaoDe(c, hojeNoBrasil())} nomes={NOME_SITUACAO_CONTA} />
        <span>Vence em {formatarData(c.vencimento)}</span>
        <span>{NOME_CATEGORIA[c.categoria]}</span>
        {c.fornecedor && <span>{c.fornecedor}</span>}
      </div>
      <p className="mt-3 text-2xl font-semibold tabular-nums">
        {formatarReais(c.valorCentavos)}
        {c.prevista && <span className="ml-2 text-base font-normal text-suave">valor previsto</span>}
      </p>
      {c.pagamento && (
        <p className="mt-2">
          Pago {formatarReais(c.pagamento.valorCentavos)} em {formatarData(c.pagamento.data)}, por{' '}
          {NOME_FORMA[c.pagamento.forma]}.
        </p>
      )}
      {c.motivoCancelamento && <p className="mt-2">Motivo do cancelamento: {c.motivoCancelamento}</p>}
      {c.observacoes && <p className="mt-2 whitespace-pre-wrap text-suave">{c.observacoes}</p>}
    </>
  )
}
