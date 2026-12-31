import { and, eq, isNull, sql, type SQL } from 'drizzle-orm'
import type { Impressora } from '../../../shared/dominio/impressora'
import type { RepositorioImpressoras } from '../../aplicacao/portas'
import type { Banco } from './banco'
import { naLista } from './busca'
import { contratoImpressoras, impressoras, modelos } from './tabelas'

export class RepositorioImpressorasD1 implements RepositorioImpressoras {
  constructor(private readonly banco: Banco) {}

  buscarPorSeries(numerosSerie: string[]): Promise<Impressora[]> {
    return this.banco.consultas
      .select({
        id: impressoras.id,
        modeloId: impressoras.modeloId,
        marca: modelos.marca,
        modelo: modelos.modelo,
        numeroSerie: impressoras.numeroSerie,
      })
      .from(impressoras)
      .innerJoin(modelos, eq(modelos.id, impressoras.modeloId))
      .where(naLista(impressoras.numeroSerie, numerosSerie))
      .all()
  }

  async seriesLivres(modeloId: string) {
    const instalada = and(
      eq(contratoImpressoras.impressoraId, impressoras.id),
      isNull(contratoImpressoras.retiradaEm),
    )
    const linhas = await this.banco.consultas
      .select({ numeroSerie: impressoras.numeroSerie })
      .from(impressoras)
      .leftJoin(contratoImpressoras, instalada)
      .where(and(eq(impressoras.modeloId, modeloId), isNull(contratoImpressoras.id)))
      .orderBy(impressoras.numeroSerie)
    return linhas.map((l) => l.numeroSerie)
  }
}

/** Marca e modelo são do modelo. */
export function inserirImpressoras(novas: Impressora[]): SQL {
  return sql`
    INSERT INTO impressoras (id, modelo_id, numero_serie)
    SELECT value->>'id', value->>'modeloId', value->>'numeroSerie' FROM json_each(${JSON.stringify(novas)})`
}
