import { disponiveis, nomeDoModelo, type Modelo } from '../../../../shared/dominio/modelo'
import { Campo, EscolhaComBusca } from '../../compartilhado/ui'
import { CampoDeSerie } from './CampoDeSerie'
import { CampoDeSetor } from './CampoDeSetor'
import { CamposDeCondicoes } from './CamposDeCondicoes'
import type { ImpressoraDigitada } from './impressoraDigitada'

type Props = {
  valor: ImpressoraDigitada
  mudar: (v: ImpressoraDigitada) => void
  /** Setores já usados, para sugerir. */
  setores: string[]
}

export function CamposDaImpressora({ valor: v, mudar, setores }: Props) {
  return (
    <>
      <div className="sm:col-span-2">
        <EscolhaComBusca<Modelo>
          rotulo="Modelo"
          nome="modeloId"
          rota="/modelos"
          descrever={descreverModelo}
          escolhido={v.modelo}
          escolher={(modelo) => mudar({ ...v, modelo })}
          seNaoAchar="Cadastre o modelo em Impressoras."
        />
      </div>
      <CampoDeSerie
        modelo={v.modelo}
        valor={v.numeroSerie}
        mudar={(numeroSerie) => mudar({ ...v, numeroSerie })}
      />
      <CampoDeSetor setores={setores} valor={v.setor} mudar={(setor) => mudar({ ...v, setor })} />
      <CamposDeCondicoes valores={v.condicoes} mudar={(condicoes) => mudar({ ...v, condicoes })} />
      {v.condicoes.tipo === 'paginas' && (
        <Campo
          rotulo="Contador inicial"
          nome="contadorInicial"
          largura="sm:col-span-2"
          inputMode="numeric"
          dica="Se ela já está no cliente, use o contador da última cobrança. Em branco, começa do zero."
          value={v.contador}
          mudar={(contador) => mudar({ ...v, contador })}
        />
      )}
    </>
  )
}

function descreverModelo(m: Modelo) {
  const livres = disponiveis(m)
  return `${nomeDoModelo(m)}, ${livres} ${livres === 1 ? 'disponível' : 'disponíveis'}`
}
