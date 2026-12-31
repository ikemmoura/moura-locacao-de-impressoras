import type { CondicoesPaginas, Instalacao } from '../../../../shared/dominio/contrato'
import { centavosParaTexto, lerCentavos, lerPrecoPorPagina } from '../../../../shared/dominio/dinheiro'
import { lerInteiro } from '../../../../shared/dominio/numero'
import { lerCampo } from '../../compartilhado/numeros'

export const NOME_TIPO = { fixo: 'Valor fixo', paginas: 'Por páginas, com franquia' }
export type TipoDeCobranca = keyof typeof NOME_TIPO

type Condicoes = Pick<Instalacao, 'valorMensalCentavos' | 'paginas'>
export type CondicoesDigitadas = { tipo: TipoDeCobranca; valor: string; franquia: string; preco: string }

const precoParaTexto = (preco: number) =>
  (preco / 10_000).toLocaleString('pt-BR', { maximumFractionDigits: 4 })

/** Cada impressora tem as suas condições: nada é copiado de outra. */
export const CONDICOES_EM_BRANCO: CondicoesDigitadas = { tipo: 'fixo', valor: '', franquia: '', preco: '' }

export function condicoesParaTexto({ valorMensalCentavos, paginas }: Condicoes): CondicoesDigitadas {
  const valor = centavosParaTexto(valorMensalCentavos)
  if (!paginas) return { ...CONDICOES_EM_BRANCO, valor }
  return {
    tipo: 'paginas',
    valor,
    franquia: String(paginas.franquia),
    preco: precoParaTexto(paginas.preco),
  }
}

export const lerCondicoes = (d: CondicoesDigitadas): Condicoes => ({
  valorMensalCentavos: lerCampo(
    d.valor,
    lerCentavos,
    'valorMensalCentavos',
    'Valor inválido. Exemplo: 300,00',
  ),
  paginas: d.tipo === 'paginas' ? lerFranquia(d) : null,
})

const lerFranquia = ({ franquia, preco }: CondicoesDigitadas): CondicoesPaginas => ({
  franquia: lerCampo(franquia, lerInteiro, 'paginas.franquia', 'Informe quantas páginas estão incluídas'),
  preco: lerCampo(preco, lerPrecoPorPagina, 'paginas.preco', 'Preço da página inválido. Exemplo: 0,08'),
})
