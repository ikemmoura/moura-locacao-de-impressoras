import { useQueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import type { ContratoDetalhado, InstalacaoDetalhada } from '../../../../shared/dominio/contrato'
import { hojeNoBrasil } from '../../../../shared/dominio/data'
import { lerCentavos } from '../../../../shared/dominio/dinheiro'
import { disponiveis, nomeDoModelo, type Modelo } from '../../../../shared/dominio/modelo'
import { api, ErroApi } from '../../compartilhado/api'
import { lerCampo, lerContador } from '../../compartilhado/numeros'
import { Campo, EscolhaComBusca, JanelaFormulario, Selecao } from '../../compartilhado/ui'
import { CampoDeSerie } from './CampoDeSerie'
import { CamposDeCondicoes } from './CamposDeCondicoes'
import { CamposDeLugar, lerLugar } from './CamposDeLugar'
import { CONDICOES_EM_BRANCO, condicoesParaTexto, lerCondicoes } from './condicoes'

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

function descreverModelo(m: Modelo) {
  const livres = disponiveis(m)
  return `${nomeDoModelo(m)}, ${livres} ${livres === 1 ? 'disponível' : 'disponíveis'}`
}

export function InstalarImpressora({ contrato, fechar }: Props) {
  const [modelo, setModelo] = useState<Modelo>()
  const [numeroSerie, setNumeroSerie] = useState('')
  const [lugar, setLugar] = useState({ enderecoId: '', setor: '' })
  const [instaladaEm, setData] = useState(hojeNoBrasil())
  const [condicoes, setCondicoes] = useState(CONDICOES_EM_BRANCO)
  const [contador, setContador] = useState({ pb: '', cor: '' })

  async function enviar() {
    if (!modelo) throw new ErroApi('Escolha o modelo', 400, 'modeloId')
    return api(`/contratos/${contrato.id}/instalacoes`, 'POST', {
      modeloId: modelo.id,
      numeroSerie,
      ...lerLugar(lugar),
      instaladaEm,
      ...lerCondicoes(condicoes, contrato.modalidade),
      contadorInicial: lerContadores(contador, modelo.colorida, 'contadorInicial'),
    })
  }
  return (
    <JanelaDeAcao titulo="Instalar impressora" botao="Instalar" fechar={fechar} enviar={enviar}>
      <div className="sm:col-span-2">
        <EscolhaComBusca<Modelo>
          rotulo="Modelo"
          nome="modeloId"
          rota="/modelos"
          descrever={descreverModelo}
          escolhido={modelo}
          escolher={setModelo}
        />
      </div>
      <CampoDeSerie modelo={modelo} valor={numeroSerie} mudar={setNumeroSerie} />
      <CamposDeCondicoes modalidade={contrato.modalidade} valores={condicoes} mudar={setCondicoes} />
      <CamposDeLugar contrato={contrato} valor={lugar} mudar={setLugar} />
      <Campo rotulo="Instalada em" nome="instaladaEm" type="date" value={instaladaEm} mudar={setData} />
      <CamposDeContador
        titulo="Contador inicial"
        nome="contadorInicial"
        colorida={modelo?.colorida ?? false}
        valor={contador}
        mudar={setContador}
      />
      {contrato.modalidade === 'paginas' && (
        <p className="text-sm text-suave sm:col-span-2">
          Se ela já está no cliente, use o contador da última cobrança feita fora do sistema.
        </p>
      )}
    </JanelaDeAcao>
  )
}

export function RetirarImpressora({ contrato, instalacao, fechar }: PropsInstalacao) {
  const [retiradaEm, setData] = useState(hojeNoBrasil())
  const [destino, setDestino] = useState<'disponivel' | 'manutencao'>('disponivel')
  const [contador, setContador] = useState({ pb: '', cor: '' })
  const enviar = async () => {
    if (!contador.pb.trim()) throw new ErroApi('Informe o contador final', 400, 'contadorFinal')
    const contadorFinal = lerContadores({ pb: contador.pb, cor: contador.cor }, true, 'contadorFinal')
    return api(`/contratos/${contrato.id}/instalacoes/${instalacao.id}/retirada`, 'POST', {
      retiradaEm,
      destino,
      contadorFinal,
    })
  }
  return (
    <JanelaDeAcao titulo={`Retirar ${instalacao.impressora}`} botao="Retirar" fechar={fechar} enviar={enviar}>
      <Campo
        rotulo="Retirada em"
        nome="retiradaEm"
        type="date"
        dica="Este dia já não é cobrado"
        value={retiradaEm}
        mudar={setData}
      />
      <Selecao
        rotulo="Vai para"
        nome="destino"
        valor={destino}
        opcoes={[
          ['disponivel', 'Estoque, disponível'],
          ['manutencao', 'Manutenção'],
        ]}
        mudar={setDestino}
      />
      <CamposDeContador
        titulo="Contador final"
        nome="contadorFinal"
        colorida
        valor={contador}
        mudar={setContador}
      />
    </JanelaDeAcao>
  )
}

export function AlterarInstalacao({ contrato, instalacao, fechar }: PropsInstalacao) {
  const [lugar, setLugar] = useState({
    enderecoId: instalacao.enderecoId ?? '',
    setor: instalacao.setor ?? '',
  })
  const [condicoes, setCondicoes] = useState(() => condicoesParaTexto(instalacao))
  const enviar = async () =>
    api(`/contratos/${contrato.id}/instalacoes/${instalacao.id}`, 'PUT', {
      ...lerLugar(lugar),
      ...lerCondicoes(condicoes, contrato.modalidade),
    })
  return (
    <JanelaDeAcao titulo={`Alterar ${instalacao.impressora}`} botao="Salvar" fechar={fechar} enviar={enviar}>
      <CamposDeLugar contrato={contrato} valor={lugar} mudar={setLugar} />
      <CamposDeCondicoes modalidade={contrato.modalidade} valores={condicoes} mudar={setCondicoes} />
      <p className="text-sm text-suave sm:col-span-2">O novo valor vale para as próximas cobranças.</p>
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
        dica="Este dia já não é cobrado"
        value={encerradoEm}
        mudar={setData}
      />
      <p className="self-center text-sm text-suave">
        Depois de encerrado, o contrato não pode mais ser alterado.
      </p>
    </JanelaDeAcao>
  )
}

type ContadorDigitado = { pb: string; cor: string }

const lerContadores = (c: ContadorDigitado, colorida: boolean, campo: string) => ({
  pb: lerContador(c.pb, campo),
  cor: colorida ? lerContador(c.cor, campo) : 0,
})

function CamposDeContador(p: {
  titulo: string
  nome: string
  colorida: boolean
  valor: ContadorDigitado
  mudar: (v: ContadorDigitado) => void
}) {
  const campo = (chave: keyof ContadorDigitado) => ({
    nome: p.nome,
    inputMode: 'numeric' as const,
    value: p.valor[chave],
    mudar: (v: string) => p.mudar({ ...p.valor, [chave]: v }),
  })
  return (
    <>
      <Campo rotulo={`${p.titulo} P&B`} {...campo('pb')} />
      {p.colorida && <Campo rotulo={`${p.titulo} colorido`} {...campo('cor')} />}
    </>
  )
}
