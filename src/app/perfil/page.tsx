import type { Metadata } from "next";
import { PantallaPerfil } from "@/components/perfil/pantalla-perfil";

export const metadata: Metadata = { title: "Perfil" };

export default function Pagina() {
  return <PantallaPerfil />;
}
