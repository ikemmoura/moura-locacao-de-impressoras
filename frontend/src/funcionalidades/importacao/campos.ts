import { normalizar } from '../../../../shared/dominio/texto'
import { textoDaCelula, type Celula } from './celula'

export type TipoImportacao = 'clientes' | 'impressoras'
type Campo = { chave: string; nome: string; obrigatorio?: boolean; apelidos: string[] }

export const CAMPOS: Record<TipoImportacao, Campo[]> = {
  clientes: [
    {
      chave: 'nome',
      nome: 'Nome / Razão social',
      obrigatorio: true,
      apelidos: ['nome', 'razao social', 'cliente', 'empresa'],
    },
    { chave: 'nomeFantasia', nome: 'Nome fantasia', apelidos: ['nome fantasia', 'fantasia'] },
    {
      chave: 'documento',
      nome: 'CPF / CNPJ',
      apelidos: ['cpf/cnpj', 'cnpj/cpf', 'cnpj', 'cpf', 'documento'],
    },
    { chave: 'inscricaoEstadual', nome: 'Inscrição estadual', apelidos: ['inscricao estadual', 'ie'] },
    { chave: 'email', nome: 'E-mail', apelidos: ['email', 'e-mail'] },
    { chave: 'telefone', nome: 'Telefone', apelidos: ['telefone', 'fone', 'celular', 'whatsapp', 'tel'] },
    { chave: 'logradouro', nome: 'Rua', apelidos: ['endereco', 'logradouro', 'rua'] },
    { chave: 'numero', nome: 'Número', apelidos: ['numero', 'no', 'nº', 'n°', 'num'] },
    { chave: 'complemento', nome: 'Complemento', apelidos: ['complemento'] },
    { chave: 'bairro', nome: 'Bairro', apelidos: ['bairro'] },
    { chave: 'cidade', nome: 'Cidade', apelidos: ['cidade', 'municipio'] },
    { chave: 'uf', nome: 'UF', apelidos: ['uf', 'estado'] },
    { chave: 'cep', nome: 'CEP', apelidos: ['cep'] },
    { chave: 'observacoes', nome: 'Observações', apelidos: ['observacoes', 'observacao', 'obs'] },
  ],
  impressoras: [
    {
      chave: 'numeroSerie',
      nome: 'Número de série',
      obrigatorio: true,
      apelidos: [
        'numero de serie',
        'n de serie',
        'nº de serie',
        'no de serie',
        'numero serie',
        'serie',
        'serial',
        'n/s',
        'ns',
      ],
    },
    { chave: 'marca', nome: 'Marca', obrigatorio: true, apelidos: ['marca', 'fabricante'] },
    { chave: 'modelo', nome: 'Modelo', obrigatorio: true, apelidos: ['modelo', 'impressora', 'equipamento'] },
    { chave: 'patrimonio', nome: 'Patrimônio', apelidos: ['patrimonio', 'codigo', 'etiqueta'] },
    { chave: 'colorida', nome: 'Colorida (sim/não)', apelidos: ['colorida', 'color', 'cor', 'tipo'] },
    { chave: 'status', nome: 'Status', apelidos: ['status', 'situacao'] },
    {
      chave: 'contadorPb',
      nome: 'Contador P&B',
      apelidos: ['contador p&b', 'contador pb', 'contador', 'contador mono', 'paginas'],
    },
    {
      chave: 'contadorCor',
      nome: 'Contador colorido',
      apelidos: ['contador cor', 'contador colorido', 'contador color'],
    },
    {
      chave: 'dataCompra',
      nome: 'Data da compra',
      apelidos: ['data da compra', 'data de compra', 'data compra', 'compra'],
    },
    {
      chave: 'valorCompra',
      nome: 'Valor da compra',
      apelidos: ['valor da compra', 'valor de compra', 'valor', 'preco', 'custo'],
    },
    { chave: 'observacoes', nome: 'Observações', apelidos: ['observacoes', 'observacao', 'obs'] },
  ],
}

/** campo → índice da coluna na planilha */
export type Mapa = Record<string, number | undefined>

export function sugerirMapa(tipo: TipoImportacao, cabecalho: Celula[]): Mapa {
  const nomes = cabecalho.map((c) => normalizar(textoDaCelula(c)).replace(/[.:*]/g, ''))
  const usadas = new Set<number>()
  const mapa: Mapa = {}
  for (const campo of CAMPOS[tipo]) {
    for (const apelido of campo.apelidos) {
      const i = nomes.findIndex((n, j) => n === apelido && !usadas.has(j))
      if (i < 0) continue
      mapa[campo.chave] = i
      usadas.add(i)
      break
    }
  }
  return mapa
}
