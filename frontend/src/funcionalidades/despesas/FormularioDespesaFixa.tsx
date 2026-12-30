import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { competenciaDe, hojeNoBrasil } from '../../../../shared/dominio/data'
import { inicioSugerido, type DespesaFixa } from '../../../../shared/dominio/despesa'
import { lerInteiro } from '../../../../shared/dominio/numero'
import { api } from '../../compartilhado/api'
import { lerCampo } from '../../compartilhado/numeros'
import { Campo, JanelaFormulario, Marcador, Selecao, Texto } from '../../compartilhado/ui'
import { CamposDaDespesa, useIdentificacao } from './CamposDaDespesa'
import { opcoesDeMes } from './meses'

export function FormularioDespesaFixa({ despesa, fechar }: { despesa?: DespesaFixa; fechar: () => void }) {
  const hoje = hojeNoBrasil()
  const cache = useQueryClient()
  const { digitado, mudar, ler } = useIdentificacao(despesa)
  const [valorVaria, setVaria] = useState(despesa?.valorVaria ?? false)
  const [dia, setDia] = useState(String(despesa?.diaVencimento ?? ''))
  const [inicio, setInicio] = useState(despesa?.inicio ?? competenciaDe(hoje))
  const [fim, setFim] = useState(despesa?.fim ?? '')
  const [ativa, setAtiva] = useState(despesa?.ativa ?? true)

  function mudarDia(texto: string) {
    setDia(texto)
    const numero = lerInteiro(texto)
    if (!despesa && numero) setInicio(inicioSugerido(numero, hoje))
  }
  async function salvar() {
    const diaVencimento = lerCampo(dia, lerInteiro, 'diaVencimento', 'O dia vai de 1 a 31')
    const dados = { ...ler(), valorVaria, diaVencimento, inicio, fim: fim || null, ativa }
    await (despesa
      ? api(`/despesas-fixas/${despesa.id}`, 'PUT', dados)
      : api('/despesas-fixas', 'POST', dados))
    void cache.invalidateQueries()
    fechar()
  }
  return (
    <JanelaFormulario
      titulo={despesa ? 'Editar despesa fixa' : 'Nova despesa fixa'}
      fechar={fechar}
      salvar={salvar}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <CamposDaDespesa
          digitado={digitado}
          mudar={mudar}
          rotuloValor={valorVaria ? 'Valor previsto (R$)' : 'Valor (R$)'}
        />
        <div className="sm:col-span-2">
          <Marcador rotulo="O valor muda todo mês, como água e luz" valor={valorVaria} mudar={setVaria} />
        </div>
        <Campo
          rotulo="Dia do vencimento"
          nome="diaVencimento"
          inputMode="numeric"
          dica="Dia 31 vira o último dia em meses mais curtos"
          value={dia}
          mudar={mudarDia}
        />
        <Selecao
          rotulo="Primeiro mês"
          nome="inicio"
          valor={inicio}
          opcoes={opcoesDeMes(competenciaDe(hoje), despesa?.inicio)}
          mudar={setInicio}
        />
        <Selecao
          rotulo="Último mês"
          nome="fim"
          valor={fim}
          opcoes={[['', 'Sem data para acabar'], ...opcoesDeMes(inicio, despesa?.fim)]}
          mudar={setFim}
        />
        {despesa && <Marcador rotulo="Ativa" valor={ativa} mudar={setAtiva} />}
        <div className="sm:col-span-2">
          <Texto
            rotulo="Observações"
            value={digitado.observacoes}
            mudar={(observacoes) => mudar({ ...digitado, observacoes })}
          />
        </div>
      </div>
      {despesa && (
        <p className="mt-4 text-sm text-suave">
          A mudança vale também para as contas em aberto que ainda não venceram, menos as que alguém já
          editou.
        </p>
      )}
    </JanelaFormulario>
  )
}
