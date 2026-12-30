import type { Carteiro, MensagemDeEmail } from '../../aplicacao/portas'

export class CarteiroCloudflare implements Carteiro {
  constructor(
    private readonly servico: SendEmail,
    private readonly remetente: string,
  ) {}

  async enviar({ para, assunto, texto }: MensagemDeEmail) {
    await this.servico.send({
      from: { email: this.remetente, name: 'Moura Locação' },
      to: para,
      subject: assunto,
      text: texto,
    })
  }
}

/** Sem serviço ou remetente configurado, o sistema funciona só com os avisos na tela. */
export const criarCarteiro = (servico?: SendEmail, remetente?: string): Carteiro | undefined =>
  servico && remetente ? new CarteiroCloudflare(servico, remetente) : undefined
