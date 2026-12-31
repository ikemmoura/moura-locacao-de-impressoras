import { useQueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import type { ContratoDetalhado, InstalacaoDetalhada } from '../../../../shared/dominio/contrato'
import { hojeNoBrasil } from '../../../../shared/dominio/data'
import { lerCentavos } from '../../../../shared/dominio/dinheiro'
import { setoresDe } from '../../../../shared/dominio/setor'
import { api, ErroApi } from '../../compartilhado/api'
import { lerCampo, lerContador } from '../../compartilhado/numeros'
import { Campo, JanelaFormulario } from '../../compartilhado/ui'
import { CamposDaImpressora } from './CamposDaImpressora'
import { CamposDeCondicoes } from './CamposDeCondicoes'
import { CampoDeSetor } from './CampoDeSetor'
import { condicoesParaTexto, lerCondicoes } from './condicoes'
import { impressoraEmBranco, lerImpressora } from './impressoraDigitada'

type Props = { contrato: ContratoDetalhado; fechar: () => void }
type PropsInstalacao = Props & { instalacao: InstalacaoDetalhada }

/** Janela que envia uma ação do contrato e atualiza as telas. */
function JanelaDeAcao(p: {
  titulo: string
  botao: string
  fechar: () => void
  enviar: () => Promise<unknown>
  children: ReactNode
}) {
  const cache = useQueryClient()
  const salvar = async () => {
    await p.enviar()
    void cache.invalidateQueries()
    p.fechar()
  }
  return (
    <JanelaFormulario titulo={p.titulo} textoSalvar={p.botao} fechar={p.fechar} salvar={salvar}>
      <div className="grid gap-4 sm:grid-cols-2">{p.children}</div>
    </JanelaFormulario>
  )
}

function lerObrigatorio(contador: string, campo: string, mensagem: string) {
  if (!contador.trim()) throw new ErroApi(mensagem, 400, campo)
  return lerContador(contador, campo)
}

export function InstalarImpressora({ contrato, fechar }: Props) {
  const [impressora, setImpressora] = useState(() => impressoraEmBranco())
  const [instaladaEm, setData] = useState(hojeNoBrasil())
  const enviar = async () =>
    api(`/contratos/${contrato.id}/instalacoes`, 'POST', { ...lerImpressora(impressora), instaladaEm })
  return (
    <JanelaDeAcao titulo="Instalar impressora" botao="Instalar" fechar={fechar} enviar={enviar}>
      <CamposDaImpressora
        valor={impressora}
        mudar={setImpressora}
        setores={setoresDe(contrato.instalacoes)}
      />
      <Campo rotulo="Instalada em" nome="instaladaEm" type="date" value={instaladaEm} mudar={setData} />
    </JanelaDeAcao>
  )
}

export function RetirarImpressora({ contrato, instalacao, fechar }: PropsInstalacao) {
  const [retiradaEm, setData] = useState(hojeNoBrasil())
  const [contador, setContador] = useState('')
  const enviar = async () => {
    const contadorFinal = lerObrigatorio(contador, 'contadorFinal', 'Informe o contador final')
    return api(`/contratos/${contrato.id}/instalacoes/${instalacao.id}/retirada`, 'POST', {
      retiradaEm,
      contadorFinal,
    })
  }
  return (
    <JanelaDeAcao titulo={`Retirar ${instalacao.impressora}`} botao="Retirar" fechar={fechar} enviar={enviar}>
      <Campo
        rotulo="Retirada em"
        nome="retiradaEm"
        type="date"
        dica="O mês é cobrado inteiro, a não ser que entre outra no mesmo setor"
        value={retiradaEm}
        mudar={setData}
      />
      <CampoDeContador rotulo="Contador final" nome="contadorFinal" valor={contador} mudar={setContador} />
    </JanelaDeAcao>
  )
}

export function AlterarInstalacao({ contrato, instalacao, fechar }: PropsInstalacao) {
  const [setor, setSetor] = useState(instalacao.setor ?? '')
  const [condicoes, setCondicoes] = useState(() => condicoesParaTexto(instalacao))
  const [contador, setContador] = useState('')
  const passaParaPaginas = !instalacao.paginas && condicoes.tipo === 'paginas'
  const enviar = async () =>
    api(`/contratos/${contrato.id}/instalacoes/${instalacao.id}`, 'PUT', {
      setor,
      ...lerCondicoes(condicoes),
      contadorAtual: passaParaPaginas
        ? lerObrigatorio(contador, 'contadorAtual', 'Informe o contador atual')
        : null,
    })
  return (
    <JanelaDeAcao titulo={`Alterar ${instalacao.impressora}`} botao="Salvar" fechar={fechar} enviar={enviar}>
      <CampoDeSetor setores={setoresDe(contrato.instalacoes)} valor={setor} mudar={setSetor} />
      <CamposDeCondicoes valores={condicoes} mudar={setCondicoes} />
      {passaParaPaginas && (
        <CampoDeContador
          rotulo="Contador atual"
          nome="contadorAtual"
          dica="As páginas são cobradas a partir daqui"
          valor={contador}
          mudar={setContador}
        />
      )}
      <p className="text-sm text-suave sm:col-span-2">A mudança vale para as próximas cobranças.</p>
    </JanelaDeAcao>
  )
}

export function ReajustarContrato({ contrato, fechar }: Props) {
  const [percentual, setPercentual] = useState('')
  const [data, setData] = useState(hojeNoBrasil())
  // "4,62" tem o mesmo formato de um valor em reais e vira 462 centésimos.
  const enviar = async () =>
    api(`/contratos/${contrato.id}/reajuste`, 'POST', {
      data,
      percentual: lerCampo(percentual, lerCentavos, 'percentual', 'Percentual inválido. Exemplo: 4,62'),
    })
  return (
    <JanelaDeAcao titulo="Reajustar contrato" botao="Reajustar" fechar={fechar} enviar={enviar}>
      <Campo
        rotulo="Percentual (%)"
        nome="percentual"
        inputMode="decimal"
        value={percentual}
        mudar={setPercentual}
      />
      <Campo rotulo="Data do reajuste" nome="data" type="date" value={data} mudar={setData} />
      <p className="text-sm text-suave sm:col-span-2">
        Aumenta o valor mensal e os preços por página de cada impressora. Cobranças já geradas não mudam.
      </p>
    </JanelaDeAcao>
  )
}

export function EncerrarContrato({ contrato, fechar }: Props) {
  const [encerradoEm, setData] = useState(hojeNoBrasil())
  const enviar = () => api(`/contratos/${contrato.id}/encerramento`, 'POST', { encerradoEm })
  return (
    <JanelaDeAcao titulo="Encerrar contrato" botao="Encerrar contrato" fechar={fechar} enviar={enviar}>
      <Campo
        rotulo="Encerrado em"
        nome="encerradoEm"
        type="date"
        dica="Primeiro dia já sem contrato"
        value={encerradoEm}
        mudar={setData}
      />
      <p className="self-center text-sm text-suave">
        Depois de encerrado, o contrato não pode mais ser alterado.
      </p>
    </JanelaDeAcao>
  )
}

function CampoDeContador(p: {
  rotulo: string
  nome: string
  dica?: string
  valor: string
  mudar: (v: string) => void
}) {
  const { valor, ...campo } = p
  return <Campo inputMode="numeric" value={valor} {...campo} />
}
