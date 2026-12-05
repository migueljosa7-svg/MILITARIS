"use client";

import { useSesion } from "@/components/store/app-store";
import { Pestanas, Titulo } from "@/components/comunes/basicos";
import { useParametros } from "@/components/comunes/hooks";
import { bandejaDe, esPendiente } from "@/lib/acciones";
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
  const porRevisar = bandejaDe(datos, usuario.id).filter((b) => b.categoria === "pendiente" && !b.hecho).length;

  return (
    <>
      <Titulo texto="Gestiones" ayuda="Pide, sigue y resuelve." />
      <Pestanas
        etiqueta="Secciones de gestiones"
        activa={activa}
        onCambiar={(tab) => fijar({ tab }, { limpiar: true })}
        opciones={[
          { id: "bandeja", texto: "Bandeja", contador: bandejaDe(datos, usuario.id).filter(esPendiente).length },
          { id: "solicitudes", texto: "Solicitudes" },
          { id: "comisiones", texto: "Comisiones y dietas" },
          { id: "calendario", texto: "Calendario" },
          { id: "panel", texto: "Panel responsable", contador: usuario.rol === "mando" ? porRevisar : 0 },
        ]}
      />
      <div className="max-w-3xl">
        {activa === "bandeja" && <Bandeja />}
        {activa === "solicitudes" && <ListaTramites key="s" clase="solicitud" />}
        {activa === "comisiones" && <ListaTramites key="k" clase="comision" />}
        {activa === "calendario" && <Calendario />}
        {activa === "panel" && <PanelResponsable />}
      </div>
    </>
  );
}
