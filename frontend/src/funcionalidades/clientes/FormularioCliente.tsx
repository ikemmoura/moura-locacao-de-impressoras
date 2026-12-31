import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { EntradaCliente } from '../../../../shared/contratos/cliente'
import { tipoPeloDocumento } from '../../../../shared/dominio/documento'
import { api } from '../../compartilhado/api'
import { usePode } from '../../compartilhado/sessao'
import { Campo, JanelaFormulario, MaisOpcoes, Marcador, Texto } from '../../compartilhado/ui'
import { editorDeLista } from './editorDeLista'
import { Item, Secao } from './Secao'

export const CLIENTE_NOVO: EntradaCliente = { tipo: 'PJ', nome: '', ativo: true, contatos: [], enderecos: [] }

const CAMPOS_EXTRAS = [
  'email',
  'nomeFantasia',
  'inscricaoEstadual',
  'enderecos',
  'contatos',
  'observacoes',
] as const satisfies (keyof EntradaCliente)[]

/** O essencial fica à vista; o resto, em "Mais dados", que já vem aberto se houver algo preenchido. */
export function FormularioCliente({
  id,
  inicial,
  fechar,
}: {
  id?: string
  inicial: EntradaCliente
  fechar: () => void
}) {
  const [c, setC] = useState(inicial)
  const cache = useQueryClient()
  const pode = usePode('clientes')
  const campo = (nome: keyof EntradaCliente) => ({
    nome,
    value: (c[nome] as string) ?? '',
    mudar: (v: string) => setC({ ...c, [nome]: v }),
  })

  const contatos = editorDeLista(c.contatos ?? [], 'contatos', (contatos) => setC({ ...c, contatos }))
  const enderecos = editorDeLista(c.enderecos ?? [], 'enderecos', (enderecos) => setC({ ...c, enderecos }))

  return (
    <JanelaFormulario
      titulo={id ? inicial.nome : 'Novo cliente'}
      fechar={fechar}
      podeSalvar={pode}
      salvar={async () => {
        await api(id ? `/clientes/${id}` : '/clientes', id ? 'PUT' : 'POST', c)
        void cache.invalidateQueries({ queryKey: ['clientes', 'lista'] })
        void cache.invalidateQueries({ queryKey: ['painel'] })
        fechar()
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Nome ou razão social" largura="sm:col-span-2" {...campo('nome')} />
        <Campo
          rotulo="CPF ou CNPJ"
          {...campo('documento')}
          mudar={(documento) => setC({ ...c, documento, tipo: tipoPeloDocumento(documento, c.tipo) })}
        />
        <Campo rotulo="Telefone" type="tel" {...campo('telefone')} />
      </div>
      {id && (
        <Marcador rotulo="Cliente ativo" valor={c.ativo ?? true} mudar={(ativo) => setC({ ...c, ativo })} />
      )}
      <MaisOpcoes
        rotulo="Mais dados"
        campos={CAMPOS_EXTRAS}
        aberto={CAMPOS_EXTRAS.some((k) => inicial[k]?.length)}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="E-mail" type="email" {...campo('email')} />
          {c.tipo === 'PJ' && (
            <>
              <Campo rotulo="Nome fantasia" {...campo('nomeFantasia')} />
              <Campo rotulo="Inscrição estadual" {...campo('inscricaoEstadual')} />
            </>
          )}
        </div>

        <Secao
          titulo="Endereços"
          adicionar={
            pode
              ? () =>
                  enderecos.adicionar({ descricao: enderecos.itens.length ? '' : 'Matriz', logradouro: '' })
              : undefined
          }
        >
          {enderecos.itens.map((_, i) => (
            <Item key={i} remover={pode ? () => enderecos.remover(i) : undefined}>
              <Campo rotulo="Nome do endereço" largura="sm:col-span-4" {...enderecos.campo(i, 'descricao')} />
              <Campo
                rotulo="CEP"
                inputMode="numeric"
                largura="sm:col-span-2"
                {...enderecos.campo(i, 'cep')}
              />
              <Campo rotulo="Rua" largura="sm:col-span-4" {...enderecos.campo(i, 'logradouro')} />
              <Campo rotulo="Número" largura="sm:col-span-2" {...enderecos.campo(i, 'numero')} />
              <Campo rotulo="Complemento" largura="sm:col-span-3" {...enderecos.campo(i, 'complemento')} />
              <Campo rotulo="Bairro" largura="sm:col-span-3" {...enderecos.campo(i, 'bairro')} />
              <Campo rotulo="Cidade" largura="sm:col-span-4" {...enderecos.campo(i, 'cidade')} />
              <Campo rotulo="UF" maxLength={2} largura="sm:col-span-2" {...enderecos.campo(i, 'uf')} />
            </Item>
          ))}
        </Secao>

        <Secao titulo="Contatos" adicionar={pode ? () => contatos.adicionar({ nome: '' }) : undefined}>
          {contatos.itens.map((_, i) => (
            <Item key={i} remover={pode ? () => contatos.remover(i) : undefined}>
              <Campo rotulo="Nome" largura="sm:col-span-3" {...contatos.campo(i, 'nome')} />
              <Campo rotulo="Cargo" largura="sm:col-span-3" {...contatos.campo(i, 'cargo')} />
              <Campo
                rotulo="Telefone"
                type="tel"
                largura="sm:col-span-3"
                {...contatos.campo(i, 'telefone')}
              />
              <Campo rotulo="E-mail" type="email" largura="sm:col-span-3" {...contatos.campo(i, 'email')} />
            </Item>
          ))}
        </Secao>

        <div className="mt-6">
          <Texto rotulo="Observações" {...campo('observacoes')} />
        </div>
      </MaisOpcoes>
    </JanelaFormulario>
  )
}
