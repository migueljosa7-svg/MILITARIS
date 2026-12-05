import type { Metadata } from "next";
import { PantallaDocumentos } from "@/components/documentos/pantalla-documentos";

export const metadata: Metadata = { title: "Documentos" };

export default function Pagina() {
  return <PantallaDocumentos />;
}
