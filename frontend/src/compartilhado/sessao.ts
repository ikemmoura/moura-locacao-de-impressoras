import { createContext, useContext } from 'react'
import { podeEditar, type Area, type Usuario } from '../../../shared/dominio/usuario'

export const ContextoUsuario = createContext<Usuario | null>(null)
export const useUsuario = () => useContext(ContextoUsuario)!
export const usePode = (area: Area) => podeEditar(useUsuario().papel, area)
