import { useEffect, type ReactNode } from 'react'
import { descreverEndereco, type ClienteDoDocumento } from '../../../shared/dominio/cliente'
import { formatarDocumento } from '../../../shared/dominio/documento'
import { LogoCompleta } from '../marca/Logo'

type Props = { titulo: string; subtitulo: string; assinaturas: string[]; children: ReactNode }

/** Papel timbrado: some na tela e é a única coisa que sai na impressão ou no PDF. */
export function FolhaImpressa({ titulo, subtitulo, assinaturas, children }: Props) {
  useNomeDoArquivo(titulo)
  return (
    <article aria-label="Folha para impressão" className="hidden text-[11pt] leading-snug print:block">
      <header className="flex items-center justify-between gap-6 border-b-2 border-marca pb-3">
        <LogoCompleta className="w-44" />
        <div className="text-right">
          <h2 className="text-xl font-semibold">{titulo}</h2>
          <p>{subtitulo}</p>
        </div>
      </header>
      {children}
      <footer className="mt-20 flex break-inside-avoid gap-12">
        {assinaturas.map((nome) => (
          <p key={nome} className="flex-1 border-t border-tinta pt-1 text-center">
            {nome}
          </p>
        ))}
      </footer>
    </article>
  )
}

export function Bloco({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="mt-4">
      <h3 className="mb-1 border-b border-linha font-semibold text-marca">{titulo}</h3>
      {children}
    </section>
  )
}

export function ClienteNaFolha({ cliente }: { cliente: ClienteDoDocumento }) {
  const endereco = cliente.enderecos[0]
  return (
    <Bloco titulo="Cliente">
      <p className="font-semibold">{cliente.nome}</p>
      {cliente.documento && <p>CPF/CNPJ: {formatarDocumento(cliente.documento)}</p>}
      {cliente.telefone && <p>Telefone: {cliente.telefone}</p>}
      {endereco && <p>{descreverEndereco(endereco)}</p>}
    </Bloco>
  )
}

/** O navegador sugere o título da página como nome do PDF. */
function useNomeDoArquivo(titulo: string) {
  useEffect(() => {
    const anterior = document.title
    document.title = titulo
    return () => {
      document.title = anterior
    }
  }, [titulo])
}
