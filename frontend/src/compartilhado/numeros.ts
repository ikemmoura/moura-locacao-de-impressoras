import { lerInteiro } from '../../../shared/dominio/numero'
import { ErroApi } from './api'

type Leitor = (texto: string) => number | null

/** Converte um número digitado; se não der, aponta o campo como a API faria. */
export function lerCampo(texto: string, ler: Leitor, campo: string, mensagem: string): number {
  const valor = ler(texto)
  if (valor === null) throw new ErroApi(mensagem, 400, campo)
  return valor
}

/** Contador vazio vale zero. */
export const lerContador = (texto: string, campo: string) =>
  texto.trim() ? lerCampo(texto, lerInteiro, campo, 'O contador deve ter só números') : 0
