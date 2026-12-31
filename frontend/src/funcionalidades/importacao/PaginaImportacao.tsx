import { useQueryClient } from '@tanstack/react-query'
import { Upload } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { ResultadoImportacao } from '../../../../shared/contratos/respostas'
import { MAX_LINHAS_IMPORTACAO } from '../../../../shared/dominio/importacao'
import { api } from '../../compartilhado/api'
import { Aviso, Botao, classeBotao, Selecao, Titulo } from '../../compartilhado/ui'
import { abrirArquivo } from './arquivo'
import { CAMPOS, sugerirMapa, type Mapa, type TipoImportacao } from './campos'
import type { Celula } from './celula'
import { LinhasComErro } from './LinhasComErro'
import { lerLinhas } from './linhas'
import { ResultadoDaImportacao } from './ResultadoDaImportacao'

const NAO_USAR = '' as string

export function PaginaImportacao() {
  const [tipo, setTipo] = useState<TipoImportacao>('clientes')
  const [arquivo, setArquivo] = useState<{ nome: string; linhas: Celula[][] }>()
  const [mapa, setMapa] = useState<Mapa>({})
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [resultado, setResultado] = useState<ResultadoImportacao>()
  const cache = useQueryClient()

  const campos = CAMPOS[tipo]
  const faltando = campos.filter((c) => c.obrigatorio && mapa[c.chave] === undefined)
  const lidas = useMemo(
    () => (arquivo && !faltando.length ? lerLinhas(tipo, arquivo.linhas, mapa) : []),
    [arquivo, mapa, tipo],
  )
  const boas = lidas.filter((l) => !l.erro)
  const ruins = lidas.filter((l) => l.erro)

  function limpar() {
    setArquivo(undefined)
    setResultado(undefined)
    setErro('')
  }
  async function escolher(f: File | undefined) {
    if (!f) return
    limpar()
    try {
      const linhas = await abrirArquivo(f)
      if (linhas.length < 2)
        throw new Error('A planilha precisa ter uma linha de títulos e pelo menos uma de dados.')
      setMapa(sugerirMapa(tipo, linhas[0]!))
      setArquivo({ nome: f.name, linhas })
    } catch (e) {
      setErro(`Não foi possível ler o arquivo. ${(e as Error).message}`)
    }
  }
  async function importar() {
    setEnviando(true)
    setErro('')
    try {
      setResultado(
        await api<ResultadoImportacao>(`/${tipo}/importacao`, 'POST', { linhas: boas.map((l) => l.dado) }),
      )
      void cache.invalidateQueries({ queryKey: [tipo] })
      void cache.invalidateQueries({ queryKey: ['painel'] })
    } catch (e) {
      setErro((e as Error).message)
    }
    setEnviando(false)
  }

  if (resultado)
    return (
      <ResultadoDaImportacao tipo={tipo} resultado={resultado} comErro={ruins.length} recomecar={limpar} />
    )

  return (
    <>
      <Titulo>Importar planilha</Titulo>
      <div className="grid gap-5">
        <section className="grid items-end gap-4 rounded-lg border border-linha bg-white p-5 sm:grid-cols-[14rem_1fr]">
          <Selecao
            rotulo="O que você vai importar?"
            valor={tipo}
            opcoes={[
              ['clientes', 'Clientes'],
              ['modelos', 'Modelos de impressora'],
            ]}
            mudar={(t) => {
              setTipo(t)
              limpar()
            }}
          />
          <label
            className={`${classeBotao(arquivo ? 'secundario' : 'primario')} cursor-pointer justify-self-start focus-within:outline-2`}
          >
            <Upload size={18} />
            {arquivo ? 'Trocar arquivo' : 'Escolher arquivo .xlsx ou .csv'}
            <input
              type="file"
              accept=".xlsx,.csv"
              className="sr-only"
              onChange={(e) => {
                void escolher(e.target.files?.[0])
                e.target.value = ''
              }}
            />
          </label>
          {!arquivo && (
            <p className="text-sm text-suave sm:col-span-2">
              {tipo === 'modelos' &&
                'Pode ser um modelo por linha, com a quantidade, ou uma impressora por linha: as iguais são somadas. '}
              A primeira linha deve ter os títulos das colunas. Só a primeira aba é lida, e nada é gravado
              antes de você conferir.
            </p>
          )}
        </section>
        {erro && <Aviso>{erro}</Aviso>}
        {arquivo && (
          <>
            <section className="rounded-lg border border-linha bg-white p-5">
              <h2 className="font-semibold">Confira as colunas</h2>
              <p className="mt-1 mb-4 text-sm text-suave">
                {arquivo.nome}: escolha de qual coluna vem cada informação.
              </p>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {campos.map((c) => (
                  <Selecao
                    key={c.chave}
                    rotulo={c.nome + (c.obrigatorio ? ' (obrigatório)' : '')}
                    valor={mapa[c.chave] === undefined ? NAO_USAR : String(mapa[c.chave])}
                    opcoes={[
                      [NAO_USAR, 'Não importar'],
                      ...arquivo.linhas[0]!.map(
                        (t, i) => [String(i), String(t ?? '') || `Coluna ${i + 1}`] as const,
                      ),
                    ]}
                    mudar={(v) => setMapa({ ...mapa, [c.chave]: v === '' ? undefined : Number(v) })}
                  />
                ))}
              </div>
            </section>
            {faltando.length > 0 ? (
              <Aviso>Indique a coluna de: {faltando.map((c) => c.nome).join(', ')}.</Aviso>
            ) : (
              <section className="rounded-lg border border-linha bg-white p-5">
                <h2 className="font-semibold">
                  {boas.length} prontas para importar{ruins.length > 0 && `, ${ruins.length} com erro`}
                </h2>
                {ruins.length > 0 && <LinhasComErro linhas={ruins} />}
                {boas.length > MAX_LINHAS_IMPORTACAO && (
                  <div className="mt-3">
                    <Aviso>
                      O limite é de {MAX_LINHAS_IMPORTACAO} linhas por vez. Divida a planilha em partes.
                    </Aviso>
                  </div>
                )}
                <Botao
                  className="mt-4"
                  disabled={!boas.length || enviando || boas.length > MAX_LINHAS_IMPORTACAO}
                  onClick={importar}
                >
                  {enviando ? 'Importando…' : `Importar ${boas.length} ${tipo}`}
                </Botao>
              </section>
            )}
          </>
        )}
      </div>
    </>
  )
}
