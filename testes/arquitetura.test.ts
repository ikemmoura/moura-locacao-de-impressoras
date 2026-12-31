import { globSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { expect, test } from 'vitest'

/** Cada camada e o que ela pode importar, além dela mesma. */
const PERMITIDO: Record<string, { projeto: string[]; pacotes: string[] | 'todos' }> = {
  'shared/dominio': { projeto: [], pacotes: [] },
  'shared/contratos': { projeto: ['shared/dominio'], pacotes: ['zod'] },
  'backend/aplicacao': { projeto: ['shared/dominio', 'shared/contratos'], pacotes: [] },
  'backend/infra': { projeto: ['shared/dominio', 'backend/aplicacao'], pacotes: 'todos' },
  'backend/http': {
    projeto: ['shared/dominio', 'shared/contratos', 'backend/aplicacao'],
    pacotes: ['hono', 'zod'],
  },
  'frontend/src/marca': { projeto: [], pacotes: [] },
  'frontend/src/compartilhado': {
    projeto: ['shared/dominio', 'shared/contratos', 'frontend/src/marca'],
    pacotes: 'todos',
  },
  'frontend/src/funcionalidades': {
    projeto: ['shared/dominio', 'shared/contratos', 'frontend/src/compartilhado'],
    pacotes: 'todos',
  },
}

function importacoes(arquivo: string): string[] {
  const codigo = readFileSync(arquivo, 'utf8')
  return [...codigo.matchAll(/(?:from\s+|import\s*\(?\s*)'([^']+)'/g)].map((m) => m[1]!)
}

function violacoes(camada: string): string[] {
  const { projeto, pacotes } = PERMITIDO[camada]!
  const permitidas = [camada, ...projeto]
  return globSync(`${camada}/**/*.{ts,tsx}`)
    .filter((f) => !f.includes('.test.'))
    .flatMap((arquivo) =>
      importacoes(arquivo)
        .filter((destino) =>
          destino.startsWith('.')
            ? !permitidas.some((p) => join(dirname(arquivo), destino).startsWith(`${p}/`))
            : pacotes !== 'todos' && !pacotes.includes(destino.split('/')[0]!),
        )
        .map((destino) => `${arquivo} → ${destino}`),
    )
}

test.each(Object.keys(PERMITIDO))('%s só importa o que a arquitetura permite', (camada) => {
  expect(globSync(`${camada}/**/*.{ts,tsx}`).length).toBeGreaterThan(0)
  expect(violacoes(camada)).toEqual([])
})

test('uma funcionalidade da interface não importa outra', () => {
  const arquivos = globSync('frontend/src/funcionalidades/*/**/*.{ts,tsx}')
  const cruzadas = arquivos.flatMap((arquivo) => {
    const propria = arquivo.split('/').slice(0, 4).join('/')
    return importacoes(arquivo)
      .filter((d) => d.startsWith('.'))
      .map((d) => join(dirname(arquivo), d))
      .filter((d) => d.startsWith('frontend/src/funcionalidades/') && !d.startsWith(`${propria}/`))
  })
  expect(cruzadas).toEqual([])
})
