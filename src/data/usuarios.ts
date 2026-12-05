import type { UsuarioDemo } from "@/types";

const comun = {
  unidad: "Unidad Ficticia «Alfa Demo»",
  destino: "Base de Pruebas «El Roble» (no existe)",
};

export const USUARIOS: UsuarioDemo[] = [
  {
    ...comun,
    id: "u-tropa",
    nombre: "Lucía",
    apellidos: "Ejemplo Prueba",
    empleo: "Soldado (demo)",
    rol: "tropa",
    identificador: "DEMO-0001",
    regimen: "Jornada continua (demo)",
    turno: "Mañana · 07:45 a 15:15",
    email: "lucia.ejemplo@militaris.invalid",
    horasSemanales: 37.5,
    responsableId: "u-mando",
  },
  {
    ...comun,
    id: "u-sub",
    nombre: "Marcos",
    apellidos: "Muestra Demo",
    empleo: "Sargento (demo)",
    rol: "suboficial",
    identificador: "DEMO-0002",
    regimen: "Jornada flexible (demo)",
    turno: "Mañana · 08:00 a 15:30",
    email: "marcos.muestra@militaris.invalid",
    horasSemanales: 37.5,
    responsableId: "u-mando",
  },
  {
    ...comun,
    id: "u-mando",
    nombre: "Elena",
    apellidos: "Ficticia Test",
    empleo: "Capitán (demo)",
    rol: "mando",
    identificador: "DEMO-0003",
    regimen: "Disponibilidad de mando (demo)",
    turno: "Mañana · 08:00 a 15:30",
    email: "elena.ficticia@militaris.invalid",
    horasSemanales: 37.5,
    responsableId: null,
  },
  {
    ...comun,
    id: "u-tropa2",
    nombre: "Pablo",
    apellidos: "Inventado Simulado",
    empleo: "Marinero (demo)",
    rol: "tropa",
    identificador: "DEMO-0004",
    regimen: "Turnos rotatorios (demo)",
    turno: "Tarde · 14:00 a 21:30",
    email: "pablo.inventado@militaris.invalid",
    horasSemanales: 37.5,
    responsableId: "u-mando",
  },
];

export const buscarUsuario = (id: string | null | undefined) => USUARIOS.find((u) => u.id === id);

export const nombreCompleto = (u: UsuarioDemo) => `${u.nombre} ${u.apellidos}`;

export function nombreDe(id: string): string {
  const u = buscarUsuario(id);
  return u ? `${u.empleo.replace(" (demo)", "")} ${nombreCompleto(u)}` : "Usuario demo";
}
