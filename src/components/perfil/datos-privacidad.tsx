"use client";

import { useRef, useState } from "react";
import { Download, RotateCcw, Upload } from "lucide-react";
import { useSesion } from "@/components/store/app-store";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { BotonConfirmar, Modal, Tarjeta } from "@/components/comunes/basicos";
import { descargar } from "@/lib/archivos";
import { almacen } from "@/lib/adapters";
import { TAMANO_MAXIMO_COPIA } from "@/lib/copia";
import { aISODia } from "@/lib/fechas";

export function DatosPrivacidad() {
  const { ajustes, cambiarAjustes, restablecer, exportar, importar, avisar, modo } = useSesion();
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
      <Tarjeta titulo="Aviso de privacidad (demo)">
        <ul className="list-inside list-disc space-y-1 rounded-xl bg-aviso-fondo p-3 text-aviso">
          <li>Entorno de <strong>demostración</strong>: personas, unidades y datos son ficticios.</li>
          <li>No hay conexión con SIDAE, REPEMI, DIAPER, SIMENDEF, MENSADEF ni ningún sistema oficial.</li>
          <li>No se pide ni se guarda tu ubicación GPS.</li>
          <li>Todo se guarda sin cifrar en este navegador {modo === "memoria" ? "(ahora mismo solo en memoria)" : "(IndexedDB)"}. No hay servidor ni seguridad real: no introduzcas información real.</li>
        </ul>
        <label className="flex min-h-14 items-center justify-between gap-3 rounded-xl border p-3">
          <span>
            <span className="block font-semibold">Ubicación simulada (opcional)</span>
            <span className="block text-sm text-muted-foreground">Añade a los nuevos fichajes un texto inventado. Nunca usa el GPS.</span>
          </span>
          <Switch checked={ajustes.ubicacionSimulada} onCheckedChange={(v) => cambiarAjustes({ ubicacionSimulada: v })} aria-label="Ubicación simulada" />
        </label>
      </Tarjeta>

      <Tarjeta titulo="Mis datos de demostración">
        <Button
          size="lg"
          onClick={() => {
            descargar(`militaris-demo-${aISODia(new Date())}.json`, new Blob([exportar()], { type: "application/json" }));
            avisar({ titulo: "Copia descargada", detalle: "Guárdala si quieres recuperar la demo más tarde." });
          }}
        >
          <Download aria-hidden /> Exportar JSON
        </Button>
        <Button size="lg" variant="outline" onClick={() => entrada.current?.click()}>
          <Upload aria-hidden /> Importar JSON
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
        <BotonConfirmar className="h-13" confirmar="Pulsa otra vez: se pierden tus cambios" onConfirmar={() => void restablecer()}>
          <RotateCcw aria-hidden /> Restablecer datos demo
        </BotonConfirmar>
      </Tarjeta>

      {copia && (
        <Modal titulo="¿Importar esta copia?" descripcion={`«${copia.nombre}» sustituirá todos los datos actuales de la demo.`} onCerrar={() => setCopia(null)}>
          <Button
            size="lg"
            onClick={async () => {
              try {
                await importar(copia.texto);
                avisar({ titulo: "Copia importada", detalle: "Ya estás viendo los datos de la copia." });
              } catch (error) {
                avisar(error instanceof Error ? error.message : "No se pudo importar.", "error");
              }
              setCopia(null);
            }}
          >
            Sí, importar
          </Button>
          <Button size="lg" variant="outline" onClick={() => setCopia(null)}>Cancelar</Button>
        </Modal>
      )}
    </>
  );
}
