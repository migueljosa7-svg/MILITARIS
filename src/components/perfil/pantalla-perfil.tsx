"use client";

import { LogOut, Repeat } from "lucide-react";
import { useState } from "react";
import { useSesion } from "@/components/store/app-store";
import { Button } from "@/components/ui/button";
import { Pestanas, Tarjeta, Titulo } from "@/components/comunes/basicos";
import { useParametros } from "@/components/comunes/hooks";
import { DialogoPerfiles, iniciales } from "@/components/layout/selector-perfil";
import { ROLES } from "@/data/catalogos";
import { nombreCompleto, nombreDe } from "@/data/usuarios";
import { AsistenteGuiado } from "./asistente-guiado";
import { Comunicaciones } from "./comunicaciones";
import { DatosPrivacidad } from "./datos-privacidad";
import { GestorPWA } from "./gestor-pwa";

const IDS = ["datos", "comunicaciones", "asistente", "instalar", "privacidad"] as const;
type Seccion = (typeof IDS)[number];

function MisDatos() {
  const { usuario, cambiarAjustes } = useSesion();
  const [perfiles, setPerfiles] = useState(false);
  const filas: [string, string][] = [
    ["Empleo", usuario.empleo],
    ["Rol demo", ROLES[usuario.rol]],
    ["Identificador", usuario.identificador],
    ["Unidad", usuario.unidad],
    ["Destino", usuario.destino],
    ["Régimen", usuario.regimen],
    ["Turno", usuario.turno],
    ["Horas semanales", `${usuario.horasSemanales.toLocaleString("es-ES")} h`],
    ["Responsable", usuario.responsableId ? nombreDe(usuario.responsableId) : "—"],
    ["Correo (inexistente)", usuario.email],
  ];
  return (
    <Tarjeta>
      <div className="flex items-center gap-3">
        <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary text-xl font-bold text-primary-foreground">{iniciales(usuario.nombre, usuario.apellidos)}</span>
        <div className="min-w-0">
          <h2 className="text-xl font-bold">{nombreCompleto(usuario)}</h2>
          <p className="text-muted-foreground">Persona ficticia de demostración</p>
        </div>
      </div>
      <dl className="divide-y">
        {filas.map(([k, v]) => (
          <div key={k} className="grid gap-x-3 py-2 sm:grid-cols-[10rem_1fr]">
            <dt className="text-sm text-muted-foreground">{k}</dt>
            <dd className="font-medium break-words">{v}</dd>
          </div>
        ))}
      </dl>
      <Button size="lg" onClick={() => setPerfiles(true)}><Repeat aria-hidden /> Cambiar perfil / Demo</Button>
      <Button size="lg" variant="outline" onClick={() => cambiarAjustes({ usuarioActivoId: null })}><LogOut aria-hidden /> Cerrar sesión demo</Button>
      {perfiles && <DialogoPerfiles onCerrar={() => setPerfiles(false)} />}
    </Tarjeta>
  );
}

export function PantallaPerfil() {
  const { params, fijar } = useParametros();
  const pedida = params.get("tab") as Seccion;
  const activa: Seccion = IDS.includes(pedida) ? pedida : "datos";
  return (
    <>
      <Titulo texto="Perfil" />
      <Pestanas
        etiqueta="Secciones del perfil"
        activa={activa}
        onCambiar={(tab) => fijar({ tab }, { limpiar: true })}
        opciones={[
          { id: "datos", texto: "Mis datos" },
          { id: "comunicaciones", texto: "Comunicaciones" },
          { id: "asistente", texto: "Asistente" },
          { id: "instalar", texto: "Instalar app" },
          { id: "privacidad", texto: "Datos y privacidad" },
        ]}
      />
      <div className="grid max-w-3xl gap-4">
        {activa === "datos" && <MisDatos />}
        {activa === "comunicaciones" && <Comunicaciones />}
        {activa === "asistente" && <AsistenteGuiado />}
        {activa === "instalar" && <GestorPWA />}
        {activa === "privacidad" && <DatosPrivacidad />}
      </div>
    </>
  );
}
