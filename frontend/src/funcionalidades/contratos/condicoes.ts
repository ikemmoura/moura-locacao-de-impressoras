import type { CondicoesPaginas, Instalacao, Modalidade } from '../../../../shared/dominio/contrato'
import { centavosParaTexto, lerCentavos, lerPrecoPorPagina } from '../../../../shared/dominio/dinheiro'
import { lerInteiro } from '../../../../shared/dominio/numero'
import { lerCampo } from '../../compartilhado/numeros'

type Condicoes = Pick<Instalacao, 'valorMensalCentavos' | 'paginas'>
export type CondicoesDigitadas = Record<'valor' | keyof CondicoesPaginas, string>

const precoParaTexto = (preco: number) =>
  (preco / 10_000).toLocaleString('pt-BR', { maximumFractionDigits: 4 })

/** Cada impressora tem as suas condições: nada é copiado de outra. */
export const CONDICOES_EM_BRANCO: CondicoesDigitadas = {
  valor: '',
  franquiaPb: '',
  franquiaCor: '0',
  precoPb: '',
  precoCor: '0',
}

export function condicoesParaTexto({ valorMensalCentavos, paginas }: Condicoes): CondicoesDigitadas {
  const valor = centavosParaTexto(valorMensalCentavos)
  if (!paginas) return { ...CONDICOES_EM_BRANCO, valor }
  return {
    valor,
    franquiaPb: String(paginas.franquiaPb),
    franquiaCor: String(paginas.franquiaCor),
    precoPb: precoParaTexto(paginas.precoPb),
    precoCor: precoParaTexto(paginas.precoCor),
  }
}

export function lerCondicoes(d: CondicoesDigitadas, modalidade: Modalidade): Condicoes {
  return {
    valorMensalCentavos: lerCampo(
      d.valor,
      lerCentavos,
      'valorMensalCentavos',
      'Valor inválido. Exemplo: 300,00',
    ),
    paginas: modalidade === 'paginas' ? lerFranquia(d) : null,
  }
}

function lerFranquia(d: CondicoesDigitadas): CondicoesPaginas {
  const ler = (campo: keyof CondicoesPaginas, leitor: (t: string) => number | null, mensagem: string) =>
    lerCampo(d[campo], leitor, `paginas.${campo}`, mensagem)
  return {
    franquiaPb: ler('franquiaPb', lerInteiro, 'Informe quantas páginas P&B estão incluídas'),
    franquiaCor: ler('franquiaCor', lerInteiro, 'Informe quantas páginas coloridas estão incluídas'),
    precoPb: ler('precoPb', lerPrecoPorPagina, 'Preço da página P&B inválido. Exemplo: 0,08'),
    precoCor: ler('precoCor', lerPrecoPorPagina, 'Preço da página colorida inválido. Exemplo: 0,50'),
  }
}
