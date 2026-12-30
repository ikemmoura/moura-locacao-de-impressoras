import type { CondicoesPaginas } from '../../../../shared/dominio/contrato'
import { centavosParaTexto, lerCentavos, lerPrecoPorPagina } from '../../../../shared/dominio/dinheiro'
import { lerInteiro } from '../../../../shared/dominio/numero'
import { lerCampo } from '../../compartilhado/numeros'

export type CondicoesDigitadas = Record<keyof CondicoesPaginas, string>

const precoParaTexto = (preco: number) =>
  (preco / 10_000).toLocaleString('pt-BR', { maximumFractionDigits: 4 })

export function condicoesParaTexto(condicoes: CondicoesPaginas | null): CondicoesDigitadas {
  if (!condicoes)
    return { valorMinimoCentavos: '', franquiaPb: '', franquiaCor: '0', precoPb: '', precoCor: '0' }
  return {
    valorMinimoCentavos: centavosParaTexto(condicoes.valorMinimoCentavos),
    franquiaPb: String(condicoes.franquiaPb),
    franquiaCor: String(condicoes.franquiaCor),
    precoPb: precoParaTexto(condicoes.precoPb),
    precoCor: precoParaTexto(condicoes.precoCor),
  }
}

export function lerCondicoes(d: CondicoesDigitadas): CondicoesPaginas {
  const ler = (campo: keyof CondicoesPaginas, leitor: (t: string) => number | null, mensagem: string) =>
    lerCampo(d[campo], leitor, `paginas.${campo}`, mensagem)
  return {
    valorMinimoCentavos: ler('valorMinimoCentavos', lerCentavos, 'Valor mínimo inválido. Exemplo: 300,00'),
    franquiaPb: ler('franquiaPb', lerInteiro, 'Informe quantas páginas P&B estão incluídas'),
    franquiaCor: ler('franquiaCor', lerInteiro, 'Informe quantas páginas coloridas estão incluídas'),
    precoPb: ler('precoPb', lerPrecoPorPagina, 'Preço da página P&B inválido. Exemplo: 0,08'),
    precoCor: ler('precoCor', lerPrecoPorPagina, 'Preço da página colorida inválido. Exemplo: 0,50'),
  }
}
