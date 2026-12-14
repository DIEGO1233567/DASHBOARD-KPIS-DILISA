import * as XLSX from 'xlsx';
import { RegistroControl } from '../types';

export function exportToExcel(data: RegistroControl[], fileName: string = 'Tableros_Contraloria_88_Filas.xlsx') {
  // Map clean Spanish headers
  const exportData = data.map((item, index) => ({
    'No.': item.id || index + 1,
    'Código': item.codigo,
    'Periodo': item.periodo,
    'Área Responsable': item.areaResponsable,
    'Contralor Responsable': item.contralorResponsable,
    'KPI Global': item.kpiGlobal ?? 3.0,
    'Sociedad (Concatenado)': item.sociedad || item.concatenado || 'N/A',
    'Tipo de Revisión': item.tipoRevision,
    'Título / Descripción': item.titulo,
    'Estatus': item.estatus,
    'Nivel de Riesgo': item.nivelRiesgo,
    '% de Avance': `${item.porcentajeAvance}%`,
    'Impacto Financiero (MXN)': item.impactoFinanciero,
    'Días Abierto': item.diasAbierto,
    'Fecha Compromiso': item.fechaCompromiso,
    'Sede / Unidad': item.sedeOUnidad || 'N/A',
    'Observaciones': item.observaciones,
  }));

  const worksheet = XLSX.utils.json_to_sheet(exportData);

  // Set column widths
  const colWidths = [
    { wch: 6 },  // No.
    { wch: 14 }, // Código
    { wch: 12 }, // Periodo
    { wch: 28 }, // Área Responsable
    { wch: 26 }, // Contralor Responsable
    { wch: 32 }, // Sociedad (Concatenado)
    { wch: 22 }, // Tipo de Revisión
    { wch: 45 }, // Título
    { wch: 14 }, // Estatus
    { wch: 14 }, // Nivel de Riesgo
    { wch: 12 }, // % Avance
    { wch: 22 }, // Impacto Financiero
    { wch: 14 }, // Días Abierto
    { wch: 16 }, // Fecha Compromiso
    { wch: 24 }, // Sede / Unidad
    { wch: 45 }, // Observaciones
  ];
  worksheet['!cols'] = colWidths;

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Base_Contraloria');

  XLSX.writeFile(workbook, fileName);
}

export function parseExcelFile(file: File): Promise<RegistroControl[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const buffer = e.target?.result;
        if (!buffer) {
          throw new Error('Archivo vacío o no legible');
        }

        const workbook = XLSX.read(buffer, { type: 'binary' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const rawJson: Record<string, unknown>[] = XLSX.utils.sheet_to_json(worksheet);

        if (!rawJson || rawJson.length === 0) {
          throw new Error('La hoja de cálculo está vacía');
        }

        // Map columns intelligently
        const parsed: RegistroControl[] = rawJson.map((row, idx) => {
          // Helper to find value by various keys
          const getValue = (keys: string[]): unknown => {
            for (const key of keys) {
              for (const [k, v] of Object.entries(row)) {
                if (k.toLowerCase().trim() === key.toLowerCase().trim()) {
                  return v;
                }
              }
            }
            return undefined;
          };

          const rawId = getValue(['no.', 'no', 'id', 'número', 'numero']);
          const rawCodigo = getValue(['código', 'codigo', 'clave', 'code', 'folio']);
          const rawPeriodo = getValue(['periodo', 'period', 'trimestre', 'mes', 'año', 'ano']);
          const rawArea = getValue(['área responsable', 'area responsable', 'área', 'area', 'departamento', 'department']);
          const rawContralor = getValue(['contralor responsable', 'contralor', 'auditor', 'auditor responsable', 'supervisor', 'controller']);
          const rawSociedad = getValue([
            'concatenado', 
            'concatenado sociedad', 
            'concatenado de sociedad',
            'sociedad', 
            'sociedades', 
            'sociedad concatenada', 
            'concatenada', 
            'concatenar', 
            'clave sociedad', 
            'sociedad / concatenado',
            'razón social',
            'razon social'
          ]);
          const rawTipo = getValue(['tipo de revisión', 'tipo de revision', 'tipo', 'categoría', 'categoria', 'rubro']);
          const rawTitulo = getValue(['título / descripción', 'título', 'titulo', 'descripción', 'descripcion', 'hallazgo', 'tema', 'title']);
          const rawEstatus = getValue(['estatus', 'estado', 'status']);
          const rawRiesgo = getValue(['nivel de riesgo', 'riesgo', 'severidad', 'prioridad', 'risk']);
          const rawAvance = getValue(['% de avance', '% avance', 'avance', 'porcentaje', 'cumplimiento']);
          const rawImpacto = getValue(['impacto financiero (mxn)', 'impacto financiero', 'impacto', 'monto', 'importe', 'costo']);
          const rawDias = getValue(['días abierto', 'dias abierto', 'días', 'dias', 'antigüedad', 'antiguedad']);
          const rawFecha = getValue(['fecha compromiso', 'fecha', 'vencimiento', 'fecha límite']);
          const rawObs = getValue(['observaciones', 'comentarios', 'detalle', 'notas', 'plan de acción']);
          const rawSede = getValue(['sede / unidad', 'sede', 'unidad', 'sucursal', 'tienda', 'ubicación', 'ubicacion']);
          const rawKpi = getValue(['kpi global', 'kpi_global', 'kpiglobal', 'kpi', 'kpi general']);

          let kpiNum = 3.0;
          if (typeof rawKpi === 'number') {
            kpiNum = rawKpi;
          } else if (typeof rawKpi === 'string' && rawKpi.trim()) {
            const parsedKpi = parseFloat(rawKpi.replace(',', '.'));
            if (!isNaN(parsedKpi)) kpiNum = parsedKpi;
          } else {
            const areaLower = String(rawArea || '').toLowerCase();
            const contralorLower = String(rawContralor || '').toLowerCase();
            if (areaLower.includes('boutique') || contralorLower.includes('elena ortiz')) {
              kpiNum = 1.2;
            } else {
              kpiNum = 3.0;
            }
          }

          let estatusNormalizado: RegistroControl['estatus'] = 'En Proceso';
          const estatusStr = String(rawEstatus || '').toLowerCase();
          if (estatusStr.includes('solv') || estatusStr.includes('cerr') || estatusStr.includes('cumpl')) {
            estatusNormalizado = 'Solventado';
          } else if (estatusStr.includes('rev') || estatusStr.includes('valid')) {
            estatusNormalizado = 'En Revisión';
          } else if (estatusStr.includes('pend') || estatusStr.includes('abiert')) {
            estatusNormalizado = 'Pendiente';
          } else {
            estatusNormalizado = 'En Proceso';
          }

          let riesgoNormalizado: RegistroControl['nivelRiesgo'] = 'Medio';
          const riesgoStr = String(rawRiesgo || '').toLowerCase();
          if (riesgoStr.includes('crít') || riesgoStr.includes('crit')) {
            riesgoNormalizado = 'Crítico';
          } else if (riesgoStr.includes('alt')) {
            riesgoNormalizado = 'Alto';
          } else if (riesgoStr.includes('baj')) {
            riesgoNormalizado = 'Bajo';
          } else {
            riesgoNormalizado = 'Medio';
          }

          let avanceNum = 50;
          if (typeof rawAvance === 'number') {
            avanceNum = rawAvance <= 1 ? Math.round(rawAvance * 100) : Math.round(rawAvance);
          } else if (typeof rawAvance === 'string') {
            const parsedAvance = parseFloat(rawAvance.replace('%', '').trim());
            if (!isNaN(parsedAvance)) {
              avanceNum = parsedAvance <= 1 && rawAvance.includes('.') && !rawAvance.includes('%') ? Math.round(parsedAvance * 100) : Math.round(parsedAvance);
            }
          }
          if (estatusNormalizado === 'Solventado') avanceNum = 100;

          let impactoNum = 0;
          if (typeof rawImpacto === 'number') {
            impactoNum = rawImpacto;
          } else if (typeof rawImpacto === 'string') {
            const cleaned = rawImpacto.replace(/[^0-9.-]+/g, '');
            const parsedImp = parseFloat(cleaned);
            if (!isNaN(parsedImp)) impactoNum = parsedImp;
          }

          let diasNum = 20;
          if (typeof rawDias === 'number') diasNum = rawDias;
          else if (typeof rawDias === 'string') {
            const parsedD = parseInt(rawDias, 10);
            if (!isNaN(parsedD)) diasNum = parsedD;
          }

          let cleanArea = String(rawArea || 'General').trim();
          const normArea = cleanArea.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
          if (normArea.includes('suburbia')) {
            cleanArea = 'Contraloría Suburbia';
          } else if (normArea.includes('boutique')) {
            cleanArea = 'Contraloría Boutiques';
          } else if (normArea.includes('inmobiliaria')) {
            cleanArea = 'Contraloría Inmobiliaria';
          } else if (normArea.includes('operativa')) {
            cleanArea = 'Contraloría Operativa';
          } else if (normArea.includes('servicio')) {
            cleanArea = 'Contraloría Servicios';
          }

          return {
            id: typeof rawId === 'number' ? rawId : idx + 1,
            codigo: String(rawCodigo || `REV-${idx + 1}`),
            periodo: String(rawPeriodo || 'General'),
            areaResponsable: cleanArea,
            contralorResponsable: String(rawContralor || 'Sin Asignar'),
            kpiGlobal: kpiNum,
            sociedad: String(rawSociedad || rawSede || `Sociedad ${idx + 1}`),
            concatenado: String(rawSociedad || rawSede || `Sociedad ${idx + 1}`),
            tipoRevision: String(rawTipo || 'Revisión General'),
            titulo: String(rawTitulo || `Revisión de Control #${idx + 1}`),
            estatus: estatusNormalizado,
            nivelRiesgo: riesgoNormalizado,
            porcentajeAvance: Math.min(100, Math.max(0, avanceNum)),
            impactoFinanciero: impactoNum,
            diasAbierto: diasNum,
            fechaCompromiso: String(rawFecha || '2025-06-30'),
            observaciones: String(rawObs || 'Sin observaciones registradas.'),
            sedeOUnidad: String(rawSede || 'Sede Principal')
          };
        });

        resolve(parsed);
      } catch (err) {
        reject(err);
      }
    };

    reader.onerror = (err) => reject(err);
    reader.readAsBinaryString(file);
  });
}
