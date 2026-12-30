/**
 * Contrato de `POST /quotes/calculate` (atividade 034).
 *
 * O cálculo é stateless: manda-se a configuração inteira e recebe-se o custo com toda a memória —
 * papel e formato escolhidos por folha, uma linha por impressão e o detalhe de cada etapa.
 * Dimensões em MILÍMETROS.
 *
 * Duas coisas que o contrato deixa explícitas e que a tela precisa respeitar:
 *
 * - a FOLHA guarda só o papel; cores, cobertura, tintas, impressora e chapa são de cada ETAPA de
 *   impressão, porque a mesma folha pode passar pela máquina mais de uma vez;
 * - refile e primeiro corte são etapas comuns, sem campo que as classifique: é a POSIÇÃO na lista
 *   que diz qual prepara a folha e qual entrega o formato final.
 */

export type SheetKind = 'BLADE' | 'VIA' | 'COVER'
export type ProductStructure = 'BLADE' | 'BLOCK'
/** Posição da capa (atividade 040). */
export type CoverPosition = 'FRONT' | 'BACK'

/**
 * Como a offset imprime o verso de uma folha com frente e verso iguais em cores (atividade 041):
 * tira/retira (frente e verso na mesma chapa, um acerto só) ou frente/verso (chapas e acerto de cada lado).
 */
export type DuplexMode = 'WORK_AND_TURN' | 'SHEETWISE'
/** Complexidade das bocas da faca de corte e vinco (atividade 051). */
export type DieComplexity = 'SIMPLE' | 'COMPLEX'
export type QuoteInkType = 'LINE' | 'CMYK' | 'PANTONE'

// ─── Requisição ──────────────────────────────────────────────────────────────

export interface QuoteSheetRequest {
  number: number
  kind: SheetKind
  paperTypeId: number
  /** Troca manual do papel escolhido pelo sistema. */
  paperId?: number | null
  /**
   * Troca manual do formato de impressão: o NÚMERO do formato na tabela da folha inteira (o 9 do 66x96
   * é o 32x22). É preferência, não filtro — o motor continua devolvendo os outros em `alternatives`.
   */
  printFormatNumber?: number | null
  /** O nome do formato escolhido: desempata dois formatos de mesmo número (atividade 047). */
  printFormatName?: string | null
  /** Só na capa: frente ou verso (atividade 040). Nulo = pelo número (1 frente, 2 verso). */
  coverPosition?: CoverPosition | null
}

/** O que uma impressão faz com uma folha. Cores zero nas duas faces = folha fora da impressão. */
export interface QuotePrintingSheetRequest {
  sheetNumber: number
  kind: SheetKind
  frontColors: number
  backColors: number
  frontInkSupplyIds: number[]
  backInkSupplyIds: number[]
  /** Obrigatória na face que imprime, de 1 a 100. */
  frontCoveragePercent?: number | null
  backCoveragePercent?: number | null
  printingMachineId?: number | null
  /** Chapa da impressora desta folha. Nulo = a mais barata dela. */
  plateSupplyId?: number | null
  /** Ignorar a pinça da impressora desta folha (atividade 051). Nulo = segue o do produto. */
  ignoreGrip?: boolean | null
  /** Tira/retira ou frente/verso (atividade 041). Nulo = tira/retira, quando os lados permitem. */
  duplexMode?: DuplexMode | null
}

export interface QuotePrintingRequest {
  /** Impressora do produto nesta impressão; nulo = o sistema escolhe a mais barata. */
  machineId?: number | null
  /** Chapa escolhida quando a impressora aceita mais de um tipo. */
  plateSupplyId?: number | null
  /** Forçar o formato ignorando a pinça da impressora (atividade 051). */
  ignoreGrip?: boolean
  sheets: QuotePrintingSheetRequest[]
}

export interface QuoteStepRequest {
  activityId: number
  parameters?: {
    /** Atividade manual: o usuário informa MINUTOS. */
    laborMinutes?: number | null
    /** Legado (pré-036): numeração por etapa. Prefira `numbering` no produto. */
    numberingUnits?: number
    /** Picote (atividade 035): picotes por folha e em quantas vias (nulo = todas). */
    perforationCount?: number
    perforatedSheetCount?: number | null
    /** Grampo (atividade 035): quantos grampos o talão leva. */
    stapleCount?: number
    /** Corte e vinco (atividade 046): quantidade de bocas (facas). 0 = o motor assume uma por aplicação. */
    dieCount?: number
    /** Corte e vinco (atividade 046): canaleta POR FACA, em mm. Nula = o perímetro da peça. */
    channelLengthMm?: number | null
    /** Corte e vinco (atividade 046): faca do cliente — cobra a taxa de manutenção no lugar da faca. */
    customerOwnsDie?: boolean
    /** Corte e vinco: valor (R$) da faca inteira, quando ela não é do cliente. */
    dieCost?: number | null
    /** Corte e vinco (atividade 051): complexidade das bocas — setup de faca simples ou complexo, por boca. */
    dieComplexity?: DieComplexity
    /** Corte e vinco (atividade 051): ignorar a pinça da máquina na escolha do formato. */
    ignoreGrip?: boolean
    /** Dobra (atividade 048): dobras paralelas e cruzadas — uma bolsa por dobra. */
    parallelFolds?: number
    crossFolds?: number
    /** LEGADO (atividade 050): o formato fechado hoje é do produto. Não é mais enviado. */
    closedWidthMm?: number | null
    closedHeightMm?: number | null
    /** Máquina escolhida para a etapa automatizada (nula = a mais barata que dá conta). */
    machineId?: number | null
  }
  printing?: QuotePrintingRequest | null
}

/**
 * NUMERAÇÃO do produto (atividade 036).
 *
 * Numerar é do TRABALHO, não de uma etapa: um talão numerado é numerado na tiragem inteira, e é
 * isso que decide quais impressoras podem fazê-lo. Só algumas offsets numeram (cada uma comporta
 * um número de numeradores); a digital numera sempre.
 */
export interface QuoteNumberingRequest {
  /**
   * Numeradores POR APLICAÇÃO; ≥ 1. Os MONTADOS são este número × as aplicações do formato, e são
   * eles que o teto da offset limita e que o acerto cobra, um por um.
   */
  units: number
  /** Primeiro número da sequência. Não muda o preço — a produção precisa dele. */
  startNumber: number
  /** Dígitos do numerador (6 ⇒ 000001). */
  digits: number
}

export interface QuoteProductRequest {
  name: string
  quantity: number
  /** Tamanho pedido pelo cliente: aponta para o menor formato cadastrado que o comporta. */
  widthMm: number
  heightMm: number
  /** Formato FECHADO (peça dobrada), em mm. Nulo = sem formato fechado. */
  closedWidthMm?: number | null
  closedHeightMm?: number | null
  structure: ProductStructure
  sets: number
  /** Vias/lâminas iguais: mesma chapa, mesma montagem e todas na mesma impressora. */
  identicalArtwork?: boolean
  /** Quantos desenhos diferentes há entre as vias/lâminas. Nulo/ausente = todas diferentes. */
  distinctArtworkCount?: number | null
  /** Numeração do trabalho (atividade 036). Nula = produto sem numeração. */
  numbering?: QuoteNumberingRequest | null
  /** A capa tem o mesmo desenho da via/lâmina? Sim = sai da chapa da 1ª via (atividade 040). */
  coverRepeatsArtwork?: boolean
  /** Capa da frente e do verso com o mesmo desenho? Só com as duas capas. */
  identicalCovers?: boolean
  sheets: QuoteSheetRequest[]
  steps: QuoteStepRequest[]
}

export interface CalculateQuoteRequest {
  customerId: number
  products: QuoteProductRequest[]
}

// ─── Resposta ────────────────────────────────────────────────────────────────

/**
 * Uma parcela da velocidade efetiva, em FOLHAS/HORA — tipo separado do tempo de propósito.
 * Cumulativas: a primeira é a velocidade de partida, as seguintes são os redutores (negativos).
 */
export interface MachineSpeedStageResponse {
  name: string
  detail: string
  sheetsPerHour: number
}

/** Uma etapa do tempo de máquina. O `detail` traz a CONTA: "4 × 12 min" explica os 48 minutos. */
export interface MachineTimeStageResponse {
  name: string
  detail: string
  minutes: number
}

export interface PrintingPassResponse {
  printingIndex: number
  activityId: number
  activityName: string
  machineId: number
  machineName: string
  machineType: 'OFFSET' | 'DIGITAL'
  frontColors: number
  backColors: number
  frontCoveragePercent: number
  backCoveragePercent: number
  inkType: QuoteInkType
  passes: number
  /** Frente e verso saíram da mesma chapa, em tira/retira (atividade 041). */
  workAndTurn: boolean
  wasteSheets: number
  plateCount: number
  plateSupplyId: number | null
  plateSupplyName: string | null
  plateCost: number
  inkGrams: number
  inkCost: number
  printCost: number
  minutes: number
  /** Acerto: custo fixo do trabalho (chapa, registro, cor). Domina a tiragem curta. */
  setupMinutes: number
  /** Rodagem: o tempo que depende da tiragem, na velocidade efetiva abaixo. */
  runMinutes: number
  /** Velocidade efetiva neste trabalho, já com as reduções da faixa cadastrada. */
  sheetsPerHour: number
  /** Folhas que passaram pela máquina: tiragem + quebra de acerto. */
  sheetsRun: number
  /** O tempo etapa por etapa — as parcelas somam `minutes`. */
  timeStages: MachineTimeStageResponse[]
  /** De onde saiu a velocidade efetiva — as parcelas somam `sheetsPerHour`. */
  speedStages: MachineSpeedStageResponse[]
  notes: string[]
  /** A conta da tinta aberta: área do impresso pedido × peças × absorção × cobertura, por cor. */
  inkDetail: InkUsageDetailResponse | null
}

/**
 * Memória do cálculo da tinta de uma passada.
 * gramas da face = cobertura × absorção (g/m²) × área da peça pedida (m²) × peças impressas
 */
export interface InkUsageDetailResponse {
  /** Absorção do papel para a tinta da máquina (toner na digital): gramas a 100% de cobertura. */
  absorptionGramsPerM2: number
  /** O impresso PEDIDO — não o formato do catálogo que o comporta. */
  pieceWidthMm: number
  pieceHeightMm: number
  pieceAreaM2: number
  sheetsRun: number
  applicationsPerSheet: number
  piecesPrinted: number
  faces: InkFaceDetailResponse[]
}

export interface InkFaceDetailResponse {
  face: 'FRONT' | 'BACK'
  colors: number
  coveragePercent: number
  grams: number
  cost: number
  /** Cada cor leva grams ÷ cores, pelo preço do quilo da sua tinta. */
  inks: InkColorDetailResponse[]
}

export interface InkColorDetailResponse {
  supplyId: number | null
  supplyName: string
  grams: number
  /** 0 quando a tinta não está cadastrada em peso — fica fora do custo. */
  pricePerKg: number
  cost: number
}

export interface SheetPlanResponse {
  paperId: number
  paperCode: string
  paperName: string
  wholeFormatName: string
  printFormatName: string
  printWidthMm: number
  printHeightMm: number
  printFormatNumber: number
  /** A peça, pelo tamanho pedido ("9.9x21") — atividade 047. */
  finalFormatName: string
  /** Quantas peças a folha inteira rende: aplicações × partes do formato de impressão. */
  finalFormatNumber: number
  /** A peça na orientação da montagem. */
  finalWidthMm: number
  finalHeightMm: number
  /** Aplicações da peça no formato de impressão — pela geometria, com a pinça (atividade 047). */
  applicationsPerSheet: number
  /** Grade de peças: colunas na largura × linhas na altura do formato de impressão. */
  layoutColumns?: number
  layoutRows?: number
  /** Pinça descontada da impressora da 1ª impressão. */
  gripMm?: number
  /** A montagem por extenso: "3 × 2 = 6 aplicação(ões) — peça 99×210 mm no 320×440 mm, pinça...". */
  layoutDetail?: string
  /** As peças invadem a área da pinça (o orçamentista mandou ignorá-la — atividade 051). */
  gripInvaded?: boolean
  /** Preço da folha inteira: folhas inteiras × preço = custo do papel. */
  paperPricePerSheet: number
  /** Primeiro corte: descidas do cadastro de formatos. */
  preCutDescents: number
  /** Descidas que separam as peças da grade: (colunas − 1) + (linhas − 1). */
  finalFormatDescents: number
  /** Refile por folha impressa: separar as aplicações + aparar até a peça. */
  refileDescents: number
  /** A parte do refile que é aparo: 2 descidas por sentido em que sobra papel. */
  trimDescents: number
  printSheetsNet: number
  wasteSheets: number
  wholeSheets: number
  printings: PrintingPassResponse[]
  paperCost: number
  plateCost: number
  inkCost: number
  printCost: number
  printMinutes: number
  totalCost: number
  notes: string[]
}

/** O que aconteceu com uma combinação avaliada na escolha de formato e impressora. */
export type SelectionOutcome = 'CHOSEN' | 'VIABLE' | 'REJECTED'

/**
 * Uma linha da MEMÓRIA DE SELEÇÃO: uma combinação papel × formato × impressora que o motor testou.
 *
 * Os campos vêm nulos até onde a avaliação chegou — é isso que diz em que ponto a combinação caiu:
 * sem `printFormatName`, a recusa foi antes do formato; sem `machineName`, antes da impressora.
 */
export interface SelectionEntryResponse {
  outcome: SelectionOutcome
  paperId: number | null
  paperCode: string | null
  wholeFormatName: string | null
  printFormatName: string | null
  printFormatNumber: number | null
  printWidthMm: number | null
  printHeightMm: number | null
  applicationsPerSheet: number | null
  /** A montagem da peça no formato, por extenso (atividade 047). */
  layoutDetail?: string | null
  machineId: number | null
  machineName: string | null
  printSheetsNet: number | null
  wholeSheets: number | null
  totalCost: number | null
  /** Preenchido só em REJECTED: o que faltou, apontando o cadastro a corrigir. */
  reason: string | null
}

export interface SheetCostingResponse {
  number: number
  kind: SheetKind
  /** Só na capa: frente ou verso. */
  coverPosition?: CoverPosition | null
  paperTypeId: number
  paperTypeName: string
  paperWeightGsm: number
  requiredSheets: number
  chosen: SheetPlanResponse
  alternatives: SheetPlanResponse[]
  /** Todas as combinações testadas — inclusive as recusadas, com o motivo. */
  selection: SelectionEntryResponse[]
  totalCost: number
}

export interface StepCostingResponse {
  activityId: number
  activityName: string
  activityType: string
  machineId: number | null
  machineName: string | null
  totalMinutes: number
  totalCost: number
  detail: string
  /** Falso na impressão: o custo aparece para conferência, mas já está em Impressão/Chapas/Tinta. */
  countedInStepsTotal: boolean
  /** O tempo etapa por etapa, quando a máquina da etapa tem composição (guilhotina, por exemplo). */
  timeStages: MachineTimeStageResponse[]
  /** Máquinas avaliadas para a etapa (atividade 035): a escolhida e as recusadas, com o motivo. */
  machineOptions?: FinishingMachineOptionResponse[]
  /** Insumo consumido pela etapa — o arame do grampo; com mais de um, o primeiro de `supplyUsages`. */
  supplyUsage?: StepSupplyUsageResponse | null
  /** Todos os insumos da etapa: a faca e a canaleta do corte e vinco (atividade 046). */
  supplyUsages?: StepSupplyUsageResponse[]
  /**
   * Corte e vinco (atividade 051): a etapa calculada com cada quantidade de bocas, de 1 até as
   * aplicações da folha — para comparar a faca de mais bocas com a de menos passadas.
   */
  dieCountOptions?: DieCountOption[]
}

/**
 * Uma máquina avaliada para a etapa. `minutes`/`cost` vêm nulos na recusada, e `reason` diz o que
 * impede — a grampeadeira de 2 cabeçotes recusada por 3 grampos aparece dizendo isso.
 */
export interface FinishingMachineOptionResponse {
  machineId: number
  machineName: string
  minutes: number | null
  cost: number | null
  chosen: boolean
  reason: string | null
}

/** O insumo consumido pela etapa, com a conta por extenso. */
export interface StepSupplyUsageResponse {
  supplyName: string
  quantity: number
  unitLabel: string
  unitCost: number
  cost: number
  detail: string
}

/** O peso de uma folha do produto no pacote: área do formato final × gramatura × folhas. */
export interface PackagingSheetWeightResponse {
  sheetNumber: number
  kind: SheetKind
  paperTypeName: string
  paperWeightGsm: number
  /** Folhas desta via/lâmina/capa que a tiragem consome. */
  sheets: number
  weightKg: number
}

/**
 * OS DADOS DO PACOTE: quanto pesa o trabalho, em quantos pacotes ele sai e o que custa embrulhar.
 *
 * O peso usa o formato FINAL PEDIDO (10,5 × 15,5 cm), não o formato cadastrado que o comporta: o
 * que entra no pacote é a peça refilada que o cliente recebe.
 */
export interface PackagingCostingResponse {
  activityName: string
  taskName: string
  widthMm: number
  heightMm: number
  weights: PackagingSheetWeightResponse[]
  totalWeightKg: number
  /** Teto de peso de um pacote, do cadastro da tarefa de empacotar. */
  packageWeightKg: number
  packages: number
  piecesPerPackage: number
  minutesPerPackage: number
  totalMinutes: number
  laborHourlyCost: number
  laborCost: number
  /** Altura da pilha de UM pacote (mm) — atividade 045. Ausente em orçamentos salvos antes dela. */
  packageHeightMm?: number
  /**
   * A peça como vai para o pacote (mm): o formato FECHADO quando há dobra, senão o aberto. O peso
   * continua pelo `widthMm`/`heightMm`. Ausentes em orçamentos salvos antes do campo.
   */
  packedWidthMm?: number
  packedHeightMm?: number
  /** Camadas de papel de cada peça no pacote: área aberta ÷ fechada (folder em 3 = 3). */
  layersPerPiece?: number
  folded?: boolean
  wrappingPaperName: string | null
  wrappingSheetWidthMm?: number
  wrappingSheetHeightMm?: number
  /** O pedaço de embrulho de UM pacote, sem emenda (mm): dá a volta e fecha as pontas. */
  wrapWidthMm?: number
  wrapHeightMm?: number
  /** Formato cadastrado em que a folha de embrulho é cortada — formato N = N pacotes por folha. */
  wrappingCutFormatName?: string | null
  wrappingPackagesPerSheet?: number
  wrappingSheets: number
  wrappingPricePerSheet: number
  wrappingCost: number
  /** Área dos pedaços sobre a área da folha, num corte (%). */
  wrappingUtilizationPercent?: number
  /** O que o trabalho joga fora das folhas compradas, contando a sobra da última (%). */
  wrappingWastePercent?: number
  /** Todas as folhas de embrulho da família, avaliadas — a escolhida vem marcada. */
  wrappingOptions?: PackagingWrappingOptionResponse[]
  /** Formato antigo (antes da 045): folhas de embrulho por pacote, pela área. */
  wrappingSheetsPerPackage?: number
  totalCost: number
}

/** Uma folha de embrulho avaliada para o pacote (atividade 045). */
export interface PackagingWrappingOptionResponse {
  paperName: string
  sheetWidthMm: number
  sheetHeightMm: number
  pricePerSheet: number
  /** Comporta o pedaço inteiro em algum formato cadastrado? Não se remenda. */
  fits: boolean
  cutFormatName: string | null
  cutFormatNumber: number
  cutWidthMm: number
  cutHeightMm: number
  wrapWidthMm: number
  wrapHeightMm: number
  packagesPerSheet: number
  utilizationPercent: number
  sheets: number
  wastePercent: number
  cost: number
  chosen: boolean
}

export interface ProductCostingResponse {
  name: string
  quantity: number
  widthMm: number
  heightMm: number
  structure: ProductStructure
  sets: number
  sheetsPerUnit: number
  totalSheets: number
  finalFormatName: string
  sheets: SheetCostingResponse[]
  steps: StepCostingResponse[]
  /** A conta do pacote, aberta. Nula quando o produto não tem etapa de empacotamento. */
  packaging: PackagingCostingResponse | null
  paperCost: number
  plateCost: number
  inkCost: number
  printCost: number
  stepsCost: number
  totalCost: number
  unitCost: number
  totalMinutes: number
  /** A numeração pedida, com o último número da sequência já calculado. Nula = sem numeração. */
  numbering: QuoteNumberingResponse | null
  warnings: string[]
}

/** A numeração devolvida pelo motor (atividade 036). */
export interface QuoteNumberingResponse {
  units: number
  startNumber: number
  /** `startNumber + quantity - 1`: o número que a última unidade da tiragem deve trazer. */
  lastNumber: number
  digits: number
}

export interface QuoteCostingResponse {
  products: ProductCostingResponse[]
  totalCost: number
}

/** O corte e vinco calculado com `dieCount` bocas (atividade 051). */
export interface DieCountOption {
  dieCount: number
  /** Quantas vezes a mesma folha passa na máquina (aplicações ÷ bocas). */
  passes: number
  minutes: number
  /** Custo da etapa inteira: máquina + faca + canaleta. */
  cost: number
  /** É a quantidade informada no orçamento. */
  chosen: boolean
}
