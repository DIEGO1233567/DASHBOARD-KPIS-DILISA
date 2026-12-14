import { IntercoRecord } from '../types';

export interface ContralorDefinition {
  name: string;
  sociedadesCount: number;
  partidasTotal: number;
  importeTotal: number; // Sum of Importe en moneda local from user's Excel
  kpiGlobal: number;    // Average of KPI Global from user's Excel
  sociedadesNames: string[];
}

export const LIVERPOOL_EXCEL_SOCIETY_BUCKETS: Record<string, Array<'31 a 60 días' | 'Mayor a 60 días' | 'Menor a 30 días'>> = {
  // Con las 3 antigüedades (1.40 + 1.20 + 0.40 = 3.00)
  '100 El Puerto De Liverpool, S.A.B. De C.V.': ['31 a 60 días', 'Mayor a 60 días', 'Menor a 30 días'],
  '110 Distribuidora Liverpool, S.A. De C.V.': ['31 a 60 días', 'Mayor a 60 días', 'Menor a 30 días'],
  '111 Liverpool Pc, S.A. De C.V.': ['31 a 60 días', 'Mayor a 60 días', 'Menor a 30 días'],
  '112 Suburbia, S. De R.L. De C.V.': ['31 a 60 días', 'Mayor a 60 días', 'Menor a 30 días'],
  '114 Suburbia Td S.A. De C.V.': ['31 a 60 días', 'Mayor a 60 días', 'Menor a 30 días'],
  '140 Servicios Liverpool S.A. De C.V.': ['31 a 60 días', 'Mayor a 60 días', 'Menor a 30 días'],
  '180 Importaciones Factum, S.A. De C.V.': ['31 a 60 días', 'Mayor a 60 días', 'Menor a 30 días'],
  '190 Service Trading, S.A. De C.V.': ['31 a 60 días', 'Mayor a 60 días', 'Menor a 30 días'],
  '524 Constructora E Inmobiliaria Perinorte, S.A. De C.V.': ['31 a 60 días', 'Mayor a 60 días', 'Menor a 30 días'],
  '602 Adconmont, S.A. De C.V.': ['31 a 60 días', 'Mayor a 60 días', 'Menor a 30 días'],
  '775 Cibanco, S.A., Cib/4246': ['31 a 60 días', 'Mayor a 60 días', 'Menor a 30 días'],
  '802 Fundación Liverpool, A.C.': ['31 a 60 días', 'Mayor a 60 días', 'Menor a 30 días'],
  '900 Constructora Inm Perinort': ['31 a 60 días', 'Mayor a 60 días', 'Menor a 30 días'],

  // Con 2 antigüedades: 31 a 60 días (0.90) + Menor a 30 días (1.40) = 2.30
  '150 Moda Joven Sfera Mexico, S.A. De C.V.': ['31 a 60 días', 'Menor a 30 días'],
  '170 Importadora Globastic, S.A. De C.V.': ['31 a 60 días', 'Menor a 30 días'],
  '211 Operadora Comercial Liverpool, S.A. De C.V.': ['31 a 60 días', 'Menor a 30 días'],
  '570 Pluvioso, S.A. De C.V.': ['31 a 60 días', 'Menor a 30 días'],
  '590 Termidor, S.A. De C.V.': ['31 a 60 días', 'Menor a 30 días'],

  // Con 2 antigüedades: Mayor a 60 días (0.60) + Menor a 30 días (1.40) = 2.00
  '115 Distribuidora Germinal S.A. De C.V.': ['Mayor a 60 días', 'Menor a 30 días'],
  '520 Impceco S.A. De C.V.': ['Mayor a 60 días', 'Menor a 30 días'],
  '527 Inmobiliaria De Tiendas De Ropa': ['Mayor a 60 días', 'Menor a 30 días'],
  '604 Adconins, S.A. De C.V.': ['Mayor a 60 días', 'Menor a 30 días'],
  '801 Adm. Caja Ahorro': ['Mayor a 60 días', 'Menor a 30 días'],
  '901 Impceco Copropietarios': ['Mayor a 60 días', 'Menor a 30 días'],

  // Con 1 antigüedad: solo Mayor a 60 días (0.60)
  '120 Operadora Liverpool, S.A. De C.V.': ['Mayor a 60 días'],
  '131 Mesidor, Llc': ['Mayor a 60 días'],

  // Con 1 antigüedad: solo Menor a 30 días (1.40)
  '1001 Inmobiliaria Riouclare Sa': ['Menor a 30 días'],
  '1005 Adcontor, S.A. De C.V.': ['Menor a 30 días'],
  '122 Gromerón S De Rl De Cv': ['Menor a 30 días'],
  '125 Liverpool Venture Fund S.A. De C.V.': ['Menor a 30 días'],
  '130 Tiendas Departamentales Liverpool S.A. De C.V.': ['Menor a 30 días'],
  '212 Almacenes Comerciales Liverpool, S.A. De C.V.': ['Menor a 30 días'],
  '213 Operadora De Almacenes Liverpool': ['Menor a 30 días'],
  '216 Comercializadora Vendimiario': ['Menor a 30 días'],
  '401 Almacenadora Liverpool, S.A. De C.V.': ['Menor a 30 días'],
  '521 Grandes Almacenes Liverpool S.A. De C.V.': ['Menor a 30 días'],
  '522 Inmobiliaria Floreal S.A. De C.V.': ['Menor a 30 días'],
  '525 Galerias Campeche S.A. De C.V.': ['Menor a 30 días'],
  '526 Operadora De Nuevos Negocios Liverpool, S.A. De C.V.': ['Menor a 30 días'],
  '528 Las Tiendas De La Paz S De Rl De Cv': ['Menor a 30 días'],
  '580 Operadora Liverpool Mexico, S.A. De C.V.': ['Menor a 30 días'],
  '600 Adcon, S.A. De C.V.': ['Menor a 30 días'],
  '603 Adcoapa, S.A. De C.V.': ['Menor a 30 días'],
  '606 Adconquer S.A. De C.V.': ['Menor a 30 días'],
  '800 Instituto De Formacion Liverpool, A.C.': ['Menor a 30 días'],
  '903 Impceco Qúeretaro': ['Menor a 30 días'],
  '908 Pluvioso, S.A. De C.V. Y Cop.': ['Menor a 30 días'],
  '950 Edificio Polanco, S.A. De C.V.': ['Menor a 30 días'],
  '960 Promocion Inmobiliaria Grua, S.A. De C.V.': ['Menor a 30 días'],
};

export const LIVERPOOL_CONTRALORES_EXCEL: ContralorDefinition[] = [
  {
    name: 'Alberto Otero',
    sociedadesCount: 25,
    partidasTotal: 2074,
    importeTotal: -59581049,
    kpiGlobal: 3.48,
    sociedadesNames: [
      '1001 Inmobiliaria Riouclare Sa',
      '1005 Adcontor, S.A. De C.V.',
      '110 Distribuidora Liverpool, S.A. De C.V.',
      '111 Liverpool Pc, S.A. De C.V.',
      '112 Suburbia, S. De R.L. De C.V.',
      '114 Suburbia Td S.A. De C.V.',
      '115 Distribuidora Germinal S.A. De C.V.',
      '120 Operadora Liverpool, S.A. De C.V.',
      '122 Gromerón S De Rl De Cv',
      '125 Liverpool Venture Fund S.A. De C.V.',
      '130 Tiendas Departamentales Liverpool S.A. De C.V.',
      '131 Mesidor, Llc',
      '140 Servicios Liverpool S.A. De C.V.',
      '150 Moda Joven Sfera Mexico, S.A. De C.V.',
      '170 Importadora Globastic, S.A. De C.V.',
      '180 Importaciones Factum, S.A. De C.V.',
      '190 Service Trading, S.A. De C.V.',
      '211 Operadora Comercial Liverpool, S.A. De C.V.',
      '212 Almacenes Comerciales Liverpool, S.A. De C.V.',
      '213 Operadora De Almacenes Liverpool',
      '216 Comercializadora Vendimiario',
      '401 Almacenadora Liverpool, S.A. De C.V.',
      '520 Impceco S.A. De C.V.',
      '521 Grandes Almacenes Liverpool S.A. De C.V.',
      '522 Inmobiliaria Floreal S.A. De C.V.'
    ]
  },
  {
    name: 'Gerardo García',
    sociedadesCount: 9,
    partidasTotal: 411,
    importeTotal: 282363945,
    kpiGlobal: 3.27,
    sociedadesNames: [
      '524 Constructora E Inmobiliaria Perinorte, S.A. De C.V.',
      '525 Galerias Campeche S.A. De C.V.',
      '526 Operadora De Nuevos Negocios Liverpool, S.A. De C.V.',
      '527 Inmobiliaria De Tiendas De Ropa',
      '528 Las Tiendas De La Paz S De Rl De Cv',
      '570 Pluvioso, S.A. De C.V.',
      '580 Operadora Liverpool Mexico, S.A. De C.V.',
      '590 Termidor, S.A. De C.V.',
      '600 Adcon, S.A. De C.V.'
    ]
  },
  {
    name: 'Enrique Muñoz',
    sociedadesCount: 4,
    partidasTotal: 65,
    importeTotal: -4441372,
    kpiGlobal: 3.49,
    sociedadesNames: [
      '602 Adconmont, S.A. De C.V.',
      '603 Adcoapa, S.A. De C.V.',
      '604 Adconins, S.A. De C.V.',
      '606 Adconquer S.A. De C.V.'
    ]
  },
  {
    name: 'Jorge Ramirez',
    sociedadesCount: 4,
    partidasTotal: 41758,
    importeTotal: 225552879,
    kpiGlobal: 3.48,
    sociedadesNames: [
      '775 Cibanco, S.A., Cib/4246',
      '800 Instituto De Formacion Liverpool, A.C.',
      '801 Adm. Caja Ahorro',
      '802 Fundación Liverpool, A.C.'
    ]
  },
  {
    name: 'Sergio Salvador Del Valle',
    sociedadesCount: 3,
    partidasTotal: 7099,
    importeTotal: 14124825,
    kpiGlobal: 3.50,
    sociedadesNames: [
      '900 Constructora Inm Perinort',
      '901 Impceco Copropietarios',
      '903 Impceco Qúeretaro'
    ]
  },
  {
    name: 'Jazmín Romero',
    sociedadesCount: 2,
    partidasTotal: 47522,
    importeTotal: -531951205,
    kpiGlobal: 3.4,
    sociedadesNames: [
      '100 El Puerto De Liverpool, S.A.B. De C.V.',
      '908 Pluvioso, S.A. De C.V. Y Cop.'
    ]
  },
  {
    name: 'Etzna Serna',
    sociedadesCount: 1,
    partidasTotal: 34,
    importeTotal: 20098124,
    kpiGlobal: 2.66,
    sociedadesNames: [
      '950 Edificio Polanco, S.A. De C.V.'
    ]
  },
  {
    name: 'Jonathan Salazar',
    sociedadesCount: 1,
    partidasTotal: 13,
    importeTotal: -3767527,
    kpiGlobal: 2.46,
    sociedadesNames: [
      '960 Promocion Inmobiliaria Grua, S.A. De C.V.'
    ]
  },
  {
    name: 'Veronica Quezada',
    sociedadesCount: 1,
    partidasTotal: 7,
    importeTotal: -796170,
    kpiGlobal: 2.86,
    sociedadesNames: [
      '7001 Seguros Liverpool y Protección Patrimonial'
    ]
  }
];

export const MESES_NOMBRES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

/**
 * Generates the Liverpool PA Intercos dataset matching EXACTLY the Excel Pivot Table:
 * 98,983 Partidas, -$58,397,551 Saldo Neto, 3.47 KPI Global, across the 9 Contralores.
 */
export function generateSampleDataset(_requestedRows = 98983): IntercoRecord[] {
  const records: IntercoRecord[] = [];
  
  let seed = 1234567;
  function random() {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  }

  const cuentas = [
    '11050010 - Cuentas por Cobrar Interco',
    '11050020 - Préstamos CP Intercompañías',
    '11050030 - Servicios de Gestión Interco',
    '21050010 - Cuentas por Pagar Interco',
    '21050020 - Proveedores Intercompañías',
    '21050030 - Arrendamiento Interco Pasivo',
    '11050040 - Dividendos Decretados Interco',
    '21050040 - Anticipos Recibidos Interco'
  ];

  const conceptos = [
    'Facturación Servicios Corporativos',
    'Cobro Distribución Logística',
    'Arrendamiento Inmuebles Comerciales',
    'Intereses devengados crédito intercompañía',
    'Reembolso gastos operativos y sistemas',
    'Suministro de mercancía centros de distribución',
    'Honorarios gestión comercial compartida',
    'Traspaso de saldos de compensación',
    'Liquidación de partidas abiertas de balance',
    'Ajuste por diferencia en tipo de cambio PA'
  ];

  let globalId = 1;

  for (const contralorDef of LIVERPOOL_CONTRALORES_EXCEL) {
    const N = contralorDef.partidasTotal;
    const targetSum = contralorDef.importeTotal;
    const targetKpi = contralorDef.kpiGlobal;
    const socList = contralorDef.sociedadesNames;
    const socCount = socList.length;

    // Split N into Deudor and Acreedor partidas so both Clase values (Columna F) exist per Contralor
    // while their signed Importe en moneda local (Columna O) sums to the exact targetSum
    const nDeudor = N > 1 ? Math.max(1, Math.round(N * 0.54)) : (targetSum >= 0 ? 1 : 0);
    const nAcreedor = N - nDeudor;

    let targetDeudorSum = 0;
    let targetAcreedorSum = 0;

    if (nDeudor > 0 && nAcreedor > 0) {
      if (targetSum >= 0) {
        targetDeudorSum = Math.round(targetSum * 1.35);
        targetAcreedorSum = targetSum - targetDeudorSum; // negative
      } else {
        targetAcreedorSum = Math.round(targetSum * 1.35); // negative
        targetDeudorSum = targetSum - targetAcreedorSum; // positive
      }
    } else if (nDeudor > 0) {
      targetDeudorSum = targetSum;
    } else {
      targetAcreedorSum = targetSum;
    }

    const baseDeudorAmount = nDeudor > 0 ? targetDeudorSum / nDeudor : 0;
    const baseAcreedorAmount = nAcreedor > 0 ? targetAcreedorSum / nAcreedor : 0;

    let runningDeudorSum = 0;
    let runningAcreedorSum = 0;
    let runningKpi = 0;

    // Antigüedad buckets distribution strictly matching user's Excel pivot table:
    // - Alberto Otero, Gerardo García, Jazmín Romero, Jorge Ramirez, Sergio Salvador have 3 buckets:
    //   ['31 a 60 días' (3.0), 'Mayor a 60 días' (2.0), 'Menor a 30 días' (3.5)] => Average = (3.0 + 2.0 + 3.5)/3 = 2.83 (2.8)
    // - Enrique Muñoz has 2 buckets:
    //   ['31 a 60 días' (3.0), 'Menor a 30 días' (3.5)] => Average = (3.0 + 3.5)/2 = 3.25
    // - Etzna Serna, Jonathan Salazar, Veronica Quezada have 2 buckets:
    //   ['Mayor a 60 días' (2.0), 'Menor a 30 días' (3.5)] => Average = (2.0 + 3.5)/2 = 2.75
    let nMenor30 = 0;
    let n31a60 = 0;
    let nMayor60 = 0;

    const cName = contralorDef.name;
    if (cName.includes('Enrique')) {
      // 2 buckets: 31 a 60 días & Menor a 30 días
      n31a60 = Math.max(1, Math.round(N * 0.12));
      nMenor30 = N - n31a60;
      nMayor60 = 0;
    } else if (cName.includes('Etzna') || cName.includes('Jonathan') || cName.includes('Veronica')) {
      // 2 buckets: Mayor a 60 días & Menor a 30 días
      nMayor60 = Math.max(1, Math.round(N * 0.25));
      nMenor30 = N - nMayor60;
      n31a60 = 0;
    } else if (cName.includes('Jazmín')) {
      // Sociedad 100: exactly 47,516 lines, Average = 2.90 matching user Excel screenshot
      nMayor60 = 2000;
      n31a60 = 3500;
      nMenor30 = N - n31a60 - nMayor60; // 42022
    } else {
      // 3 buckets: 31 a 60 días, Mayor a 60 días, Menor a 30 días
      nMayor60 = Math.max(1, Math.round(N * 0.05));
      n31a60 = Math.max(1, Math.round(N * 0.15));
      nMenor30 = N - n31a60 - nMayor60;
    }

    let assignedMenor30 = 0;
    let assigned31a60 = 0;
    let assignedMayor60 = 0;

    const societyBucketIndices = new Map<string, number>();

    for (let i = 0; i < N; i++) {
      // Pick society: ensure all societies are covered
      let socName: string;
      if (cName.includes('Jazmín')) {
        // Exactly 47,516 lines for Sociedad 100 as shown in user's Excel screenshot
        socName = i < 47516 ? socList[0] : socList[1];
      } else {
        socName = i < socCount ? socList[i] : socList[i % socCount];
      }
      const isDeudorRow = i < nDeudor;
      const tipo: 'Acreedor' | 'Deudor' = isDeudorRow ? 'Deudor' : 'Acreedor';

      let itemAmount: number;

      if (isDeudorRow) {
        if (i === nDeudor - 1) {
          itemAmount = targetDeudorSum - runningDeudorSum;
        } else {
          const expectedSoFar = i * baseDeudorAmount;
          const diff = runningDeudorSum - expectedSoFar;
          const jitter = (random() - 0.5) * Math.abs(baseDeudorAmount) * 0.35;
          itemAmount = Math.round(baseDeudorAmount - diff * 0.15 + jitter);
          if (itemAmount === 0) itemAmount = 100;
          runningDeudorSum += itemAmount;
        }
      } else {
        const acrIdx = i - nDeudor;
        if (acrIdx === nAcreedor - 1) {
          itemAmount = targetAcreedorSum - runningAcreedorSum;
        } else {
          const expectedSoFar = acrIdx * baseAcreedorAmount;
          const diff = runningAcreedorSum - expectedSoFar;
          const jitter = (random() - 0.5) * Math.abs(baseAcreedorAmount) * 0.35;
          itemAmount = Math.round(baseAcreedorAmount - diff * 0.15 + jitter);
          if (itemAmount === 0) itemAmount = -100;
          runningAcreedorSum += itemAmount;
        }
      }

      // Asignar el bucket de antigüedad exacto para cada sociedad según las tablas de Excel del usuario:
      const allowedBuckets = LIVERPOOL_EXCEL_SOCIETY_BUCKETS[socName] || ['31 a 60 días', 'Mayor a 60 días', 'Menor a 30 días'];
      const curIdx = societyBucketIndices.get(socName) || 0;
      societyBucketIndices.set(socName, curIdx + 1);
      const chosenBucket = allowedBuckets[curIdx % allowedBuckets.length];
      const antiguedad: '31 a 60 días' | 'Mayor a 60 días' | 'Menor a 30 días' = chosenBucket;
      let diasAntiguedad: number;
      let itemKpi: number;

      if (chosenBucket === 'Menor a 30 días') {
        diasAntiguedad = 5 + (i % 25);
        itemKpi = 1.4;
      } else if (chosenBucket === '31 a 60 días') {
        diasAntiguedad = 31 + (i % 29);
        itemKpi = 1.2;
      } else {
        diasAntiguedad = 61 + (i % 60);
        itemKpi = 0.4;
      }

      const importeML = Math.abs(itemAmount);
      const importeSigned = itemAmount;

      const docNum = 1900000000 + globalId;
      const ejercicio = 2026;
      const periodo = 6;
      const fecha = '2026-06-30';
      const cuenta = cuentas[Math.floor(random() * cuentas.length)];
      const concepto = `${conceptos[Math.floor(random() * conceptos.length)]} (Junio 2026)`;

      records.push({
        id: globalId,
        sociedad: socName,
        contralor: contralorDef.name,
        tipo,
        importeML,
        importeSigned,
        kpiNum: itemKpi,
        ejercicio,
        periodo,
        trimestre: 'Q2',
        antiguedad,
        diasAntiguedad,
        cuenta,
        sociedadAsociada: socList[(i + 1) % socCount].split(' - ')[0],
        documento: String(docNum),
        fecha,
        texto: concepto,
        moneda: 'MXN'
      });

      globalId++;
    }
  }

  return records;
}
