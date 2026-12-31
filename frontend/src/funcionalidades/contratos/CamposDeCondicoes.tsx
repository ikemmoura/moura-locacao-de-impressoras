import { Campo, Selecao } from '../../compartilhado/ui'
import { NOME_TIPO, type CondicoesDigitadas, type TipoDeCobranca } from './condicoes'

const TIPOS = Object.entries(NOME_TIPO) as [TipoDeCobranca, string][]

type Props = { valores: CondicoesDigitadas; mudar: (v: CondicoesDigitadas) => void }

/** Como esta impressora é cobrada: valor fixo ou, por páginas, o mínimo e a franquia dela. */
export function CamposDeCondicoes({ valores, mudar }: Props) {
  const campo = (chave: 'valor' | 'franquia' | 'preco') => ({
    inputMode: 'decimal' as const,
    value: valores[chave],
    mudar: (v: string) => mudar({ ...valores, [chave]: v }),
  })
  const porPaginas = valores.tipo === 'paginas'
  return (
    <>
      <Selecao
        rotulo="Cobrança"
        nome="tipo"
        valor={valores.tipo}
        opcoes={TIPOS}
        mudar={(tipo) => mudar({ ...valores, tipo })}
      />
      <Campo
        rotulo={porPaginas ? 'Valor mínimo mensal (R$)' : 'Valor mensal (R$)'}
        nome="valorMensalCentavos"
        dica="Só desta impressora"
        {...campo('valor')}
      />
      {porPaginas && (
        <>
          <Campo rotulo="Páginas incluídas" nome="paginas.franquia" {...campo('franquia')} />
          <Campo rotulo="Página excedente (R$)" nome="paginas.preco" {...campo('preco')} />
        </>
      )}
    </>
  )
}
