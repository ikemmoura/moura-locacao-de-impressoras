import { Plus } from 'lucide-react'
import { useState } from 'react'
import { formatarReais } from '../../../../shared/dominio/dinheiro'
import { estaAcabando, type Produto } from '../../../../shared/dominio/estoque'
import { Aviso, Botao, CampoBusca, Filtro, Paginacao, Titulo, Vazio } from '../../compartilhado/ui'
import { useLista } from '../../compartilhado/useLista'
import { FormularioProduto } from './FormularioProduto'
import { JanelaMovimento, type TipoDeJanela } from './JanelaMovimento'

type Janela = { tipo: 'novo' } | { tipo: 'editar' | TipoDeJanela; produto: Produto }

export function PaginaEstoque() {
  const { data, error, filtros, filtrar } = useLista<Produto>('estoque')
  const [janela, setJanela] = useState<Janela>()
  return (
    <>
      <Titulo
        acoes={
          <Botao onClick={() => setJanela({ tipo: 'novo' })}>
            <Plus size={18} />
            Novo produto
          </Botao>
        }
      >
        Produtos
      </Titulo>
      <div className="mb-4 flex flex-wrap gap-2">
        <CampoBusca rotulo="Buscar produto" valor={filtros.get('q') ?? ''} mudar={(v) => filtrar('q', v)} />
        <Filtro
          rotulo="Situação"
          valor={filtros.get('situacao') ?? ''}
          opcoes={[
            ['', 'Todos'],
            ['acabando', 'Acabando'],
          ]}
          mudar={(v) => filtrar('situacao', v)}
        />
      </div>
      {error && <Aviso>{error.message}</Aviso>}
      {data?.itens.length === 0 && (
        <Vazio>
          {filtros.size
            ? 'Nenhum produto encontrado.'
            : 'Nenhum produto cadastrado. Cadastre toners, peças e equipamentos com a quantidade que você tem.'}
        </Vazio>
      )}
      {data && data.itens.length > 0 && (
        <ul className="divide-y divide-linha rounded-lg border border-linha bg-white">
          {data.itens.map((p) => (
            <Linha key={p.id} produto={p} abrir={(tipo) => setJanela({ tipo, produto: p })} />
          ))}
        </ul>
      )}
      {data && <Paginacao {...data} mudar={(p) => filtrar('pagina', String(p))} />}
      {janela && <JanelaAberta janela={janela} fechar={() => setJanela(undefined)} />}
    </>
  )
}

function JanelaAberta({ janela, fechar }: { janela: Janela; fechar: () => void }) {
  if (janela.tipo === 'novo') return <FormularioProduto fechar={fechar} />
  if (janela.tipo === 'editar') return <FormularioProduto produto={janela.produto} fechar={fechar} />
  return <JanelaMovimento tipo={janela.tipo} produto={janela.produto} fechar={fechar} />
}

type PropsLinha = { produto: Produto; abrir: (tipo: 'editar' | TipoDeJanela) => void }

function Linha({ produto: p, abrir }: PropsLinha) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
      <span className="min-w-40 flex-1 font-semibold">
        {p.nome}
        {p.precoCentavos !== null && (
          <span className="block font-normal text-suave">{formatarReais(p.precoCentavos)}</span>
        )}
      </span>
      <span className="text-right">
        <span className="block text-xl font-semibold tabular-nums">{p.saldo.toLocaleString('pt-BR')}</span>
        {estaAcabando(p) && <span className="block text-sm text-erro">Acabando</span>}
      </span>
      <div className="flex basis-full gap-2 sm:basis-auto">
        <Botao variante="secundario" onClick={() => abrir('entrada')}>
          Entrou
        </Botao>
        <Botao variante="secundario" disabled={p.saldo === 0} onClick={() => abrir('saida')}>
          Saiu
        </Botao>
        <Botao variante="discreto" onClick={() => abrir('editar')}>
          Editar
        </Botao>
      </div>
    </li>
  )
}
