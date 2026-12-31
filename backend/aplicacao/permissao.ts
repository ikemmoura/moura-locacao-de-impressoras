import { podeUsar, type Area, type Usuario } from '../../shared/dominio/usuario'
import { ErroAplicacao } from './erros'

export function exigirPermissao(ator: Usuario, area: Area): void {
  if (!podeUsar(ator.papel, area))
    throw new ErroAplicacao('sem-permissao', 'Seu perfil não permite esta ação')
}
