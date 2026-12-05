"use client";

import { useRef, useState } from "react";
import { Download, RotateCcw, Upload } from "lucide-react";
import { useSesion } from "@/components/store/app-store";
import { Button } from "@/components/ui/button";
import { BotonConfirmar, Modal, Tarjeta } from "@/components/comunes/basicos";
import { descargar } from "@/lib/archivos";
import { almacen } from "@/lib/adapters";
import { TAMANO_MAXIMO_COPIA } from "@/lib/copia";
import { aISODia } from "@/lib/fechas";

export function DatosPrivacidad() {
  const { restablecer, exportar, importar, avisar, modo } = useSesion();
  const entrada = useRef<HTMLInputElement>(null);
  const [copia, setCopia] = useState<{ nombre: string; texto: string } | null>(null);

  async function elegir(archivo: File | undefined) {
    if (!archivo) return;
    try {
      if (archivo.size > TAMANO_MAXIMO_COPIA) throw new Error("El archivo es demasiado grande para la demo.");
      const texto = await archivo.text();
      almacen.comprobarCopia(texto);
      setCopia({ nombre: archivo.name, texto });
    } catch (error) {
      avisar(error instanceof Error ? error.message : "No se pudo leer la copia.", "error");
    }
  }

  return (
    <>
      <Tarjeta titulo="Qué pasa con tus datos">
        <ul className="list-inside list-disc space-y-1 rounded-xl bg-aviso-fondo p-3 text-aviso">
          <li>Esto es una <strong>demostración</strong>: personas, unidades y datos son inventados.</li>
          <li>No hay conexión con SIDAE, REPEMI, DIAPER, SIMENDEF, MENSADEF ni ningún sistema oficial.</li>
          <li>Tu ubicación solo se usa si tú la activas o pulsas el botón.</li>
          <li>Todo se guarda sin cifrar en este móvil {modo === "memoria" ? "(ahora mismo solo hasta cerrar)" : ""}. No escribas información real.</li>
        </ul>
      </Tarjeta>

      <Tarjeta titulo="Copias de seguridad">
        <p className="text-sm text-muted-foreground">La copia es un archivo con todo lo guardado, incluidas las ubicaciones que tengas.</p>
        <Button
          size="lg"
          onClick={() => {
            descargar(`militaris-demo-${aISODia(new Date())}.json`, new Blob([exportar()], { type: "application/json" }));
            avisar({ titulo: "Copia descargada", detalle: "Guárdala si quieres recuperar la demo más tarde." });
          }}
        >
          <Download aria-hidden /> Guardar una copia
        </Button>
        <Button size="lg" variant="outline" onClick={() => entrada.current?.click()}>
          <Upload aria-hidden /> Recuperar una copia
        </Button>
        <input
          ref={entrada}
          type="file"
          accept="application/json,.json"
          hidden
          data-testid="entrada-importar"
          onChange={(e) => {
            void elegir(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <BotonConfirmar className="h-14" pregunta="¿Empezar de cero?" detalle="Se borrará todo lo que has hecho y volverán los datos de ejemplo." si="Sí, empezar de cero" onConfirmar={() => void restablecer()}>
          <RotateCcw aria-hidden /> Empezar de cero
        </BotonConfirmar>
      </Tarjeta>

      {copia && (
        <Modal titulo="¿Recuperar esta copia?" descripcion={`Lo que hay ahora se sustituirá por «${copia.nombre}».`} onCerrar={() => setCopia(null)}>
          <Button
            size="lg"
            onClick={async () => {
              try {
                await importar(copia.texto);
                avisar({ titulo: "Copia recuperada", detalle: "Ya estás viendo lo que había en la copia." });
              } catch (error) {
                avisar(error instanceof Error ? error.message : "No se pudo importar.", "error");
              }
              setCopia(null);
            }}
          >
            Sí, recuperar
          </Button>
          <Button size="lg" variant="outline" onClick={() => setCopia(null)}>Cancelar</Button>
        </Modal>
      )}
    </>
  );
}
