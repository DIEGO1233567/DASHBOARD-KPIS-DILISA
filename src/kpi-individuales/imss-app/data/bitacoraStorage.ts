export interface BitacoraEntry {
  id: string;
  soc: number;
  period: string;
  fecha: string;
  contralor: string;
  categoria?: string;
  explicacion: string;
  folioSoporte?: string;
}

const STORAGE_KEY = 'imss_bitacora_justificaciones_v1';

const INITIAL_SEED: BitacoraEntry[] = [
  {
    id: 'seed-100',
    soc: 100,
    period: 'b4',
    fecha: '24/10/2026, 11:30 hrs',
    contralor: 'Gerardo Garcia',
    categoria: 'Ajuste de cálculo IMSS / SUA',
    explicacion: 'Diferencia menor de $110.72 conciliada satisfactoriamente con la cédula del SUA. Corresponde a ajuste en factor de integración por aniversario de colaboradores.',
    folioSoporte: 'EXP-100-SUA-2026-B4',
  },
];

export function getStoredBitacora(): BitacoraEntry[] {
  if (typeof window === 'undefined') return INITIAL_SEED;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_SEED));
      return INITIAL_SEED;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : INITIAL_SEED;
  } catch (err) {
    console.error('Error loading bitácora from localStorage', err);
    return INITIAL_SEED;
  }
}

export function saveBitacoraToStorage(entries: BitacoraEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch (err) {
    console.error('Error saving bitácora to localStorage', err);
  }
}

export function addBitacoraEntry(
  entryData: Omit<BitacoraEntry, 'id' | 'fecha'>
): BitacoraEntry {
  const current = getStoredBitacora();
  const now = new Date();
  const formattedDate = `${now.toLocaleDateString('es-MX', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })}, ${now.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })} hrs`;

  const newEntry: BitacoraEntry = {
    ...entryData,
    id: `bit-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
    fecha: formattedDate,
  };

  const updated = [newEntry, ...current];
  saveBitacoraToStorage(updated);
  return newEntry;
}

export function removeBitacoraEntry(id: string): BitacoraEntry[] {
  const current = getStoredBitacora();
  const updated = current.filter((e) => e.id !== id);
  saveBitacoraToStorage(updated);
  return updated;
}
