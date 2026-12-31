import type { Modelo } from '../../../../shared/dominio/modelo'
import { ErroApi } from '../../compartilhado/api'
import { lerContador } from '../../compartilhado/numeros'
import { CONDICOES_EM_BRANCO, lerCondicoes, type CondicoesDigitadas } from './condicoes'

/** Os campos de uma impressora que entra em um contrato, como foram digitados. */
export type ImpressoraDigitada = {
  /** Identifica a linha enquanto a impressora ainda não existe. */
  chave: string
  modelo: Modelo | undefined
  numeroSerie: string
  setor: string
  condicoes: CondicoesDigitadas
  contador: string
}

export const impressoraEmBranco = (modelo?: Modelo): ImpressoraDigitada => ({
  chave: crypto.randomUUID(),
  modelo,
  numeroSerie: '',
  setor: '',
  condicoes: CONDICOES_EM_BRANCO,
  contador: '',
})

/** O contador só importa para quem cobra por páginas. */
export function lerImpressora({ modelo, numeroSerie, setor, condicoes, contador }: ImpressoraDigitada) {
  if (!modelo) throw new ErroApi('Escolha o modelo', 400, 'modeloId')
  return {
    modeloId: modelo.id,
    numeroSerie,
    setor,
    ...lerCondicoes(condicoes),
    contadorInicial: condicoes.tipo === 'paginas' ? lerContador(contador, 'contadorInicial') : 0,
  }
}

const prefixo = (indice: number) => `impressoras.${indice}.`

/** Os erros apontam o campo da impressora certa, como a API faz. */
export function lerImpressoras(digitadas: ImpressoraDigitada[]) {
  return digitadas.map((digitada, i) => {
    try {
      return lerImpressora(digitada)
    } catch (erro) {
      if (!(erro instanceof ErroApi)) throw erro
      throw new ErroApi(erro.message, erro.status, prefixo(i) + erro.campo)
    }
  })
}

/** "impressoras.1.setor" → "setor", se for a impressora deste índice. */
export const campoDaImpressora = (campo: string | undefined, indice: number) =>
  campo?.startsWith(prefixo(indice)) ? campo.slice(prefixo(indice).length) : undefined

/** Diz na mensagem de qual impressora é o erro. */
export function nomearImpressora(erro: unknown): unknown {
  const indice = erro instanceof ErroApi && /^impressoras\.(\d+)\./.exec(erro.campo ?? '')?.[1]
  if (!indice) return erro
  return new ErroApi(`Impressora ${Number(indice) + 1}: ${erro.message}`, erro.status, erro.campo)
}
