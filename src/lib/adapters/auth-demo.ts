/** Autenticación de DEMOSTRACIÓN: elegir un perfil ficticio. No protege nada. */
import { buscarUsuario, USUARIOS } from "@/data/usuarios";
import type { AuthProvider } from "./types";

export const authDemo: AuthProvider = {
  listarUsuarios: () => USUARIOS,
  buscarUsuario,
  equipoDe: (responsableId) => USUARIOS.filter((u) => u.responsableId === responsableId),
  async iniciarSesion(id) {
    const usuario = buscarUsuario(id);
    if (!usuario) throw new Error("Ese perfil no existe.");
    return usuario;
  },
  async cerrarSesion() {},
  puede: (usuario, permiso) => permiso === "panel.ver" && usuario.rol === "mando",
  // Quien responde es el responsable asignado. Sin responsable (el propio mando), la demo permite simularlo.
  puedeResolver: (actorId, tramite) => actorId === (tramite.responsableId || tramite.userId),
};
