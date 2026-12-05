"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ArrowLeft, Bot, ChevronRight, Search } from "lucide-react";
import { useSesion } from "@/components/store/app-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tarjeta, Vacio } from "@/components/comunes/basicos";
import { GUIAS, interpretar, revisarIncompletas, type IdGuia } from "@/lib/asistente";
import { buscarDocumentos } from "@/lib/busqueda";

type Paso = "menu" | "incompletas" | "documentos" | IdGuia;

export function AsistenteGuiado() {
  const { datos, usuario } = useSesion();
  const [paso, setPaso] = useState<Paso>("menu");
  const [pregunta, setPregunta] = useState("");
  const [sinRespuesta, setSinRespuesta] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const incompletas = revisarIncompletas(datos, usuario.id);
  const propios = datos.documentos.filter((d) => d.userId === usuario.id);
  const encontrados = buscarDocumentos(propios, busqueda).slice(0, 8);
  const guia = GUIAS.find((g) => g.id === paso);

  function preguntar(e: FormEvent) {
    e.preventDefault();
    const r = interpretar(pregunta);
    setSinRespuesta(!r);
    if (!r) return;
    if (r.tipo === "documentos") {
      setBusqueda(r.consulta);
      setPaso("documentos");
    } else setPaso(r.tipo);
    setPregunta("");
  }

  return (
    <Tarjeta titulo="Te ayudo paso a paso">
      <p className="flex gap-3 rounded-xl bg-accent p-3">
        <Bot className="size-6 shrink-0 text-primary" aria-hidden />
        <span>
          Hola, {usuario.nombre}. Soy un asistente <strong>simulado</strong> (sigue reglas fijas, sin inteligencia artificial externa).
          {paso === "menu" ? " ¿Qué necesitas hacer hoy?" : ""}
        </span>
      </p>

      {paso !== "menu" && (
        <Button variant="ghost" className="justify-self-start self-start" onClick={() => setPaso("menu")}><ArrowLeft aria-hidden /> Volver al menú</Button>
      )}

      {paso === "menu" && (
        <>
          <ul className="grid gap-2">
            {[
              { id: "incompletas" as const, texto: `Revisar si me faltan datos (${incompletas.length})` },
              ...GUIAS.map((g) => ({ id: g.id, texto: g.pregunta })),
              { id: "documentos" as const, texto: "Encontrar un documento" },
            ].map((o) => (
              <li key={o.id}>
                <Button variant="outline" size="lg" className="h-auto w-full justify-between py-3 text-left whitespace-normal" onClick={() => setPaso(o.id)}>
                  {o.texto} <ChevronRight aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
          <form onSubmit={preguntar} className="flex gap-2">
            <Input aria-label="Escribe lo que necesitas" placeholder="O escríbelo: «quiero vacaciones»" value={pregunta} onChange={(e) => { setPregunta(e.target.value); setSinRespuesta(false); }} />
            <Button type="submit" size="icon" className="size-12" aria-label="Preguntar"><Search /></Button>
          </form>
          {sinRespuesta && <p role="status" className="text-aviso">No lo he entendido. Prueba con «vacaciones», «dietas», «fichaje», «justificante» o elige una opción.</p>}
        </>
      )}

      {guia && (
        <>
          <h3 className="text-lg font-semibold">{guia.pregunta}</h3>
          <ol className="grid gap-2">
            {guia.pasos.map((p, i) => (
              <li key={p} className="flex gap-3">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{i + 1}</span>
                <span>{p}</span>
              </li>
            ))}
          </ol>
          <p className="rounded-lg bg-secondary p-3"><strong>Plantilla recomendada:</strong> {guia.recomendacion}</p>
          {guia.acciones.map((a, i) => (
            <Button key={a.href} asChild size="lg" variant={i ? "outline" : "default"}><Link href={a.href}>{a.texto}</Link></Button>
          ))}
        </>
      )}

      {paso === "incompletas" && (
        incompletas.length === 0 ? (
          <Vacio texto="No veo solicitudes ni comisiones a medias. ¡Bien!" />
        ) : (
          <ul className="grid gap-3" data-testid="incompletas">
            {incompletas.map((i) => (
              <li key={i.id} className="grid gap-2 rounded-xl border p-3">
                <p className="font-semibold">{i.titulo}</p>
                {i.problemas.length ? (
                  <ul className="list-inside list-disc text-aviso">{i.problemas.map((p) => <li key={p}>{p}</li>)}</ul>
                ) : (
                  <p className="text-exito">Está completa: solo falta enviarla.</p>
                )}
                <Button asChild><Link href={i.href}>{i.problemas.length ? "Completar ahora" : "Revisar y enviar"}</Link></Button>
              </li>
            ))}
          </ul>
        )
      )}

      {paso === "documentos" && (
        <>
          <Input type="search" aria-label="Buscar documento" placeholder="Nombre, tipo o etiqueta" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
          {encontrados.length === 0 ? (
            <Vacio texto="No encuentro documentos así."><Button asChild variant="outline"><Link href="/documentos?accion=subir">Escanear o subir uno</Link></Button></Vacio>
          ) : (
            <ul className="grid gap-2">
              {encontrados.map((d) => (
                <li key={d.id}>
                  <Button asChild variant="outline" className="h-auto w-full justify-start py-3 text-left break-all whitespace-normal">
                    <Link href={`/documentos?ver=${d.id}`}>{d.nombre}</Link>
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Tarjeta>
  );
}
