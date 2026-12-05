import type { Metadata } from "next";
import { PantallaGestiones } from "@/components/gestiones/pantalla-gestiones";

export const metadata: Metadata = { title: "Gestiones" };

export default function Pagina() {
  return <PantallaGestiones />;
}
