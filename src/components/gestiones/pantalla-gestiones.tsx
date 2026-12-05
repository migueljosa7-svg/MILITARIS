"use client";

import { Users } from "lucide-react";
import { useSesion } from "@/components/store/app-store";
import { Button } from "@/components/ui/button";
import { Pestanas, Titulo } from "@/components/comunes/basicos";
import { useParametros } from "@/components/comunes/hooks";
import { bandejaDe, esPendiente } from "@/lib/acciones";
import { auth } from "@/lib/adapters";
import { Bandeja } from "./bandeja";
import { Calendario } from "./calendario";
import { PanelResponsable } from "./panel-responsable";
import { ListaTramites } from "./tramites";

const IDS = ["bandeja", "solicitudes", "comisiones", "calendario", "panel"] as const;
type Seccion = (typeof IDS)[number];

export function PantallaGestiones() {
  const { datos, usuario } = useSesion();
  const { params, fijar } = useParametros();
  const pedida = params.get("tab") as Seccion;
  const activa: Seccion = IDS.includes(pedida) ? pedida : "bandeja";
  const mios = bandejaDe(datos, usuario.id);
  const porRevisar = mios.filter((b) => b.categoria === "pendiente" && !b.hecho).length;
  const esMando = auth.puede(usuario, "panel.ver");
  const ir = (tab: Seccion) => fijar({ tab }, { limpiar: true });
  const botonPanel = (
    <Button
      variant={activa === "panel" ? "default" : esMando ? "outline" : "ghost"}
      aria-current={activa === "panel" ? "page" : undefined}
      className="h-auto min-h-12 w-full py-2 whitespace-normal sm:w-auto"
      onClick={() => ir("panel")}
    >
      <Users aria-hidden />
      {esMando ? `Revisar lo de mi equipo${porRevisar ? ` (${porRevisar})` : ""}` : "Probar el panel de responsable"}
    </Button>
  );

  return (
    <>
      <Titulo texto="Gestiones" ayuda="¿Qué necesitas hacer?" />
      <Pestanas
        etiqueta="Secciones de gestiones"
        activa={activa as Exclude<Seccion, "panel">}
        onCambiar={ir}
        opciones={[
          { id: "bandeja", texto: "Mis pendientes", contador: mios.filter(esPendiente).length },
          { id: "solicitudes", texto: "Permisos y solicitudes" },
          { id: "comisiones", texto: "Comisiones y dietas" },
          { id: "calendario", texto: "Calendario" },
        ]}
      />
      {/* El mando ve el acceso arriba; el resto, al final, sin estorbar. */}
      {esMando && botonPanel}
      <div className="max-w-3xl">
        {activa === "bandeja" && <Bandeja />}
        {activa === "solicitudes" && <ListaTramites key="s" clase="solicitud" />}
        {activa === "comisiones" && <ListaTramites key="k" clase="comision" />}
        {activa === "calendario" && <Calendario />}
        {activa === "panel" && <PanelResponsable />}
      </div>
      {!esMando && activa !== "panel" && botonPanel}
    </>
  );
}
