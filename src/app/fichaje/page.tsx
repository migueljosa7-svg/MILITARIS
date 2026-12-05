import type { Metadata } from "next";
import { PantallaFichaje } from "@/components/fichaje/pantalla-fichaje";

export const metadata: Metadata = { title: "Fichaje" };

export default function Pagina() {
  return <PantallaFichaje />;
}
