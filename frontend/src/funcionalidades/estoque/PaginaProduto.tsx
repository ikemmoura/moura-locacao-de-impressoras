import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useParams } from 'react-router'
import { formatarReais } from '../../../../shared/dominio/dinheiro'
import { estaAcabando, NOME_CATEGORIA_PRODUTO, type Produto } from '../../../../shared/dominio/estoque'
import { api } from '../../compartilhado/api'
import { Aviso, Botao, Termo, Titulo, Voltar } from '../../compartilhado/ui'
import { FormularioProduto } from './FormularioProduto'
import { Historico } from './Historico'
import { JanelaMovimento, type TipoDeJanela } from './JanelaMovimento'

export function PaginaProduto() {
  const { id = '' } = useParams()
  const { data: produto, error } = useQuery({
    queryKey: ['estoque', id],
    queryFn: () => api<Produto>(`/estoque/${id}`),
  })
  const [janela, setJanela] = useState<TipoDeJanela | 'editar'>()
  if (error) return <Aviso>{error.message}</Aviso>
  if (!produto) return <p className="text-suave">Carregando…</p>
  const fechar = () => setJanela(undefined)
  return (
    <>
      <Voltar para="/estoque">Estoque</Voltar>
      <Titulo
        acoes={
          <>
            <Botao variante="secundario" onClick={() => setJanela('editar')}>
              Editar
            </Botao>
            <Botao variante="secundario" onClick={() => setJanela('contagem')}>
              Contar
            </Botao>
            <Botao variante="secundario" onClick={() => setJanela('saida')}>
              Saída
            </Botao>
            <Botao onClick={() => setJanela('compra')}>Compra</Botao>
          </>
        }
      >
        {produto.nome}
      </Titulo>
      <div className="grid gap-5">
        <Resumo produto={produto} />
        <Historico produtoId={id} />
      </div>
      {janela === 'editar' && <FormularioProduto produto={produto} fechar={fechar} />}
      {janela && janela !== 'editar' && <JanelaMovimento tipo={janela} produto={produto} fechar={fechar} />}
    </>
  )
}

function Resumo({ produto: p }: { produto: Produto }) {
  return (
    <section className="rounded-lg border border-linha bg-white p-5">
      {estaAcabando(p) && (
        <div className="mb-4">
          <Aviso>Está acabando. O aviso é a partir de {p.avisarEm}.</Aviso>
        </div>
      )}
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 lg:grid-cols-4">
        <Termo nome="Saldo">{p.saldo.toLocaleString('pt-BR')}</Termo>
        <Termo nome="Custo médio">{formatarReais(p.custoCentavos)}</Termo>
        <Termo nome="Valor em estoque">{formatarReais(p.saldo * p.custoCentavos)}</Termo>
        <Termo nome="Categoria">{NOME_CATEGORIA_PRODUTO[p.categoria]}</Termo>
        {p.serveEm && <Termo nome="Serve em">{p.serveEm}</Termo>}
        {!p.ativo && <Termo nome="Situação">Fora de uso</Termo>}
      </dl>
      {p.observacoes && <p className="mt-4 whitespace-pre-wrap text-suave">{p.observacoes}</p>}
    </section>
  )
}
