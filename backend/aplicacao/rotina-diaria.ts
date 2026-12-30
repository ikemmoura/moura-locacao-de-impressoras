import { competenciaDe, somarDias } from '../../shared/dominio/data'
import { DIAS_DE_ANTECEDENCIA, mereceEmail } from '../../shared/dominio/despesa'
import { podeEditar } from '../../shared/dominio/usuario'
import { contasQueFaltam } from './despesas-fixas'
import { escreverAviso } from './email-de-aviso'
import type {
  Carteiro,
  GeradorDeId,
  Relogio,
  RepositorioContas,
  RepositorioDespesasFixas,
  RepositorioUsuarios,
} from './portas'

/** Trabalho que o sistema faz sozinho, uma vez por dia. */
export class RotinaDiaria {
  constructor(
    private readonly despesas: Pick<RepositorioDespesasFixas, 'listar' | 'lancadasDesde' | 'lancar'>,
    private readonly contas: Pick<RepositorioContas, 'abertasAte'>,
    private readonly usuarios: Pick<RepositorioUsuarios, 'listar'>,
    /** Ausente enquanto o envio de e-mail não for configurado. */
    private readonly carteiro: Carteiro | undefined,
    private readonly novoId: GeradorDeId,
    private readonly hoje: Relogio,
  ) {}

  async executar(): Promise<void> {
    await this.lancarContas()
    await this.avisarPorEmail()
  }

  private async lancarContas() {
    const hoje = this.hoje()
    const [despesas, lancadas] = await Promise.all([
      this.despesas.listar(),
      this.despesas.lancadasDesde(competenciaDe(hoje)),
    ])
    const novas = contasQueFaltam(despesas, lancadas, hoje, this.novoId)
    if (!novas.length) return
    await this.despesas.lancar(novas, {
      usuarioId: null,
      acao: 'criar',
      entidade: 'conta',
      entidadeId: null,
      dados: { ids: novas.map((c) => c.id) },
    })
  }

  private async avisarPorEmail() {
    const { carteiro } = this
    if (!carteiro) return
    const hoje = this.hoje()
    const contas = await this.contas.abertasAte(somarDias(hoje, DIAS_DE_ANTECEDENCIA))
    if (!contas.some((c) => mereceEmail(c.vencimento, hoje))) return

    const aviso = escreverAviso(contas, hoje)
    const destinatarios = (await this.usuarios.listar()).filter(
      (u) => u.ativo && podeEditar(u.papel, 'despesas'),
    )
    // Um endereço com problema não pode impedir o aviso aos demais.
    const envios = await Promise.allSettled(
      destinatarios.map((u) => carteiro.enviar({ para: u.email, ...aviso })),
    )
    const falhas = envios.flatMap((e) => (e.status === 'rejected' ? [e.reason] : []))
    if (falhas.length) throw new AggregateError(falhas, `${falhas.length} aviso(s) por e-mail não enviados`)
  }
}
