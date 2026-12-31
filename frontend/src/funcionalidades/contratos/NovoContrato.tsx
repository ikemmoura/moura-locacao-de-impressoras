import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { ResumoCliente } from '../../../../shared/dominio/cliente'
import type { ContratoDetalhado } from '../../../../shared/dominio/contrato'
import { hojeNoBrasil } from '../../../../shared/dominio/data'
import { api, ErroApi } from '../../compartilhado/api'
import { lerLista, nomearItem } from '../../compartilhado/listaDigitada'
import { Campo, EscolhaComBusca, JanelaFormulario, MaisOpcoes, Selecao, Texto } from '../../compartilhado/ui'
import { DiaDoVencimento, lerDiaDoVencimento } from './DiaDoVencimento'
import { ImpressorasDoContrato } from './ImpressorasDoContrato'
import { impressoraEmBranco, lerImpressora } from './impressoraDigitada'
import { mesesParaComecar, mesSugerido } from './primeiraCobranca'

type Props = { fechar: () => void; aoCriar: (contrato: ContratoDetalhado) => void }

/** O contrato inteiro de uma vez: cliente, vencimento e impressoras. */
export function NovoContrato({ fechar, aoCriar }: Props) {
  const cache = useQueryClient()
  const hoje = hojeNoBrasil()
  const [cliente, setCliente] = useState<ResumoCliente>()
  const [diaVencimento, setDia] = useState('10')
  const [impressoras, setImpressoras] = useState(() => [impressoraEmBranco()])
  const [opcoes, setOpcoes] = useState({
    inicio: hoje,
    primeiraCompetencia: mesSugerido(hoje, hoje),
    vigenciaAte: '',
    observacoes: '',
  })
  const campo = (nome: 'vigenciaAte' | 'observacoes') => ({
    nome,
    value: opcoes[nome],
    mudar: (v: string) => setOpcoes({ ...opcoes, [nome]: v }),
  })

  async function salvar() {
    if (!cliente) throw new ErroApi('Escolha o cliente', 400, 'clienteId')
    try {
      const contrato = await api<ContratoDetalhado>('/contratos', 'POST', {
        ...opcoes,
        clienteId: cliente.id,
        diaVencimento: lerDiaDoVencimento(diaVencimento),
        impressoras: lerLista('impressoras', impressoras, lerImpressora),
      })
      void cache.invalidateQueries()
      fechar()
      aoCriar(contrato)
    } catch (erro) {
      throw nomearItem('impressoras', 'Impressora', erro)
    }
  }
  return (
    <JanelaFormulario titulo="Novo contrato" fechar={fechar} salvar={salvar}>
      <div className="grid gap-4 sm:grid-cols-2">
        <EscolhaComBusca<ResumoCliente>
          rotulo="Cliente"
          nome="clienteId"
          rota="/clientes"
          descrever={(c) => c.nome}
          escolhido={cliente}
          escolher={setCliente}
          seNaoAchar="Cadastre o cliente em Clientes."
        />
        <DiaDoVencimento valor={diaVencimento} mudar={setDia} />
      </div>
      <ImpressorasDoContrato impressoras={impressoras} mudar={setImpressoras} />
      <MaisOpcoes campos={Object.keys(opcoes)}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo
            rotulo="Início"
            nome="inicio"
            type="date"
            dica="As impressoras entram nesta data"
            value={opcoes.inicio}
            mudar={(inicio) =>
              setOpcoes({ ...opcoes, inicio, primeiraCompetencia: mesSugerido(inicio, hoje) })
            }
          />
          <Selecao
            rotulo="Cobrar pelo sistema a partir de"
            nome="primeiraCompetencia"
            valor={opcoes.primeiraCompetencia}
            opcoes={mesesParaComecar(opcoes.inicio, hoje)}
            mudar={(primeiraCompetencia) => setOpcoes({ ...opcoes, primeiraCompetencia })}
          />
          <Campo rotulo="Vigência até" type="date" dica="Opcional" {...campo('vigenciaAte')} />
          <Texto rotulo="Observações" largura="sm:col-span-2" {...campo('observacoes')} />
        </div>
      </MaisOpcoes>
    </JanelaFormulario>
  )
}
