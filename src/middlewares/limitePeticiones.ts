// Límite de peticiones por persona, para evitar abusos (por ejemplo, un script que llame sin parar).
//
// Es una ventana fija: se cuenta desde la primera petición; al pasar la ventana, vuelve a cero.
// Se cuenta por uid (no por IP: detrás del proxy de Render muchas personas pueden compartir la IP).
// Todo vive en memoria; se pierde si el servicio se reinicia.

export const MAXIMO_PETICIONES = 120; // por persona, en cada ventana
export const VENTANA_PETICIONES_MS = 60_000;
const CONTEOS_ANTES_DE_LIMPIAR = 5_000;

const conteos = new Map<string, { inicio: number; cuenta: number }>();

// Cuenta una petición. Si la persona ya pasó el máximo, dice cuántos segundos faltan para que pueda seguir.
export function contarPeticion(uid: string, ahora = Date.now()): { permitida: boolean; segundosParaReintentar: number } {
  if (conteos.size > CONTEOS_ANTES_DE_LIMPIAR) {
    for (const [clave, conteo] of conteos) {
      if (ahora - conteo.inicio >= VENTANA_PETICIONES_MS) conteos.delete(clave);
    }
  }

  const conteo = conteos.get(uid);
  if (!conteo || ahora - conteo.inicio >= VENTANA_PETICIONES_MS) {
    conteos.set(uid, { inicio: ahora, cuenta: 1 });
    return { permitida: true, segundosParaReintentar: 0 };
  }

  conteo.cuenta += 1;
  if (conteo.cuenta <= MAXIMO_PETICIONES) return { permitida: true, segundosParaReintentar: 0 };
  return { permitida: false, segundosParaReintentar: Math.ceil((conteo.inicio + VENTANA_PETICIONES_MS - ahora) / 1000) };
}
