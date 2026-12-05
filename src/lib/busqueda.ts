import type { Documento } from "@/types";
import { TIPOS_DOCUMENTO } from "@/data/catalogos";

/** Minúsculas y sin tildes, para que «incidencia» encuentre «Incidéncia». */
export const normalizar = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export function buscarDocumentos(docs: Documento[], consulta: string): Documento[] {
  const palabras = normalizar(consulta).split(/\s+/).filter(Boolean);
  if (!palabras.length) return docs;
  return docs.filter((d) => {
    const texto = normalizar(`${d.nombre} ${d.etiquetas.join(" ")} ${TIPOS_DOCUMENTO[d.tipo]}`);
    return palabras.every((p) => texto.includes(p));
  });
}
