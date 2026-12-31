import { z } from 'zod'
import type { DadosCliente } from '../dominio/cliente'
import { cnpjValido, cpfValido, limparDocumento } from '../dominio/documento'
import { emailOpcional, textoObrigatorio, textoOpcional } from './campos'

const id = z.uuid().optional()

const esquemaContato = z.object({
  id,
  nome: textoObrigatorio('Informe o nome do contato'),
  cargo: textoOpcional(),
  telefone: textoOpcional(30),
  email: emailOpcional,
})

const esquemaEndereco = z.object({
  id,
  descricao: textoObrigatorio('Dê um nome ao endereço, como "Matriz"'),
  cep: textoOpcional(10),
  logradouro: textoObrigatorio('Informe a rua'),
  numero: textoOpcional(20),
  complemento: textoOpcional(),
  bairro: textoOpcional(),
  cidade: textoOpcional(),
  uf: textoOpcional(2).transform((v) => v?.toUpperCase() ?? null),
})

export const esquemaCliente = z
  .object({
    tipo: z.enum(['PF', 'PJ']),
    nome: textoObrigatorio('Informe o nome ou a razão social'),
    nomeFantasia: textoOpcional(),
    documento: textoOpcional(20).transform((v) => (v && limparDocumento(v)) || null),
    inscricaoEstadual: textoOpcional(30),
    email: emailOpcional,
    telefone: textoOpcional(30),
    observacoes: textoOpcional(2000),
    ativo: z.boolean().default(true),
    contatos: z.array(esquemaContato).max(50).default([]),
    enderecos: z.array(esquemaEndereco).max(100).default([]),
  })
  .superRefine(({ tipo, documento }, contexto) => {
    if (!documento) return
    const valido = tipo === 'PF' ? cpfValido(documento) : cnpjValido(documento)
    if (!valido)
      contexto.addIssue({
        code: 'custom',
        path: ['documento'],
        message: tipo === 'PF' ? 'CPF inválido' : 'CNPJ inválido',
      })
  }) satisfies z.ZodType<DadosCliente>

export type EntradaCliente = z.input<typeof esquemaCliente>
