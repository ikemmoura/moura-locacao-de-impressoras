import type { z } from 'zod'
import { esquemaCliente } from '../../../../shared/contratos/cliente'
import { esquemaImpressora } from '../../../../shared/contratos/impressora'
import type { Mapa, TipoImportacao } from './campos'
import {
  celulaVazia,
  lerColorida,
  lerContador,
  lerData,
  lerDocumento,
  lerStatus,
  lerValorEmCentavos,
  textoDaCelula,
  type Celula,
} from './celula'

type LeitorDeCampo = (campo: string) => Celula
type Convertida = { dado: unknown } | { erro: string }
export type LinhaLida = { numero: number; celulas: Celula[]; dado?: unknown; erro?: string }

const CAMPOS_DE_ENDERECO = ['cep', 'logradouro', 'numero', 'complemento', 'bairro', 'cidade', 'uf']

const lerTextos = (campos: string[], ler: LeitorDeCampo) =>
  Object.fromEntries(campos.map((campo) => [campo, textoDaCelula(ler(campo))]))

function converterCliente(ler: LeitorDeCampo): Convertida {
  const documento = lerDocumento(ler('documento'))
  const temEndereco = CAMPOS_DE_ENDERECO.some((campo) => !celulaVazia(ler(campo)))
  const endereco = lerTextos(CAMPOS_DE_ENDERECO, ler)
  return {
    dado: {
      ...lerTextos(['nome', 'nomeFantasia', 'inscricaoEstadual', 'email', 'telefone', 'observacoes'], ler),
      tipo: documento.length === 11 ? 'PF' : 'PJ',
      documento,
      enderecos: temEndereco
        ? [{ ...endereco, descricao: 'Principal', logradouro: endereco.logradouro || 'Não informado' }]
        : [],
    },
  }
}

function converterImpressora(ler: LeitorDeCampo): Convertida {
  const status = lerStatus(ler('status'))
  if (!status) return { erro: `Status desconhecido: "${textoDaCelula(ler('status'))}"` }
  const colorida = lerColorida(ler('colorida'))
  if (colorida === undefined)
    return { erro: `Colorida deve ser sim ou não (veio "${textoDaCelula(ler('colorida'))}")` }
  return {
    dado: {
      ...lerTextos(['numeroSerie', 'patrimonio', 'marca', 'modelo', 'observacoes'], ler),
      status,
      colorida,
      contadorPb: lerContador(ler('contadorPb')),
      contadorCor: lerContador(ler('contadorCor')),
      dataCompra: lerData(ler('dataCompra')),
      valorCompraCentavos: lerValorEmCentavos(ler('valorCompra')),
    },
  }
}

const TIPOS: Record<TipoImportacao, { converter: (ler: LeitorDeCampo) => Convertida; esquema: z.ZodType }> = {
  clientes: { converter: converterCliente, esquema: esquemaCliente },
  impressoras: { converter: converterImpressora, esquema: esquemaImpressora },
}

/** A primeira linha é o cabeçalho. `numero` é a linha como aparece na planilha. */
export function lerLinhas(tipo: TipoImportacao, linhas: Celula[][], mapa: Mapa): LinhaLida[] {
  return linhas
    .map((celulas, indice) => ({ numero: indice + 1, celulas }))
    .slice(1)
    .filter(({ celulas }) => !celulas.every(celulaVazia))
    .map((linha) => ({ ...linha, ...lerLinha(tipo, linha.celulas, mapa) }))
}

function lerLinha(tipo: TipoImportacao, celulas: Celula[], mapa: Mapa): { dado?: unknown; erro?: string } {
  const { converter, esquema } = TIPOS[tipo]
  const convertida = converter((campo) => {
    const coluna = mapa[campo]
    return coluna === undefined ? null : celulas[coluna]
  })
  if ('erro' in convertida) return convertida
  const validada = esquema.safeParse(convertida.dado)
  return validada.success ? { dado: validada.data } : { erro: validada.error.issues[0]!.message }
}
