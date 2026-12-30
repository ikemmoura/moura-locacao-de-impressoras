import { expect, test } from 'vitest'
import { abrirArquivo, decodificar, separadorDe } from './arquivo'
import { sugerirMapa } from './campos'
import { lerColorida, lerData, lerDocumento, lerStatus, type Celula } from './celula'
import { lerLinhas } from './linhas'

test('células: documento, data, colorida e status', () => {
  expect(lerDocumento(7526557000100)).toBe('07526557000100') // CNPJ sem o zero à esquerda
  expect(lerDocumento('529.982.247-25')).toBe('52998224725')
  expect(lerDocumento('123')).toBe('123')
  expect(lerData('5/3/2024')).toBe('2024-03-05')
  expect([lerColorida('P&B'), lerColorida('Sim'), lerColorida('talvez')]).toEqual([false, true, undefined])
  expect([lerStatus('Alugada'), lerStatus(null), lerStatus('sumiu')]).toEqual([
    'locada',
    'disponivel',
    undefined,
  ])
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
test('impressoras: converte tipos e aponta erros', () => {
  const linhas: Celula[][] = [
    ['Nº de série', 'Marca', 'Modelo', 'Colorida', 'Situação', 'Contador', 'Data da compra', 'Valor'],
    ['abc1', 'Brother', 'L5652', 'não', 'Alugada', '12.345', '05/03/2024', 'R$ 1.900,50'],
    [998877, 'HP', 'M428', 'Sim', '', 10, new Date('2024-01-31T00:00:00Z'), 1500.5],
    ['x', 'HP', 'M428', 'sim', 'sumiu', 1, null, null],
    ['y', 'HP', 'M428', 'sim', '', 'muitas', null, null],
    ['z', 'HP', 'M428', 'sim', '', 1, '31/02/2024', null],
    ['w', 'HP', 'M428', 'talvez', '', 1, null, null],
  ]
  const lidas = lerLinhas('impressoras', linhas, sugerirMapa('impressoras', linhas[0]!))
  expect(lidas[0]!.dado).toMatchObject({
    numeroSerie: 'ABC1',
    colorida: false,
    status: 'locada',
    contadorPb: 12345,
    dataCompra: '2024-03-05',
    valorCompraCentavos: 190050,
  })
  expect(lidas[1]!.dado).toMatchObject({
    numeroSerie: '998877',
    dataCompra: '2024-01-31',
    valorCompraCentavos: 150050,
  })
  expect(lidas.slice(2).map((l) => l.erro)).toEqual([
    'Status desconhecido: "sumiu"',
    'Contador inválido',
    'Data inválida',
    'Colorida deve ser sim ou não (veio "talvez")',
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
