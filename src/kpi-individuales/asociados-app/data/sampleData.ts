import { IntercoRecord } from '../types';

export interface ContralorDefinition {
  name: string;
  sociedadesCount: number;
  partidasTotal: number;
  importeTotal: number; // Sum of Importe en moneda local from user's Excel
  kpiGlobal: number;    // Average of KPI Global from user's Excel
  sociedadesNames: string[];
}

export const LIVERPOOL_CONTRALORES_EXCEL: ContralorDefinition[] = [
  {
    name: 'Alberto Otero',
    sociedadesCount: 25,
    partidasTotal: 2074,
    importeTotal: -59581049,
    kpiGlobal: 3.48,
    sociedadesNames: [
      '1000 - Tiendas Departamentales S.A. de C.V.',
      '1001 - Operadora Departamental Liverpool',
      '1002 - Distribuidora Liverpool del Norte',
      '1003 - Almacenes Liverpool Occidente',
      '1004 - Liverpool Golfo y Península',
      '1005 - Servicios Comerciales Liverpool',
      '1006 - Distribuidora Logística Bajío',
      '1007 - Tiendas Liverpool Pacífico',
      '1008 - Operadora de Boutiques Liverpool',
      '1009 - Inmobiliaria Galerías Monterrey',
      '1010 - Inmobiliaria Galerías Insurgentes',
      '1011 - Inmobiliaria Galerías Guadalajara',
      '1012 - Inmobiliaria Galerías Querétaro',
      '1013 - Inmobiliaria Galerías Cuernavaca',
      '1014 - Inmobiliaria Galerías Mérida',
      '1015 - Operadora Centros Comerciales Galerías',
      '1016 - Desarrolladora Comercial Liverpool',
      '1017 - Arrendadora Galerías Valle Oriente',
      '1018 - Comercializadora Liverpool del Centro',
      '1019 - Servicios Especializados de Tienda',
      '1020 - Logística y Distribución Liverpool',
      '1021 - Transporte y Entregas Liverpool',
      '1022 - Fideicomiso Inmobiliario Liverpool I',
      '1023 - Fideicomiso Inmobiliario Liverpool II',
      '1024 - Liverpool Servicios Corporativos S.A.'
    ]
  },
  {
    name: 'Gerardo García',
    sociedadesCount: 9,
    partidasTotal: 411,
    importeTotal: 282363945,
    kpiGlobal: 3.27,
    sociedadesNames: [
      '2001 - Suburbia S. de R.L. de C.V.',
      '2002 - Operadora Suburbia Metropolitana',
      '2003 - Comercializadora Suburbia Occidente',
      '2004 - Distribuidora Textil Suburbia',
      '2005 - Tiendas Suburbia del Norte',
      '2006 - Servicios Operativos Suburbia',
      '2007 - Arrendadora Suburbia Bajío',
      '2008 - Almacenes Suburbia del Sur',
      '2009 - Suburbia Logística Integral'
    ]
  },
  {
    name: 'Enrique Muñoz',
    sociedadesCount: 4,
    partidasTotal: 65,
    importeTotal: -4441372,
    kpiGlobal: 3.49,
    sociedadesNames: [
      '3001 - Servicios Financieros Liverpool',
      '3002 - Crédito Liverpool y Tarjetas',
      '3003 - Administradora de Cartera Interco',
      '3004 - Financiera Suburbia S.A.'
    ]
  },
  {
    name: 'Jorge Ramirez',
    sociedadesCount: 4,
    partidasTotal: 41758,
    importeTotal: 225552879,
    kpiGlobal: 3.48,
    sociedadesNames: [
      '4001 - Tecnología y Sistemas Liverpool',
      '4002 - Comercio Digital y Omnicanal Liverpool',
      '4003 - Servicios Informáticos del Puerto',
      '4004 - Plataforma Digital Marketplace'
    ]
  },
  {
    name: 'Sergio Salvador Del Valle',
    sociedadesCount: 3,
    partidasTotal: 7099,
    importeTotal: 14124825,
    kpiGlobal: 3.50,
    sociedadesNames: [
      '5001 - Importadora y Exportadora Liverpool',
      '5002 - Abastecedora Internacional Retail',
      '5003 - Forwarding y Aduanas del Puerto'
    ]
  },
  {
    name: 'Jazmín Romero',
    sociedadesCount: 2,
    partidasTotal: 47522,
    importeTotal: -531951205,
    kpiGlobal: 3.45,
    sociedadesNames: [
      '6001 - El Puerto de Liverpool S.A.B. de C.V.',
      '6002 - Tenedora Liverpool y Filiales'
    ]
  },
  {
    name: 'Etzna Serna',
    sociedadesCount: 1,
    partidasTotal: 34,
    importeTotal: 20098124,
    kpiGlobal: 2.66,
    sociedadesNames: [
      '7001 - Seguros Liverpool y Protección Patrimonial'
    ]
  },
  {
    name: 'Jonathan Salazar',
    sociedadesCount: 1,
    partidasTotal: 13,
    importeTotal: -3767527,
    kpiGlobal: 2.46,
    sociedadesNames: [
      '8001 - Fideicomiso de Pensiones y Prestaciones'
    ]
  },
  {
    name: 'Veronica Quezada',
    sociedadesCount: 1,
    partidasTotal: 7,
    importeTotal: -796170,
    kpiGlobal: 2.86,
    sociedadesNames: [
      '9001 - Fundación Liverpool A.C.'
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

    const baseAmount = targetSum / N;
    let runningSum = 0;
    let runningKpi = 0;

    for (let i = 0; i < N; i++) {
      // Pick society: ensure all societies are covered
      const socName = i < socCount ? socList[i] : socList[i % socCount];
      
      let itemAmount: number;
      let itemKpi: number;

      if (i === N - 1) {
        // Guarantee EXACT target sum and exact average KPI
        itemAmount = targetSum - runningSum;
        itemKpi = Number((targetKpi * N - runningKpi).toFixed(2));
        // Clamp KPI to valid range
        if (itemKpi < 1.0) itemKpi = 1.0;
        if (itemKpi > 4.0) itemKpi = 4.0;
      } else {
        const expectedSoFar = i * baseAmount;
        const diff = runningSum - expectedSoFar;
        const jitter = (random() - 0.5) * Math.abs(baseAmount) * 0.4;
        itemAmount = Math.round(baseAmount - diff * 0.15 + jitter);
        
        // Prevent zero if baseAmount is non-zero
        if (itemAmount === 0) {
          itemAmount = targetSum < 0 ? -100 : 100;
        }
        runningSum += itemAmount;

        const expectedKpiSoFar = i * targetKpi;
        const kpiDiff = runningKpi - expectedKpiSoFar;
        const kpiJitter = (random() - 0.5) * 0.3;
        itemKpi = Number((targetKpi - kpiDiff * 0.2 + kpiJitter).toFixed(2));
        if (itemKpi < 1.0) itemKpi = 1.0;
        if (itemKpi > 4.0) itemKpi = 4.0;
        runningKpi += itemKpi;
      }

      const tipo: 'Acreedor' | 'Deudor' = itemAmount < 0 ? 'Acreedor' : 'Deudor';
      const importeML = Math.abs(itemAmount);
      const importeSigned = itemAmount;

      const docNum = 1900000000 + globalId;
      const ejercicio = 2026;
      const periodo = 6;
      const fecha = '2026-06-30';
      const cuenta = cuentas[Math.floor(random() * cuentas.length)];
      const concepto = `${conceptos[Math.floor(random() * conceptos.length)]} (Junio 2026)`;
      
      // Distribute realistically between the 3 buckets: Menor a 30 días (60%), 31 a 60 días (25%), Mayor a 60 días (15%)
      const agingMod = (globalId + i) % 20;
      let antiguedad: '31 a 60 días' | 'Mayor a 60 días' | 'Menor a 30 días';
      let diasAntiguedad: number;
      if (agingMod < 12) {
        antiguedad = 'Menor a 30 días';
        diasAntiguedad = 5 + (agingMod * 2);
      } else if (agingMod < 17) {
        antiguedad = '31 a 60 días';
        diasAntiguedad = 31 + ((agingMod - 12) * 5);
      } else {
        antiguedad = 'Mayor a 60 días';
        diasAntiguedad = 65 + ((agingMod - 17) * 20);
      }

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

export interface AreaResponsableSeed {
  area: string;
  responsables: {
    nombre: string;
    asociadosCount: number;
    kpiPromBase: number;
  }[];
}

export const LIVERPOOL_AREAS_ASOCIADOS_SEED: AreaResponsableSeed[] = [
  {
    area: 'Operaciones y Ventas Tiendas',
    responsables: [
      { nombre: 'Lic. Marcela Domínguez Rivas', asociadosCount: 580, kpiPromBase: 2.85 },
      { nombre: 'Ing. Carlos Mendoza Alatorre', asociadosCount: 360, kpiPromBase: 2.68 },
      { nombre: 'Lic. Sofía Valenzuela Castro', asociadosCount: 470, kpiPromBase: 2.76 }
    ]
  },
  {
    area: 'Logística y Cadena de Suministro',
    responsables: [
      { nombre: 'Ing. Roberto Garza Treviño', asociadosCount: 260, kpiPromBase: 2.55 },
      { nombre: 'Mtro. Fernando Ortiz Luna', asociadosCount: 190, kpiPromBase: 2.72 },
      { nombre: 'Ing. Diana Paredes Soto', asociadosCount: 130, kpiPromBase: 2.86 }
    ]
  },
  {
    area: 'Crédito y Servicios Financieros',
    responsables: [
      { nombre: 'C.P. Enrique Muñoz Salazar', asociadosCount: 210, kpiPromBase: 2.80 },
      { nombre: 'Lic. Patricia Gómez Salinas', asociadosCount: 160, kpiPromBase: 2.64 }
    ]
  },
  {
    area: 'Tecnología, Sistemas y Omnicanalidad',
    responsables: [
      { nombre: 'Ing. Jorge Ramírez Villalobos', asociadosCount: 180, kpiPromBase: 2.92 },
      { nombre: 'Mtra. Claudia Herrera Navarro', asociadosCount: 120, kpiPromBase: 2.82 }
    ]
  },
  {
    area: 'Compras, Moda y Merchandising',
    responsables: [
      { nombre: 'Lic. Andrea Morales Villanueva', asociadosCount: 140, kpiPromBase: 2.75 },
      { nombre: 'Lic. Gabriel Peñaloza Rosas', asociadosCount: 110, kpiPromBase: 2.66 }
    ]
  },
  {
    area: 'Recursos Humanos y Experiencia del Colaborador',
    responsables: [
      { nombre: 'Lic. Mónica Estrada Figueroa', asociadosCount: 90, kpiPromBase: 2.88 },
      { nombre: 'Lic. David Benítez Carvajal', asociadosCount: 70, kpiPromBase: 2.78 }
    ]
  },
  {
    area: 'Atención a Clientes y Postventa',
    responsables: [
      { nombre: 'Lic. Laura Cárdenas Becerra', asociadosCount: 170, kpiPromBase: 2.48 }
    ]
  },
  {
    area: 'Contraloría y Auditoría Operativa',
    responsables: [
      { nombre: 'C.P. Alberto Otero Méndez', asociadosCount: 75, kpiPromBase: 2.95 },
      { nombre: 'C.P. Gerardo García Palacios', asociadosCount: 55, kpiPromBase: 2.84 }
    ]
  },
  {
    area: 'Inmobiliaria y Centros Galerías',
    responsables: [
      { nombre: 'Arq. Sergio Salvador Del Valle', asociadosCount: 61, kpiPromBase: 2.70 }
    ]
  }
];

export const LIVERPOOL_SOCIEDADES_SAMPLE = [
  '1000 - DISTRIBUIDORA LIVERPOOL',
  '1010 - SUBURBIA S. DE R.L.',
  '1020 - CENTROS COMERCIALES GALERIAS',
  '1030 - SERVICIOS ADMINISTRATIVOS LIVERPOOL',
  '1040 - BANCO LIVERPOOL S.A.',
  '1050 - SEGUROS Y SERVICIOS LIVERPOOL',
  '1060 - OPERADORA LOGISTICA ARCO NORTE',
  '1070 - BOUTIQUES Y RETAIL ESPECIALIZADO'
];

export function generateSampleAsociadosDataset(): import('../types').AsociadoRecord[] {
  const records: import('../types').AsociadoRecord[] = [];
  let globalId = 1;
  let baseAsocNum = 108400;

  for (const areaSeed of LIVERPOOL_AREAS_ASOCIADOS_SEED) {
    for (const resp of areaSeed.responsables) {
      // Generate individual associate records for each contralor
      for (let i = 0; i < resp.asociadosCount; i++) {
        // Vary KPI slightly around kpiPromBase on scale 1.0 to 3.0
        const seed = (globalId * 9301 + 49297) % 233280;
        const rnd = seed / 233280;
        const variance = (rnd - 0.5) * 0.3; // +/- 0.15
        let score = Math.round((resp.kpiPromBase + variance) * 10) / 10;
        if (score > 3.0) score = 3.0;
        if (score < 1.0) score = 1.0;

        // Assign society from Liverpool sample
        const socIndex = (globalId + i) % LIVERPOOL_SOCIEDADES_SAMPLE.length;
        const socFull = LIVERPOOL_SOCIEDADES_SAMPLE[socIndex];
        const [socCode, socNamePart] = socFull.split(' - ');
        const soc = socCode ? socCode.trim() : socFull;
        const nombreSociedad = socNamePart ? socNamePart.trim() : socFull;

        // Assign tipo (Deudor vs Acreedor)
        const isDeudor = ((globalId * 7 + i) % 10) < 6; // 60% Deudor, 40% Acreedor
        const tipo: 'Deudor' | 'Acreedor' = isDeudor ? 'Deudor' : 'Acreedor';

        // Assign Periodo and Quarter across all 4 quarters (Q1, Q2, Q3, Q4)
        const periodIndex = (globalId + i) % 12;
        const periodPool: { p: string; q: 'Q1' | 'Q2' | 'Q3' | 'Q4' }[] = [
          { p: 'P01 - Enero 2026', q: 'Q1' },
          { p: 'P02 - Febrero 2026', q: 'Q1' },
          { p: 'P03 - Marzo 2026', q: 'Q1' },
          { p: 'P04 - Abril 2026', q: 'Q2' },
          { p: 'P05 - Mayo 2026', q: 'Q2' },
          { p: 'P06 - Junio 2026', q: 'Q2' },
          { p: 'P07 - Julio 2026', q: 'Q3' },
          { p: 'P08 - Agosto 2026', q: 'Q3' },
          { p: 'P09 - Septiembre 2026', q: 'Q3' },
          { p: 'P10 - Octubre 2026', q: 'Q4' },
          { p: 'P11 - Noviembre 2026', q: 'Q4' },
          { p: 'P12 - Diciembre 2026', q: 'Q4' },
        ];
        const assigned = periodPool[periodIndex];
        const periodo = assigned.p;
        const quarter = assigned.q;

        // Realistic aging figures for Table 3
        const rndAging = ((globalId * 37 + i * 13) % 100) / 100;
        const partidasMenor = Math.floor(8 + rndAging * 45); // 8 - 52 partidas
        
        // Realistic credit balances / negative adjustments (Acreedores, notas de crédito, saldos a favor)
        const isAcreedorNeg = !isDeudor && ((globalId * 11 + i) % 3 === 0);
        const isAreaCreditHeavy = areaSeed.area.includes('Contraloría') || areaSeed.area.includes('Inmobiliaria');
        const signMenor = (isAreaCreditHeavy && i % 2 === 0) || isAcreedorNeg ? -1 : 1;
        const signMayor = (isAreaCreditHeavy && (i % 3 === 0 || i % 5 === 0)) || (globalId % 7 === 0) ? -1 : 1;

        const saldoMenor = signMenor * Math.round((120000 + rndAging * 3800000) * 100) / 100;
        const partidasMayor = Math.floor(1 + ((globalId * 19 + i) % 9)); // 1 - 9 partidas
        const saldoMayor = signMayor * Math.round((25000 + ((globalId * 29) % 450000)) * 100) / 100;

        // Distribute >90 días into Menor 120 días, Menor a 180 días, and Mayor a 180 días
        const p120 = Math.max(1, Math.round(partidasMayor * 0.45));
        const p180 = Math.max(0, Math.round(partidasMayor * 0.35));
        const pMayor180 = Math.max(0, partidasMayor - p120 - p180);

        const s120 = Math.round(saldoMayor * 0.46 * 100) / 100;
        const s180 = Math.round(saldoMayor * 0.32 * 100) / 100;
        const sMayor180 = Math.round((saldoMayor - s120 - s180) * 100) / 100;

        const ASOCIADO_NOMBRES_SAMPLE = [
          'Alejandro Mendoza López', 'María Fernanda Torres', 'Carlos Eduardo Silva', 
          'Valeria Gómez Herrera', 'Ricardo Morales Cruz', 'Daniela Arlette Oropeza', 
          'Héctor David Gutiérrez', 'Gabriela Patricia Vega', 'Luis Fernando Ramos', 
          'Patricia Jiménez Castillo', 'Jorge Alberto Vargas', 'Sofía Guadalupe Reyes', 
          'Roberto Carlos Martínez', 'Diana Laura Estrada', 'Francisco Javier Ortega', 
          'Claudia Ivette Domínguez', 'Mauricio Enrique Peña', 'Adriana Marcela Rivas'
        ];
        const assignedNombre = ASOCIADO_NOMBRES_SAMPLE[(globalId + i) % ASOCIADO_NOMBRES_SAMPLE.length];

        records.push({
          id: globalId,
          areaResponsable: areaSeed.area,
          contralor: resp.nombre,
          responsable: resp.nombre,
          noAsoc: baseAsocNum + globalId,
          nombreAsociado: assignedNombre,
          promedioFinal: score,
          soc,
          nombreSociedad,
          tipo,
          periodo,
          quarter,
          ejercicio: 2026,
          partidasMenor90: partidasMenor,
          saldoMenor90: saldoMenor,
          partidasMayor90: partidasMayor,
          saldoMayor90: saldoMayor,
          partidasMenor120: p120,
          saldoMenor120: s120,
          partidasMenor180: p180,
          saldoMenor180: s180,
          partidasMayor180: pMayor180,
          saldoMayor180: sMayor180,
          saldo: Math.round((saldoMenor + saldoMayor) * 100) / 100,
          partidas: partidasMenor + partidasMayor
        });

        globalId++;
      }
    }
  }

  return records;
}
