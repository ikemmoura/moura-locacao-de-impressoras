import { normalizar } from './texto'

export type Contato = {
  id: string
  nome: string
  cargo: string | null
  telefone: string | null
  email: string | null
}

export type Endereco = {
  id: string
  descricao: string
  cep: string | null
  logradouro: string
  numero: string | null
  complemento: string | null
  bairro: string | null
  cidade: string | null
  uf: string | null
}

/** "Rua A, 10, sala 2, Centro, Cidade/RS" */
export function descreverEndereco(e: Endereco): string {
  const cidade = [e.cidade, e.uf].filter(Boolean).join('/')
  return [e.logradouro, e.numero, e.complemento, e.bairro, cidade].filter(Boolean).join(', ')
}

export type ResumoCliente = {
  id: string
  tipo: 'PF' | 'PJ'
  nome: string
  nomeFantasia: string | null
  documento: string | null
  inscricaoEstadual: string | null
  email: string | null
  telefone: string | null
  observacoes: string | null
  ativo: boolean
}

export type Cliente = ResumoCliente & { contatos: Contato[]; enderecos: Endereco[] }

/** O que sai impresso em uma ordem de serviço ou venda. */
export type ClienteDoDocumento = Pick<Cliente, 'nome' | 'documento' | 'telefone' | 'enderecos'>

type SemId<T> = Omit<T, 'id'> & { id?: string }
export type DadosCliente = Omit<ResumoCliente, 'id'> & {
  contatos: SemId<Contato>[]
  enderecos: SemId<Endereco>[]
}

export type IdentificacaoCliente = Pick<ResumoCliente, 'nome' | 'documento'>

const chavePorNome = (nome: string) => `nome:${normalizar(nome)}`

/** Sem CPF/CNPJ, o nome é a única forma de reconhecer um cliente repetido. */
export function chaveCliente({ nome, documento }: IdentificacaoCliente): string {
  return documento ?? chavePorNome(nome)
}

/** Um cliente já cadastrado é reconhecido tanto pelo documento quanto pelo nome. */
export function chavesDeClienteCadastrado(cliente: IdentificacaoCliente): string[] {
  return [chaveCliente(cliente), chavePorNome(cliente.nome)]
}
