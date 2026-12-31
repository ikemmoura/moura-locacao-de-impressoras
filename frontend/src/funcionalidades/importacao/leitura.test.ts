import { expect, test } from 'vitest'
import { abrirArquivo, decodificar, separadorDe } from './arquivo'
import { sugerirMapa } from './campos'
import { lerColorida, lerDocumento, type Celula } from './celula'
import { lerLinhas } from './linhas'

test('células: documento e colorida', () => {
  expect(lerDocumento(7526557000100)).toBe('07526557000100') // CNPJ sem o zero à esquerda
  expect(lerDocumento('529.982.247-25')).toBe('52998224725')
  expect(lerDocumento('123')).toBe('123')
  expect([lerColorida('P&B'), lerColorida('Sim'), lerColorida('talvez')]).toEqual([false, true, undefined])
})
test('sugere as colunas pelo título', () => {
  expect(sugerirMapa('clientes', ['Razão Social', 'Fone', 'Outra', 'CNPJ:'])).toEqual({
    nome: 0,
    telefone: 1,
    documento: 3,
  })
})
test('clientes: converte, numera como na planilha e aponta erros', () => {
  const linhas: Celula[][] = [
    ['Nome', 'CNPJ', 'Endereço', 'Cidade', 'UF'],
    ['Padaria Sol', 11222333000181, 'Rua A', 'Canoas', 'rs'],
    ['Maria', '529.982.247-25', null, null, null],
    [null, null, null, null, null],
    ['Ruim', '123', null, null, null],
  ]
  const [sol, maria, ruim] = lerLinhas('clientes', linhas, sugerirMapa('clientes', linhas[0]!))
  expect(sol).toMatchObject({
    numero: 2,
    dado: { tipo: 'PJ', enderecos: [{ logradouro: 'Rua A', uf: 'RS' }] },
  })
  expect(maria).toMatchObject({ numero: 3, dado: { tipo: 'PF', enderecos: [] } })
  expect(ruim).toMatchObject({ numero: 5, erro: 'CNPJ inválido' })
})
test('modelos: quantidade em branco vale uma, e erros são apontados', () => {
  const linhas: Celula[][] = [
    ['Marca', 'Modelo', 'Qtd.', 'Colorida'],
    ['Brother', 'L5652', '1.200', 'não'],
    ['HP', 428, 3, 'Sim'],
    ['HP', 'M428', null, null],
    ['HP', 'M428', 'muitas', null],
    ['HP', 'M428', 1, 'talvez'],
    ['HP', '', 1, null],
  ]
  const lidas = lerLinhas('modelos', linhas, sugerirMapa('modelos', linhas[0]!))
  expect(lidas.slice(0, 3).map((l) => l.dado)).toMatchObject([
    { marca: 'Brother', quantidade: 1200, colorida: false },
    { modelo: '428', quantidade: 3, colorida: true },
    { quantidade: 1, colorida: false },
  ])
  expect(lidas.slice(3).map((l) => l.erro)).toEqual([
    'Quantidade: valor inválido',
    'Colorida deve ser sim ou não (veio "talvez")',
    'Informe o modelo',
  ])
})
test('descobre o separador do CSV pelos títulos', () => {
  expect([
    separadorDe('a;b, c;d\n1,2,3,4'),
    separadorDe('a,b'),
    separadorDe('a\tb'),
    separadorDe('a'),
  ]).toEqual([';', ',', '\t', ';'])
})
test('arquivos: CSV em windows-1252 e formato não aceito', async () => {
  expect(decodificar(new Uint8Array([0x53, 0xe3, 0x6f]).buffer)).toBe('São')
  await expect(abrirArquivo(new File([''], 'dados.pdf'))).rejects.toThrow('.xlsx ou .csv')
})
