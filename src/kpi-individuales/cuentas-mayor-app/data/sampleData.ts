import { 
  ResumenAntiguedadRow, 
  Tablero1ContralorRow, 
  SociedadMayor90Row, 
  DetalleCuentaMayorRow,
  RawCuentasMayorRecord
} from '../types';

/**
 * Image 1: DISTRIBUIDORA LIVERPOOL, S.A. DE C.V.
 * KPI'S CUENTAS DE MAYOR
 * RESUMEN DE ANTIGÜEDAD
 */
export const INITIAL_RESUMEN_ANTIGUEDAD: ResumenAntiguedadRow[] = [
  {
    sociedad: '110',
    menor90Partidas: 1827720,
    menor90Importe: -899772614,
    menor120Partidas: 18142743,
    menor120Importe: -569911441,
    menor180Partidas: 294846,
    menor180Importe: -270885203,
    mayor180Partidas: 166484466,
    mayor180Importe: -1580836112,
    totalPartidas: 186749775,
    totalImporte: -3321405370,
  },
  {
    sociedad: '112',
    menor90Partidas: 255303,
    menor90Importe: 567091530,
    menor120Partidas: 75400,
    menor120Importe: -213466740,
    menor180Partidas: 82839,
    menor180Importe: -239062011,
    mayor180Partidas: 154222,
    mayor180Importe: -10097802,
    totalPartidas: 567764,
    totalImporte: 104464977,
  },
  {
    sociedad: '150',
    menor90Partidas: 14309,
    menor90Importe: -10480749,
    menor120Partidas: 3837,
    menor120Importe: -770607,
    menor180Partidas: 10214,
    menor180Importe: -3065705,
    mayor180Partidas: 177130,
    mayor180Importe: -1133303,
    totalPartidas: 205490,
    totalImporte: -15450364,
  },
  {
    sociedad: '170',
    menor90Partidas: 1724,
    menor90Importe: -21673618,
    menor120Partidas: null,
    menor120Importe: null,
    menor180Partidas: null,
    menor180Importe: null,
    mayor180Partidas: null,
    mayor180Importe: null,
    totalPartidas: 1724,
    totalImporte: -21673618,
  },
  {
    sociedad: '900',
    menor90Partidas: 5118,
    menor90Importe: 19520836,
    menor120Partidas: 1718,
    menor120Importe: 6828765,
    menor180Partidas: 3433,
    menor180Importe: 57680554,
    mayor180Partidas: 146849,
    mayor180Importe: 502794599,
    totalPartidas: 157118,
    totalImporte: 586824754,
  },
  {
    sociedad: '901',
    menor90Partidas: 8928,
    menor90Importe: 9115606,
    menor120Partidas: 2922,
    menor120Importe: 3016422,
    menor180Partidas: 5959,
    menor180Importe: 46573475,
    mayor180Partidas: 280574,
    mayor180Importe: 317307041,
    totalPartidas: 298383,
    totalImporte: 376012544,
  },
  {
    sociedad: '905',
    menor90Partidas: 2302,
    menor90Importe: 4858088,
    menor120Partidas: 760,
    menor120Importe: 1660194,
    menor180Partidas: 1547,
    menor180Importe: 17272402,
    mayor180Partidas: 70172,
    mayor180Importe: 130851356,
    totalPartidas: 74781,
    totalImporte: 154642040,
  },
  {
    sociedad: '908',
    menor90Partidas: 6732,
    menor90Importe: 8747519,
    menor120Partidas: 2190,
    menor120Importe: 3112050,
    menor180Partidas: 4393,
    menor180Importe: 33974769,
    mayor180Partidas: 236930,
    mayor180Importe: 295056946,
    totalPartidas: 250245,
    totalImporte: 340891284,
  },
  {
    sociedad: '910',
    menor90Partidas: 1610,
    menor90Importe: 2315122,
    menor120Partidas: 552,
    menor120Importe: 778437,
    menor180Partidas: 1119,
    menor180Importe: 5990848,
    mayor180Partidas: 52035,
    mayor180Importe: 79671788,
    totalPartidas: 55316,
    totalImporte: 88756195,
  },
];

export const RESUMEN_ANTIGUEDAD_TOTAL = {
  sociedad: 'Grand Total',
  menor90Partidas: 2123746,
  menor90Importe: -320278280,
  menor120Partidas: 18230122,
  menor120Importe: -768752920,
  menor180Partidas: 404350,
  menor180Importe: -351520871,
  mayor180Partidas: 167602378,
  mayor180Importe: -266385487,
  totalPartidas: 188360596,
  totalImporte: -1706937558,
};

/**
 * Image 2: TABLERO 1
 * Área Responsable | Contralor | No. Sociedades | No. Cuentas | KPI 2Q
 */
export const INITIAL_TABLERO1_DATA: Tablero1ContralorRow[] = [
  {
    areaResponsable: 'Comercializadora',
    contralor: 'Gerardo García',
    noSociedades: 1,
    noCuentas: 1,
    kpi2Q: 2.1,
  },
  {
    areaResponsable: 'Comercializadora',
    contralor: 'Jazmín Romero',
    noSociedades: 1,
    noCuentas: 12,
    kpi2Q: 2.1,
  },
  {
    areaResponsable: 'Comercializadora',
    contralor: 'Jorge Ramírez',
    noSociedades: 1,
    noCuentas: 3,
    kpi2Q: 2.0,
  },
  {
    areaResponsable: 'Importadoras',
    contralor: 'Jorge Ramírez',
    noSociedades: 1,
    noCuentas: 1,
    kpi2Q: 3.0,
  },
  {
    areaResponsable: 'Inmobiliarias',
    contralor: 'Alberto Otero',
    noSociedades: 5,
    noCuentas: 1,
    kpi2Q: 2.1,
  },
];

export const TABLERO1_TOTAL = {
  label: 'Grand Total',
  noSociedades: 9,
  noCuentas: 15,
  kpi2Q: 2.1,
};

/**
 * Image 3: Resumen por Sociedad (<90 días vs >90 días)
 * Sociedad | No. Cuentas | Menor a 90 días (Partidas, Importe) | Mayor a 90 días (Partidas, Importe)
 */
export const INITIAL_SOCIEDAD_MAYOR_90_DATA: SociedadMayor90Row[] = [
  {
    sociedad: '110',
    contralor: 'Jazmín Romero, Jorge Ramírez',
    kpi: 2.1,
    noCuentas: 12,
    totalPartidas: 186749776,
    totalImporte: -3321405369,
    menor90Partidas: 1827720,
    menor90Importe: -899772614,
    mayor90Partidas: 184922056,
    mayor90Importe: -2421632755,
  },
  {
    sociedad: '112',
    contralor: 'Jazmín Romero',
    kpi: 2.1,
    noCuentas: 3,
    totalPartidas: 567764,
    totalImporte: 104464976,
    menor90Partidas: 255303,
    menor90Importe: 567091530,
    mayor90Partidas: 312461,
    mayor90Importe: -462626554,
  },
  {
    sociedad: '150',
    contralor: 'Jazmín Romero',
    kpi: 2.1,
    noCuentas: 1,
    totalPartidas: 205490,
    totalImporte: -15450364,
    menor90Partidas: 14309,
    menor90Importe: -10480749,
    mayor90Partidas: 191181,
    mayor90Importe: -4969615,
  },
  {
    sociedad: '170',
    contralor: 'Jorge Ramírez',
    kpi: 3.0,
    noCuentas: 1,
    totalPartidas: 1724,
    totalImporte: -21673618,
    menor90Partidas: 1724,
    menor90Importe: -21673618,
    mayor90Partidas: null,
    mayor90Importe: null,
  },
  {
    sociedad: '900',
    contralor: 'Alberto Otero',
    kpi: 2.1,
    noCuentas: 1,
    totalPartidas: 157118,
    totalImporte: 586824754,
    menor90Partidas: 5118,
    menor90Importe: 19520836,
    mayor90Partidas: 152000,
    mayor90Importe: 567303918,
  },
  {
    sociedad: '901',
    contralor: 'Alberto Otero',
    kpi: 2.1,
    noCuentas: 1,
    totalPartidas: 298383,
    totalImporte: 376012544,
    menor90Partidas: 8928,
    menor90Importe: 9115606,
    mayor90Partidas: 289455,
    mayor90Importe: 366896938,
  },
  {
    sociedad: '905',
    contralor: 'Alberto Otero',
    kpi: 2.1,
    noCuentas: 1,
    totalPartidas: 74781,
    totalImporte: 154642041,
    menor90Partidas: 2302,
    menor90Importe: 4858088,
    mayor90Partidas: 72479,
    mayor90Importe: 149783953,
  },
  {
    sociedad: '908',
    contralor: 'Alberto Otero',
    kpi: 2.1,
    noCuentas: 1,
    totalPartidas: 250245,
    totalImporte: 340891284,
    menor90Partidas: 6732,
    menor90Importe: 8747519,
    mayor90Partidas: 243513,
    mayor90Importe: 332143765,
  },
  {
    sociedad: '910',
    contralor: 'Alberto Otero',
    kpi: 2.1,
    noCuentas: 1,
    totalPartidas: 55316,
    totalImporte: 88756196,
    menor90Partidas: 1610,
    menor90Importe: 2315122,
    mayor90Partidas: 53706,
    mayor90Importe: 86441074,
  },
];

export const SOCIEDAD_MAYOR_90_TOTAL = {
  sociedad: 'Grand Total',
  contralor: 'Consolidado General',
  kpi: 2.2,
  noCuentas: 15,
  totalPartidas: 188360597,
  totalImporte: -1706937556,
  menor90Partidas: 2123746,
  menor90Importe: -320278280,
  mayor90Partidas: 186236851,
  mayor90Importe: -1386659276,
};

/**
 * Image 4: Detalle por Sociedad / Área / Cuenta de Mayor
 * Top filter: Antigüedad: (Multiple Items)
 * Sociedad | Área Responsable | Cuenta de Mayor | No. Partidas | Importe Total
 */
export const INITIAL_DETALLE_CUENTAS_DATA: DetalleCuentaMayorRow[] = [
  // Sociedad 110 - Comercializadora (Partidas = columna Partidas con signos negativos, Importe Total = columna Suma Total)
  { sociedad: '110', areaResponsable: 'Comercializadora', contralor: 'Jazmín Romero', cuentaMayor: '13000005', noPartidas: 9979137, importeTotal: 605287, ano: '2024', periodo: 'Q2' },
  { sociedad: '110', areaResponsable: 'Comercializadora', contralor: 'Jazmín Romero', cuentaMayor: '13600001', noPartidas: -13479758, importeTotal: 4005, ano: '2024', periodo: 'Q2' },
  { sociedad: '110', areaResponsable: 'Comercializadora', contralor: 'Jazmín Romero', cuentaMayor: '13600003', noPartidas: -1879903812, importeTotal: 838174, ano: '2024', periodo: 'Q2' },
  { sociedad: '110', areaResponsable: 'Comercializadora', contralor: 'Jazmín Romero', cuentaMayor: '13600004', noPartidas: -21941054, importeTotal: 182432916, ano: '2024', periodo: 'Q2' },
  { sociedad: '110', areaResponsable: 'Comercializadora', contralor: 'Jazmín Romero', cuentaMayor: '13600007', noPartidas: -52200193, importeTotal: 5544, ano: '2024', periodo: 'Q2' },
  { sociedad: '110', areaResponsable: 'Comercializadora', contralor: 'Jazmín Romero', cuentaMayor: '13600010', noPartidas: -9916562, importeTotal: 16560, ano: '2024', periodo: 'Q2' },
  { sociedad: '110', areaResponsable: 'Comercializadora', contralor: 'Jazmín Romero', cuentaMayor: '13600019', noPartidas: 0, importeTotal: 41600, ano: '2024', periodo: 'Q2' },
  { sociedad: '110', areaResponsable: 'Comercializadora', contralor: 'Jazmín Romero', cuentaMayor: '21010004', noPartidas: 0, importeTotal: 569920, isParensZero: true, ano: '2024', periodo: 'Q2' },
  { sociedad: '110', areaResponsable: 'Comercializadora', contralor: 'Jazmín Romero', cuentaMayor: '21020002', noPartidas: 103877372, importeTotal: 140800, ano: '2024', periodo: 'Q2' },
  { sociedad: '110', areaResponsable: 'Comercializadora', contralor: 'Jazmín Romero', cuentaMayor: '22570017', noPartidas: -183386012, importeTotal: 48626, ano: '2024', periodo: 'Q2' },
  { sociedad: '110', areaResponsable: 'Comercializadora', contralor: 'Jazmín Romero', cuentaMayor: '22980017', noPartidas: -260783997, importeTotal: 104181, ano: '2024', periodo: 'Q2' },
  { sociedad: '110', areaResponsable: 'Comercializadora', contralor: 'Jazmín Romero', cuentaMayor: '26500916', noPartidas: -113877876, importeTotal: 114443, ano: '2024', periodo: 'Q2' },

  // Sociedad 112 - Comercializadora
  { sociedad: '112', areaResponsable: 'Comercializadora', contralor: 'Jazmín Romero', cuentaMayor: '20050005', noPartidas: -490993602, importeTotal: 211494, ano: '2024', periodo: 'Q2' },
  { sociedad: '112', areaResponsable: 'Comercializadora', contralor: 'Jazmín Romero', cuentaMayor: '20070000', noPartidas: 0, importeTotal: 62519, isParensZero: true, ano: '2024', periodo: 'Q2' },
  { sociedad: '112', areaResponsable: 'Comercializadora', contralor: 'Jazmín Romero', cuentaMayor: '21020002', noPartidas: 28367048, importeTotal: 38448, ano: '2024', periodo: 'Q2' },

  // Sociedad 150 - Comercializadora
  { sociedad: '150', areaResponsable: 'Comercializadora', contralor: 'Gerardo García', cuentaMayor: '22570025', noPartidas: -4969615, importeTotal: 191181, ano: '2024', periodo: 'Q2' },

  // Sociedad 900 - Inmobiliarias
  { sociedad: '900', areaResponsable: 'Inmobiliarias', contralor: 'Alberto Otero', cuentaMayor: '21020002', noPartidas: 567303918, importeTotal: 152000, ano: '2024', periodo: 'Q2' },

  // Sociedad 901 - Inmobiliarias
  { sociedad: '901', areaResponsable: 'Inmobiliarias', contralor: 'Alberto Otero', cuentaMayor: '21020002', noPartidas: 366896938, importeTotal: 289455, ano: '2024', periodo: 'Q2' },

  // Sociedad 905 - Inmobiliarias
  { sociedad: '905', areaResponsable: 'Inmobiliarias', contralor: 'Alberto Otero', cuentaMayor: '21020002', noPartidas: 149783953, importeTotal: 72479, ano: '2024', periodo: 'Q2' },

  // Sociedad 908 - Inmobiliarias
  { sociedad: '908', areaResponsable: 'Inmobiliarias', contralor: 'Alberto Otero', cuentaMayor: '21020002', noPartidas: 332143765, importeTotal: 243513, ano: '2024', periodo: 'Q2' },

  // Sociedad 910 - Inmobiliarias
  { sociedad: '910', areaResponsable: 'Inmobiliarias', contralor: 'Alberto Otero', cuentaMayor: '21020002', noPartidas: 86441074, importeTotal: 53706, ano: '2024', periodo: 'Q2' },
];

export const DETALLE_CUENTAS_TOTAL = {
  noPartidas: -1386659276,
  importeTotal: 186236851,
};

/**
 * Baseline raw records with the user's requested column headers:
 * - Sociedad
 * - Área Responsable
 * - Contralor
 * - Calificación
 * - Cuenta de Mayor
 * - Antigüedad
 * - Partidas (de la columna "Partidas", se respeta signo negativo o positivo)
 * - Suma Total (de la columna "Suma Total", se respeta signo positivo o negativo)
 */
export const INITIAL_RAW_RECORDS: RawCuentasMayorRecord[] = [
  // Sociedad 110 - Mayor a 180 días / Mayor a 90 días
  { sociedad: '110', areaResponsable: 'Comercializadora', contralor: 'Jazmín Romero', cuentaMayor: '13000005', antiguedad: 'Mayor a 180 días', partidas: 9979137, sumaTotal: 605287, calificacion: 2.1, ano: '2024', periodo: 'Q2' },
  { sociedad: '110', areaResponsable: 'Comercializadora', contralor: 'Jazmín Romero', cuentaMayor: '13600001', antiguedad: 'Mayor a 180 días', partidas: -13479758, sumaTotal: 4005, calificacion: 2.1, ano: '2024', periodo: 'Q2' },
  { sociedad: '110', areaResponsable: 'Comercializadora', contralor: 'Jazmín Romero', cuentaMayor: '13600003', antiguedad: 'Mayor a 180 días', partidas: -1879903812, sumaTotal: 838174, calificacion: 2.1, ano: '2024', periodo: 'Q2' },
  { sociedad: '110', areaResponsable: 'Comercializadora', contralor: 'Jazmín Romero', cuentaMayor: '13600004', antiguedad: 'Menor a 120 días', partidas: -21941054, sumaTotal: 182432916, calificacion: 2.1, ano: '2024', periodo: 'Q2' },
  { sociedad: '110', areaResponsable: 'Comercializadora', contralor: 'Jazmín Romero', cuentaMayor: '13600007', antiguedad: 'Menor a 180 días', partidas: -52200193, sumaTotal: 5544, calificacion: 2.1, ano: '2024', periodo: 'Q2' },
  { sociedad: '110', areaResponsable: 'Comercializadora', contralor: 'Jazmín Romero', cuentaMayor: '13600010', antiguedad: 'Mayor a 180 días', partidas: -9916562, sumaTotal: 16560, calificacion: 2.1, ano: '2024', periodo: 'Q2' },
  { sociedad: '110', areaResponsable: 'Comercializadora', contralor: 'Jazmín Romero', cuentaMayor: '13600019', antiguedad: 'Mayor a 180 días', partidas: 0, sumaTotal: 41600, calificacion: 2.1, ano: '2024', periodo: 'Q2' },
  { sociedad: '110', areaResponsable: 'Comercializadora', contralor: 'Jazmín Romero', cuentaMayor: '21010004', antiguedad: 'Mayor a 180 días', partidas: 0, sumaTotal: 569920, calificacion: 2.1, ano: '2024', periodo: 'Q2' },
  { sociedad: '110', areaResponsable: 'Comercializadora', contralor: 'Jazmín Romero', cuentaMayor: '21020002', antiguedad: 'Mayor a 180 días', partidas: 103877372, sumaTotal: 140800, calificacion: 2.1, ano: '2024', periodo: 'Q2' },
  { sociedad: '110', areaResponsable: 'Comercializadora', contralor: 'Jorge Ramírez', cuentaMayor: '22570017', antiguedad: 'Mayor a 180 días', partidas: -183386012, sumaTotal: 48626, calificacion: 2.0, ano: '2024', periodo: 'Q2' },
  { sociedad: '110', areaResponsable: 'Comercializadora', contralor: 'Jorge Ramírez', cuentaMayor: '22980017', antiguedad: 'Mayor a 180 días', partidas: -260783997, sumaTotal: 104181, calificacion: 2.0, ano: '2024', periodo: 'Q2' },
  { sociedad: '110', areaResponsable: 'Comercializadora', contralor: 'Jorge Ramírez', cuentaMayor: '26500916', antiguedad: 'Mayor a 180 días', partidas: -113877876, sumaTotal: 114443, calificacion: 2.0, ano: '2024', periodo: 'Q2' },

  // Sociedad 110 - Menor a 90 días
  { sociedad: '110', areaResponsable: 'Comercializadora', contralor: 'Gerardo García', cuentaMayor: '13000005', antiguedad: 'Menor a 90 días', partidas: -50000000, sumaTotal: 250000, calificacion: 2.1, ano: '2024', periodo: 'Q2' },
  { sociedad: '110', areaResponsable: 'Comercializadora', contralor: 'Jazmín Romero', cuentaMayor: '13600001', antiguedad: 'Menor a 90 días', partidas: -40000000, sumaTotal: 100000, calificacion: 2.1, ano: '2024', periodo: 'Q2' },
  { sociedad: '110', areaResponsable: 'Comercializadora', contralor: 'Jazmín Romero', cuentaMayor: '13600003', antiguedad: 'Menor a 90 días', partidas: -30000000, sumaTotal: 200000, calificacion: 2.1, ano: '2024', periodo: 'Q2' },
  { sociedad: '110', areaResponsable: 'Comercializadora', contralor: 'Jazmín Romero', cuentaMayor: '13600004', antiguedad: 'Menor a 90 días', partidas: 50000000, sumaTotal: 150000, calificacion: 2.1, ano: '2024', periodo: 'Q2' },
  { sociedad: '110', areaResponsable: 'Comercializadora', contralor: 'Jazmín Romero', cuentaMayor: '13600007', antiguedad: 'Menor a 90 días', partidas: -60000000, sumaTotal: 100000, calificacion: 2.1, ano: '2024', periodo: 'Q2' },
  { sociedad: '110', areaResponsable: 'Comercializadora', contralor: 'Jazmín Romero', cuentaMayor: '13600010', antiguedad: 'Menor a 90 días', partidas: -20000000, sumaTotal: 100000, calificacion: 2.1, ano: '2024', periodo: 'Q2' },
  { sociedad: '110', areaResponsable: 'Comercializadora', contralor: 'Jazmín Romero', cuentaMayor: '13600019', antiguedad: 'Menor a 90 días', partidas: 0, sumaTotal: 41600, calificacion: 2.1, ano: '2024', periodo: 'Q2' },
  { sociedad: '110', areaResponsable: 'Comercializadora', contralor: 'Jazmín Romero', cuentaMayor: '21010004', antiguedad: 'Menor a 90 días', partidas: 0, sumaTotal: 150000, calificacion: 2.1, ano: '2024', periodo: 'Q2' },
  { sociedad: '110', areaResponsable: 'Comercializadora', contralor: 'Jazmín Romero', cuentaMayor: '21020002', antiguedad: 'Menor a 90 días', partidas: 100000000, sumaTotal: 200000, calificacion: 2.1, ano: '2024', periodo: 'Q2' },
  { sociedad: '110', areaResponsable: 'Comercializadora', contralor: 'Jorge Ramírez', cuentaMayor: '22570017', antiguedad: 'Menor a 90 días', partidas: -200000000, sumaTotal: 100000, calificacion: 2.0, ano: '2024', periodo: 'Q2' },
  { sociedad: '110', areaResponsable: 'Comercializadora', contralor: 'Jorge Ramírez', cuentaMayor: '22980017', antiguedad: 'Menor a 90 días', partidas: -300000000, sumaTotal: 150000, calificacion: 2.0, ano: '2024', periodo: 'Q2' },
  { sociedad: '110', areaResponsable: 'Comercializadora', contralor: 'Jorge Ramírez', cuentaMayor: '26500916', antiguedad: 'Menor a 90 días', partidas: -349772614, sumaTotal: 286120, calificacion: 2.0, ano: '2024', periodo: 'Q2' },

  // Sociedad 112 - Comercializadora
  { sociedad: '112', areaResponsable: 'Comercializadora', contralor: 'Jazmín Romero', cuentaMayor: '20050005', antiguedad: 'Menor a 90 días', partidas: 255303, sumaTotal: 567091530, calificacion: 2.1, ano: '2024', periodo: 'Q2' },
  { sociedad: '112', areaResponsable: 'Comercializadora', contralor: 'Jazmín Romero', cuentaMayor: '20050005', antiguedad: 'Menor a 120 días', partidas: 75400, sumaTotal: -213466740, calificacion: 2.1, ano: '2024', periodo: 'Q2' },
  { sociedad: '112', areaResponsable: 'Comercializadora', contralor: 'Jazmín Romero', cuentaMayor: '20050005', antiguedad: 'Menor a 180 días', partidas: 82839, sumaTotal: -239062011, calificacion: 2.1, ano: '2024', periodo: 'Q2' },
  { sociedad: '112', areaResponsable: 'Comercializadora', contralor: 'Jazmín Romero', cuentaMayor: '20050005', antiguedad: 'Mayor a 180 días', partidas: 154222, sumaTotal: -10097802, calificacion: 2.1, ano: '2024', periodo: 'Q2' },

  // Sociedad 150 - Comercializadora
  { sociedad: '150', areaResponsable: 'Comercializadora', contralor: 'Jazmín Romero', cuentaMayor: '22570025', antiguedad: 'Menor a 90 días', partidas: 14309, sumaTotal: -10480749, calificacion: 2.1, ano: '2024', periodo: 'Q2' },
  { sociedad: '150', areaResponsable: 'Comercializadora', contralor: 'Jazmín Romero', cuentaMayor: '22570025', antiguedad: 'Menor a 120 días', partidas: 3837, sumaTotal: -770607, calificacion: 2.1, ano: '2024', periodo: 'Q2' },
  { sociedad: '150', areaResponsable: 'Comercializadora', contralor: 'Jazmín Romero', cuentaMayor: '22570025', antiguedad: 'Menor a 180 días', partidas: 10214, sumaTotal: -3065705, calificacion: 2.1, ano: '2024', periodo: 'Q2' },
  { sociedad: '150', areaResponsable: 'Comercializadora', contralor: 'Jazmín Romero', cuentaMayor: '22570025', antiguedad: 'Mayor a 180 días', partidas: 177130, sumaTotal: -1133303, calificacion: 2.1, ano: '2024', periodo: 'Q2' },

  // Sociedad 170 - Importadoras
  { sociedad: '170', areaResponsable: 'Importadoras', contralor: 'Jorge Ramírez', cuentaMayor: '21020002', antiguedad: 'Menor a 90 días', partidas: 1724, sumaTotal: -21673618, calificacion: 3.0, ano: '2024', periodo: 'Q2' },

  // Sociedad 900 - Inmobiliarias
  { sociedad: '900', areaResponsable: 'Inmobiliarias', contralor: 'Alberto Otero', cuentaMayor: '21020002', antiguedad: 'Menor a 90 días', partidas: 5118, sumaTotal: 19520836, calificacion: 2.1, ano: '2024', periodo: 'Q2' },
  { sociedad: '900', areaResponsable: 'Inmobiliarias', contralor: 'Alberto Otero', cuentaMayor: '21020002', antiguedad: 'Menor a 120 días', partidas: 1718, sumaTotal: 6828765, calificacion: 2.1, ano: '2024', periodo: 'Q2' },
  { sociedad: '900', areaResponsable: 'Inmobiliarias', contralor: 'Alberto Otero', cuentaMayor: '21020002', antiguedad: 'Menor a 180 días', partidas: 3433, sumaTotal: 57680554, calificacion: 2.1, ano: '2024', periodo: 'Q2' },
  { sociedad: '900', areaResponsable: 'Inmobiliarias', contralor: 'Alberto Otero', cuentaMayor: '21020002', antiguedad: 'Mayor a 180 días', partidas: 146849, sumaTotal: 502794599, calificacion: 2.1, ano: '2024', periodo: 'Q2' },

  // Sociedad 901 - Inmobiliarias
  { sociedad: '901', areaResponsable: 'Inmobiliarias', contralor: 'Alberto Otero', cuentaMayor: '21020002', antiguedad: 'Menor a 90 días', partidas: 8928, sumaTotal: 9115606, calificacion: 2.1, ano: '2024', periodo: 'Q2' },
  { sociedad: '901', areaResponsable: 'Inmobiliarias', contralor: 'Alberto Otero', cuentaMayor: '21020002', antiguedad: 'Menor a 120 días', partidas: 2922, sumaTotal: 3016422, calificacion: 2.1, ano: '2024', periodo: 'Q2' },
  { sociedad: '901', areaResponsable: 'Inmobiliarias', contralor: 'Alberto Otero', cuentaMayor: '21020002', antiguedad: 'Menor a 180 días', partidas: 5959, sumaTotal: 46573475, calificacion: 2.1, ano: '2024', periodo: 'Q2' },
  { sociedad: '901', areaResponsable: 'Inmobiliarias', contralor: 'Alberto Otero', cuentaMayor: '21020002', antiguedad: 'Mayor a 180 días', partidas: 280574, sumaTotal: 317307041, calificacion: 2.1, ano: '2024', periodo: 'Q2' },

  // Sociedad 905 - Inmobiliarias
  { sociedad: '905', areaResponsable: 'Inmobiliarias', contralor: 'Alberto Otero', cuentaMayor: '21020002', antiguedad: 'Menor a 90 días', partidas: 2302, sumaTotal: 4858088, calificacion: 2.1, ano: '2024', periodo: 'Q2' },
  { sociedad: '905', areaResponsable: 'Inmobiliarias', contralor: 'Alberto Otero', cuentaMayor: '21020002', antiguedad: 'Menor a 120 días', partidas: 760, sumaTotal: 1660194, calificacion: 2.1, ano: '2024', periodo: 'Q2' },
  { sociedad: '905', areaResponsable: 'Inmobiliarias', contralor: 'Alberto Otero', cuentaMayor: '21020002', antiguedad: 'Menor a 180 días', partidas: 1547, sumaTotal: 17272402, calificacion: 2.1, ano: '2024', periodo: 'Q2' },
  { sociedad: '905', areaResponsable: 'Inmobiliarias', contralor: 'Alberto Otero', cuentaMayor: '21020002', antiguedad: 'Mayor a 180 días', partidas: 70172, sumaTotal: 130851356, calificacion: 2.1, ano: '2024', periodo: 'Q2' },

  // Sociedad 908 - Inmobiliarias
  { sociedad: '908', areaResponsable: 'Inmobiliarias', contralor: 'Alberto Otero', cuentaMayor: '21020002', antiguedad: 'Menor a 90 días', partidas: 6732, sumaTotal: 8747519, calificacion: 2.1, ano: '2024', periodo: 'Q2' },
  { sociedad: '908', areaResponsable: 'Inmobiliarias', contralor: 'Alberto Otero', cuentaMayor: '21020002', antiguedad: 'Menor a 120 días', partidas: 2190, sumaTotal: 3112050, calificacion: 2.1, ano: '2024', periodo: 'Q2' },
  { sociedad: '908', areaResponsable: 'Inmobiliarias', contralor: 'Alberto Otero', cuentaMayor: '21020002', antiguedad: 'Menor a 180 días', partidas: 4393, sumaTotal: 33974769, calificacion: 2.1, ano: '2024', periodo: 'Q2' },
  { sociedad: '908', areaResponsable: 'Inmobiliarias', contralor: 'Alberto Otero', cuentaMayor: '21020002', antiguedad: 'Mayor a 180 días', partidas: 236930, sumaTotal: 295056946, calificacion: 2.1, ano: '2024', periodo: 'Q2' },

  // Sociedad 910 - Inmobiliarias
  { sociedad: '910', areaResponsable: 'Inmobiliarias', contralor: 'Alberto Otero', cuentaMayor: '21020002', antiguedad: 'Menor a 90 días', partidas: 1610, sumaTotal: 2315122, calificacion: 2.1, ano: '2024', periodo: 'Q2' },
  { sociedad: '910', areaResponsable: 'Inmobiliarias', contralor: 'Alberto Otero', cuentaMayor: '21020002', antiguedad: 'Menor a 120 días', partidas: 552, sumaTotal: 778437, calificacion: 2.1, ano: '2024', periodo: 'Q2' },
  { sociedad: '910', areaResponsable: 'Inmobiliarias', contralor: 'Alberto Otero', cuentaMayor: '21020002', antiguedad: 'Menor a 180 días', partidas: 1119, sumaTotal: 5990848, calificacion: 2.1, ano: '2024', periodo: 'Q2' },
  { sociedad: '910', areaResponsable: 'Inmobiliarias', contralor: 'Alberto Otero', cuentaMayor: '21020002', antiguedad: 'Mayor a 180 días', partidas: 52035, sumaTotal: 79671788, calificacion: 2.1, ano: '2024', periodo: 'Q2' },
];

