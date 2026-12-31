import { normalizar } from '../../../../shared/dominio/texto'
import { textoDaCelula, type Celula } from './celula'

export type TipoImportacao = 'clientes' | 'modelos'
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
  modelos: [
    { chave: 'marca', nome: 'Marca', obrigatorio: true, apelidos: ['marca', 'fabricante'] },
    { chave: 'modelo', nome: 'Modelo', obrigatorio: true, apelidos: ['modelo', 'impressora', 'equipamento'] },
    { chave: 'quantidade', nome: 'Quantidade', apelidos: ['quantidade', 'qtd', 'qtde', 'quant'] },
    { chave: 'colorida', nome: 'Colorida (sim/não)', apelidos: ['colorida', 'color', 'cor', 'tipo'] },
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
