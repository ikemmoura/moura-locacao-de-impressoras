import { Link } from 'react-router'
import type { ResultadoImportacao } from '../../../../shared/contratos/respostas'
import { Botao, classeBotao, Titulo } from '../../compartilhado/ui'
import type { TipoImportacao } from './campos'

const ROTA: Record<TipoImportacao, string> = { clientes: '/clientes', modelos: '/estoque/impressoras' }

type Props = { tipo: TipoImportacao; resultado: ResultadoImportacao; comErro: number; recomecar: () => void }

export function ResultadoDaImportacao({ tipo, resultado, comErro, recomecar }: Props) {
  const { inseridos, repetidos } = resultado
  return (
    <>
      <Titulo>Importação concluída</Titulo>
      <div className="grid gap-4 rounded-lg border border-linha bg-white p-5">
        <ul className="grid gap-1">
          <li>
            Novos cadastros: <strong>{inseridos}</strong>
          </li>
          {comErro > 0 && (
            <li>
              Linhas com erro, que ficaram de fora: <strong>{comErro}</strong>
            </li>
          )}
        </ul>
        {repetidos.length > 0 && (
          <details className="text-sm">
            <summary className="cursor-pointer">
              Já existiam e não foram alterados: {repetidos.length}
            </summary>
            <ul className="mt-2 max-h-60 list-inside list-disc overflow-y-auto text-suave">
              {repetidos.map((nome, i) => (
                <li key={i}>{nome}</li>
              ))}
            </ul>
          </details>
        )}
        <div className="flex flex-wrap gap-2">
          <Link to={ROTA[tipo]} className={classeBotao()}>
            Ver {tipo}
          </Link>
          <Botao variante="secundario" onClick={recomecar}>
            Importar outra planilha
          </Botao>
        </div>
      </div>
    </>
  )
}
