"use client";

import Link from "next/link";
import { useState } from "react";
import { ALargeSmall, Camera, Clock, FilePlus2, HelpCircle, Inbox, Repeat, Users } from "lucide-react";
import { useSesion } from "@/components/store/app-store";
import { Button } from "@/components/ui/button";
import { Tarjeta, Vacio } from "@/components/comunes/basicos";
import { TarjetaJornada } from "@/components/fichaje/tarjeta-jornada";
import { ElementoLista } from "@/components/gestiones/bandeja";
import { DialogoPerfiles } from "@/components/layout/selector-perfil";
import { BotonInstalar } from "@/components/perfil/gestor-pwa";
import { bandejaDe, esEnEspera, esPendiente } from "@/lib/acciones";
import { auth } from "@/lib/adapters";

export function PantallaInicio() {
  const { datos, usuario } = useSesion();
  const [perfiles, setPerfiles] = useState(false);
  const elementos = bandejaDe(datos, usuario.id);
  const pendientes = elementos.filter(esPendiente);
  const porRevisar = auth.puede(usuario, "panel.ver") ? pendientes.filter((b) => b.categoria === "pendiente") : [];
  const propios = pendientes.filter((b) => !porRevisar.includes(b));
  const esperando = elementos.filter(esEnEspera).length;
  const avisosNuevos = elementos.filter((b) => b.categoria === "notificacion" && !b.leido);

  const acciones = [
    { href: "/fichaje", texto: "Fichar", ayuda: "Mis horas", Icono: Clock },
    { href: "/gestiones?tab=solicitudes&nueva=1", texto: "Pedir permiso", ayuda: "O vacaciones", Icono: FilePlus2 },
    { href: "/documentos?accion=subir", texto: "Subir documento", ayuda: "Foto o archivo", Icono: Camera },
    { href: "/gestiones?tab=bandeja", texto: "Mis pendientes", ayuda: pendientes.length ? `Tienes ${pendientes.length}` : "Todo al día", Icono: Inbox },
  ];

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight">Hola, {usuario.nombre}</h1>
        <Button variant="outline" className="bg-card" onClick={() => setPerfiles(true)}>
          <Repeat aria-hidden /> Cambiar perfil / Demo
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <div className="grid gap-6">
          <TarjetaJornada />
          {porRevisar.length > 0 && (
            <Button asChild size="lg" className="h-auto min-h-16 py-3 text-lg whitespace-normal">
              <Link href="/gestiones?tab=panel">
                <Users aria-hidden /> Tu equipo espera respuesta: revisar {porRevisar.length}
              </Link>
            </Button>
          )}
          <section aria-label="Acciones rápidas">
            <h2 className="mb-3 text-xl font-bold">¿Qué necesitas hacer?</h2>
            <ul className="grid grid-cols-2 gap-3">
              {acciones.map(({ href, texto, ayuda, Icono }) => (
                <li key={texto}>
                  <Link href={href} className="flex h-full min-h-32 flex-col items-center justify-center gap-1 rounded-2xl border-2 bg-card p-2 text-center shadow-sm hover:bg-accent active:scale-[0.98]">
                    <Icono className="size-10 text-primary" aria-hidden />
                    <span className="text-lg leading-tight font-bold">{texto}</span>
                    <span className="text-sm text-muted-foreground">{ayuda}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="grid gap-6">
          <section aria-label="Mis cosas" className="grid gap-3">
            <h2 className="text-xl font-bold">Mis cosas</h2>
            {avisosNuevos.length > 0 && (
              <Tarjeta titulo="Novedades">
                <ul className="grid gap-3">{avisosNuevos.slice(0, 2).map((b) => <ElementoLista key={b.id} item={b} simple />)}</ul>
                <Button asChild variant="outline">
                  <Link href="/gestiones?tab=bandeja&filtro=notificacion">Ver mis avisos ({avisosNuevos.length})</Link>
                </Button>
              </Tarjeta>
            )}
            <Tarjeta titulo="Te queda por hacer">
              {propios.length === 0 ? (
                <Vacio texto={porRevisar.length ? "Nada tuyo pendiente. Solo revisar a tu equipo." : "Nada pendiente. ¡Todo al día!"} />
              ) : (
                <>
                  <ul className="grid gap-3">{propios.slice(0, 2).map((b) => <ElementoLista key={b.id} item={b} simple />)}</ul>
                  {propios.length > 2 && (
                    <Button asChild variant="outline"><Link href="/gestiones?tab=bandeja">Ver los {propios.length}</Link></Button>
                  )}
                </>
              )}
              {esperando > 0 && (
                <Button asChild variant="ghost" className="h-auto min-h-12 py-2 whitespace-normal">
                  <Link href="/gestiones?tab=bandeja">Esperando respuesta: {esperando}</Link>
                </Button>
              )}
            </Tarjeta>
          </section>
          <section aria-label="Ayuda" className="grid gap-3">
            <h2 className="text-xl font-bold">Ayuda</h2>
            <Button asChild variant="outline" size="lg" className="h-auto min-h-14 bg-card py-3 whitespace-normal">
              <Link href="/perfil?tab=asistente"><HelpCircle aria-hidden /> Necesito ayuda o enviar un aviso</Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="h-auto min-h-14 bg-card py-3 whitespace-normal">
              <Link href="/perfil?tab=ajustes"><ALargeSmall aria-hidden /> Ver la letra más grande</Link>
            </Button>
            <BotonInstalar />
          </section>
        </div>
      </div>

      {perfiles && <DialogoPerfiles onCerrar={() => setPerfiles(false)} />}
    </>
  );
}
