"use client";

import Link from "next/link";
import { useState } from "react";
import { Camera, Clock, FilePlus2, Mail, Repeat, Search } from "lucide-react";
import { useSesion } from "@/components/store/app-store";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Tarjeta, Vacio } from "@/components/comunes/basicos";
import { TarjetaJornada } from "@/components/fichaje/tarjeta-jornada";
import { ElementoLista } from "@/components/gestiones/bandeja";
import { DialogoPerfiles } from "@/components/layout/selector-perfil";
import { BotonInstalar } from "@/components/perfil/gestor-pwa";
import { ROLES } from "@/data/catalogos";
import { USUARIOS } from "@/data/usuarios";
import { bandejaDe, esPendiente } from "@/lib/acciones";

const ACCIONES = [
  { href: "/fichaje", texto: "Fichar", Icono: Clock },
  { href: "/gestiones?tab=solicitudes&nueva=1", texto: "Solicitar", Icono: FilePlus2 },
  { href: "/documentos?accion=subir", texto: "Escanear / Subir doc", Icono: Camera },
  { href: "/perfil?tab=comunicaciones&nueva=1", texto: "Enviar aviso / correo", Icono: Mail },
  { href: "/perfil?tab=asistente", texto: "Consultar", Icono: Search },
];

export function PantallaInicio() {
  const { datos, usuario, cambiarAjustes, avisar } = useSesion();
  const [perfiles, setPerfiles] = useState(false);
  const elementos = bandejaDe(datos, usuario.id);
  const pendientes = elementos.filter(esPendiente);
  const notificaciones = elementos.filter((b) => b.categoria === "notificacion").sort((a, b) => Number(a.leido) - Number(b.leido));

  return (
    <>
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Hola, {usuario.nombre}</h1>
        <p className="text-muted-foreground">{usuario.empleo} · {ROLES[usuario.rol]}</p>
      </div>

      <div className="flex gap-2">
        <NativeSelect
          aria-label="Selector rápido de usuario demo"
          className="bg-card"
          value={usuario.id}
          onChange={(e) => {
            cambiarAjustes({ usuarioActivoId: e.target.value });
            avisar("Perfil demo cambiado");
          }}
        >
          {USUARIOS.map((u) => <NativeSelectOption key={u.id} value={u.id}>{u.nombre} · {ROLES[u.rol]}</NativeSelectOption>)}
        </NativeSelect>
        <Button variant="outline" className="h-12 shrink-0 bg-card" onClick={() => setPerfiles(true)}>
          <Repeat aria-hidden />
          <span className="sr-only sm:not-sr-only">Cambiar perfil / Demo</span>
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <div className="grid gap-4">
          <TarjetaJornada />
          <section aria-label="Acciones rápidas">
            <h2 className="mb-2 text-lg font-semibold">Acciones rápidas</h2>
            <ul className="grid grid-cols-6 gap-2">
              {ACCIONES.map(({ href, texto, Icono }, i) => (
                <li key={texto} className={i < 3 ? "col-span-2" : "col-span-3"}>
                  <Link href={href} className="flex h-full min-h-24 flex-col items-center justify-center gap-2 rounded-xl border bg-card p-2 text-center text-sm font-semibold shadow-sm hover:bg-accent active:scale-[0.98]">
                    <Icono className="size-7 text-primary" aria-hidden />
                    {texto}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          <BotonInstalar />
        </div>

        <div className="grid gap-4">
          <Tarjeta titulo={`Pendientes (${pendientes.length})`} accion={<Button asChild variant="link"><Link href="/gestiones?tab=bandeja">Ver bandeja</Link></Button>}>
            {pendientes.length === 0 ? (
              <Vacio texto="¡Todo al día!" />
            ) : (
              <ul className="grid gap-2">{pendientes.slice(0, 3).map((b) => <ElementoLista key={b.id} item={b} acciones={false} />)}</ul>
            )}
          </Tarjeta>
          <Tarjeta titulo="Notificaciones recientes" accion={<Button asChild variant="link"><Link href="/gestiones?tab=bandeja&filtro=notificacion">Ver todas</Link></Button>}>
            {notificaciones.length === 0 ? (
              <Vacio texto="Sin notificaciones." />
            ) : (
              <ul className="grid gap-2">{notificaciones.slice(0, 3).map((b) => <ElementoLista key={b.id} item={b} acciones={false} />)}</ul>
            )}
          </Tarjeta>
        </div>
      </div>

      {perfiles && <DialogoPerfiles onCerrar={() => setPerfiles(false)} />}
    </>
  );
}
