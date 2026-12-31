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
