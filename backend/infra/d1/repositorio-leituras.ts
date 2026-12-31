import { eq, sql } from 'drizzle-orm'
import { primeiroDia, somarMeses } from '../../../shared/dominio/data'
import type { Leitura, LeituraDoMes } from '../../../shared/dominio/leitura'
import { ErroAplicacao } from '../../aplicacao/erros'
import type { RegistroAuditoria, RepositorioLeituras } from '../../aplicacao/portas'
import type { Banco } from './banco'
import { paraInstalacao } from './repositorio-contratos'
import { contratoImpressoras, leituras } from './tabelas'

const JA_REGISTRADA = new ErroAplicacao(
  'conflito',
  'Esta leitura acabou de ser registrada. Recarregue a página.',
)

type LinhaDoMes = Omit<LeituraDoMes, 'colorida' | 'cobrada' | 'anterior' | 'atual'> & {
  colorida: number
  cobrada: number
  anteriorPb: number
  anteriorCor: number
  atualPb: number | null
  atualCor: number | null
}

export class RepositorioLeiturasD1 implements RepositorioLeituras {
  constructor(private readonly banco: Banco) {}

  async doMes(competencia: string): Promise<LeituraDoMes[]> {
    const fimDoMes = primeiroDia(somarMeses(competencia, 1))
    const linhas = await this.banco.consultas.all<LinhaDoMes>(sql`
      SELECT ci.id AS instalacaoId, cl.nome AS clienteNome, m.marca || ' ' || m.modelo AS impressora,
        i.numero_serie AS numeroSerie, e.descricao AS local, ci.setor, m.colorida,
        coalesce(ant.contador_pb, ci.contador_inicial_pb) AS anteriorPb,
        coalesce(ant.contador_cor, ci.contador_inicial_cor) AS anteriorCor,
        atu.contador_pb AS atualPb, atu.contador_cor AS atualCor,
        EXISTS (SELECT 1 FROM cobrancas co WHERE co.contrato_id = c.id AND co.status <> 'cancelada'
          AND co.competencia >= ${competencia}) AS cobrada
      FROM contrato_impressoras ci
      JOIN contratos c ON c.id = ci.contrato_id AND c.modalidade = 'paginas'
      JOIN clientes cl ON cl.id = c.cliente_id
      JOIN impressoras i ON i.id = ci.impressora_id
      JOIN modelos m ON m.id = i.modelo_id
      LEFT JOIN cliente_enderecos e ON e.id = ci.endereco_id
      LEFT JOIN leituras atu ON atu.instalacao_id = ci.id AND atu.competencia = ${competencia}
      LEFT JOIN leituras ant ON ant.instalacao_id = ci.id AND ant.competencia =
        (SELECT max(competencia) FROM leituras WHERE instalacao_id = ci.id AND competencia < ${competencia})
      WHERE ci.instalada_em < ${fimDoMes} AND (ci.retirada_em IS NULL OR ci.retirada_em > ${fimDoMes})
        AND c.primeira_competencia <= ${competencia}
      ORDER BY cl.nome COLLATE NOCASE, e.descricao, ci.setor COLLATE NOCASE, i.numero_serie`)
    return linhas.map(({ anteriorPb, anteriorCor, atualPb, atualCor, colorida, cobrada, ...linha }) => ({
      ...linha,
      colorida: Boolean(colorida),
      cobrada: Boolean(cobrada),
      anterior: { pb: anteriorPb, cor: anteriorCor },
      atual: atualPb === null ? null : { pb: atualPb, cor: atualCor! },
    }))
  }

  async daInstalacao(id: string) {
    const db = this.banco.consultas
    const [instalacoes, lidas] = await db.batch([
      db.select().from(contratoImpressoras).where(eq(contratoImpressoras.id, id)),
      db.select().from(leituras).where(eq(leituras.instalacaoId, id)),
    ])
    if (!instalacoes[0]) return undefined
    return {
      instalacao: paraInstalacao(instalacoes[0]),
      leituras: lidas.map(({ contadorPb: pb, contadorCor: cor, ...l }) => ({ ...l, contador: { pb, cor } })),
    }
  }

  async gravar({ contador, ...campos }: Leitura, auditoria: RegistroAuditoria) {
    const linha = { ...campos, contadorPb: contador.pb, contadorCor: contador.cor }
    const gravar = this.banco.consultas
      .insert(leituras)
      .values(linha)
      .onConflictDoUpdate({ target: leituras.id, set: linha })
    await this.banco.gravar([gravar], auditoria, JA_REGISTRADA)
  }
}
