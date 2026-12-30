/**
 * MODELO DO ORÇAMENTO NO CLIENTE (atividade 034).
 *
 * Só o que é ESTRUTURA: rótulos, quantas folhas cada via/lâmina/capa consome, e as regras de
 * "esta folha entra nesta impressão?". Nada de preço — quem calcula é o motor, em
 * `POST /quotes/calculate`.
 */
import type {
  CoverPosition,
  CoverSelection,
  CoverSides,
  PrintingSheetSetup,
  QuoteProduct,
  QuoteSheet,
  QuoteStep,
} from '@/types/QuoteDraft'
import type { ProductCostingResponse, QuoteNumberingResponse } from '@/types/Quote'
import type { MachineKeyValue } from '@/types/Machine'
import type { SupplyKeyValue } from '@/types/Supply'

// ─── Estrutura do produto ────────────────────────────────────────────────────

/** Rótulo da folha: "Via 1", "Lâmina 2", "Capa da frente". */
export function sheetLabel(sheet: QuoteSheet): string {
  if (sheet.kind === 'COVER') return coverLabel(coverPositionOf(sheet.index))
  const prefix = sheet.kind === 'VIA' ? 'Via' : 'Lâmina'
  return `${prefix} ${sheet.index}`
}

/**
 * Posição da capa pelo número da folha (atividade 040): a capa 1 é a da frente, a 2 a do verso. A
 * numeração é fixa por posição — trocar "só frente" por "só verso" não leva o papel da frente junto.
 */
export function coverPositionOf(index: number): CoverPosition {
  return index === 2 ? 'BACK' : 'FRONT'
}

export function coverLabel(position: CoverPosition | null | undefined): string {
  return position === 'BACK' ? 'Capa do verso' : 'Capa da frente'
}

/** As posições de capa que o produto tem. */
export function coverPositions(sides: CoverSides): CoverPosition[] {
  if (sides === 'BOTH') return ['FRONT', 'BACK']
  return [sides]
}

/** Quantas capas o produto tem (0, 1 ou 2). */
export function coverCount(product: Pick<QuoteProduct, 'hasCovers' | 'coverSides'>): number {
  return product.hasCovers ? coverPositions(product.coverSides).length : 0
}

/** "capa na frente e no verso", "capa só na frente"... */
export function coverSidesLabel(sides: CoverSides): string {
  if (sides === 'BOTH') return 'capa na frente e no verso'
  return sides === 'FRONT' ? 'capa só na frente' : 'capa só no verso'
}

/** A capa entra nas etapas de impressão? Só a respondida com "não" fica de fora. */
export function coverIsPrinted(product: Pick<QuoteProduct, 'coverPrinted'>, sheet: QuoteSheet): boolean {
  if (sheet.kind !== 'COVER') return true
  return product.coverPrinted?.[coverPositionOf(sheet.index)] !== false
}

/** As capas impressas do produto (respondidas com "sim"). */
export function printedCoverPositions(product: Pick<QuoteProduct, 'hasCovers' | 'coverSides' | 'coverPrinted'>): CoverPosition[] {
  if (!product.hasCovers) return []
  return coverPositions(product.coverSides).filter((p) => product.coverPrinted?.[p] === true)
}

/** Um conjunto de posições no formato do modelo de produto. */
export function selectionOf(positions: CoverPosition[]): CoverSelection {
  const front = positions.includes('FRONT')
  const back = positions.includes('BACK')
  if (front && back) return 'BOTH'
  if (front) return 'FRONT'
  if (back) return 'BACK'
  return 'NONE'
}

/** As posições de um conjunto do modelo de produto. */
export function positionsOf(selection: CoverSelection | null | undefined): CoverPosition[] {
  if (!selection || selection === 'NONE') return []
  return coverPositions(selection)
}

/**
 * O que um rascunho antigo tinha em "quantas capas" vira a posição: 2 ou mais = frente e verso, 1 =
 * só na frente. É também como o modelo de produto (que guarda a quantidade) chega ao orçamento.
 */
export function coverSidesFromCount(count: number | null | undefined): CoverSides {
  return (count ?? 1) >= 2 ? 'BOTH' : 'FRONT'
}

/** Cores no formato que a gráfica usa: 4x0, 1x1. */
export function colorsLabel(setup: PrintingSheetSetup): string {
  return `${setup.frontColors}x${setup.backColors}`
}

/** Cobertura das faces impressas, no formato "50%/20%" (só a frente quando o verso não roda). */
export function coverageLabel(setup: PrintingSheetSetup): string {
  const parts: string[] = []
  if (setup.frontColors > 0) parts.push(setup.frontCoverage == null ? '—' : `${setup.frontCoverage}%`)
  if (setup.backColors > 0) parts.push(setup.backCoverage == null ? '—' : `${setup.backCoverage}%`)
  return parts.length ? `cobertura ${parts.join('/')}` : ''
}

/**
 * Faces impressas sem cobertura informada. A cobertura é obrigatória: sem ela não há como
 * dimensionar a tinta, e o orçamento sairia barato demais sem ninguém perceber.
 */
export function coverageIssues(setup: PrintingSheetSetup): string[] {
  const issues: string[] = []
  if (setup.frontColors > 0 && !setup.frontCoverage) issues.push('frente')
  if (setup.backColors > 0 && !setup.backCoverage) issues.push('verso')
  return issues
}

/**
 * Frente e verso podem sair da MESMA chapa, em tira/retira (atividade 041)? Só com os lados iguais em
 * cores: mesmo número de cores e as mesmas tintas — a chapa é uma só e passa pelos mesmos tinteiros
 * nas duas voltas. A cobertura pode ser diferente.
 *
 * É só a condição da FOLHA: o motor ainda confere a máquina (offset) e as aplicações do formato
 * (pares), e cai para frente e verso quando não dá.
 */
export function allowsWorkAndTurn(setup: PrintingSheetSetup): boolean {
  if (setup.frontColors <= 0 || setup.frontColors !== setup.backColors) return false
  const front = new Set(setup.frontInkIds)
  const back = new Set(setup.backInkIds)
  return front.size === back.size && [...front].every((id) => back.has(id))
}

/** O que vai para o motor: a escolha, com tira/retira como padrão — ou nada, quando não é pergunta. */
export function duplexModeFor(setup: PrintingSheetSetup): 'WORK_AND_TURN' | 'SHEETWISE' | null {
  if (!allowsWorkAndTurn(setup)) return null
  return setup.duplexMode ?? 'WORK_AND_TURN'
}

/** Configuração de uma folha numa etapa que ainda não a configurou. */
export function defaultSheetSetup(): PrintingSheetSetup {
  // Começa com a frente em 1 cor; quem não imprime esta folha nesta etapa zera as duas faces.
  // A cobertura nasce VAZIA: é obrigatória, e um default silencioso erraria a tinta do trabalho.
  return { frontColors: 1, backColors: 0, frontInkIds: [], backInkIds: [], frontCoverage: null, backCoverage: null }
}

/** O que a etapa faz com esta folha (zeros quando a etapa ainda não a configurou). */
export function setupFor(step: QuoteStep, sheet: QuoteSheet): PrintingSheetSetup {
  return (
    step.printing?.bySheet[sheet.uid] ??
    { frontColors: 0, backColors: 0, frontInkIds: [], backInkIds: [], frontCoverage: 0, backCoverage: 0 }
  )
}

/**
 * Quantas folhas desta via/lâmina/capa a encomenda consome.
 *
 * É aqui que jogos × vias aparece: cada via entra UMA VEZ POR JOGO, então um bloco de 50 jogos
 * consome 50 folhas de cada via — e a quantidade multiplica isso. Capa e lâmina entram uma vez por
 * unidade produzida.
 */
export function sheetsForSheet(product: QuoteProduct, sheet: QuoteSheet): number {
  const runs = product.quantity ?? 0
  if (sheet.kind === 'COVER') return runs
  if (product.structure === 'BLADE') return runs
  return runs * (product.sets || 0)
}

/**
 * A folha é impressa NESTA ETAPA? Cores zero nas duas faces significa que ela não passa pela
 * máquina desta vez — a via de papel colorido, a capa de trás em branco, ou uma via que não
 * recebe a segunda impressão.
 */
export function isSheetPrinted(sheet: QuoteSheet, setup: PrintingSheetSetup): boolean {
  return setup.frontColors + setup.backColors > 0
}

/** Faces efetivamente impressas, derivadas das cores (0 cores = face não roda). */
export function printedSides(setup: PrintingSheetSetup): number {
  return (setup.frontColors > 0 ? 1 : 0) + (setup.backColors > 0 ? 1 : 0)
}

/**
 * Pendências de tinta da folha nesta etapa: a quantidade de tintas escolhidas tem que bater com a
 * quantidade de cores de cada face. 4 cores na frente = 4 tintas na frente.
 */
export function inkIssues(setup: PrintingSheetSetup): string[] {
  const issues: string[] = []
  if (setup.frontColors !== setup.frontInkIds.length) {
    issues.push(`frente: ${setup.frontInkIds.length} de ${setup.frontColors} tinta(s)`)
  }
  if (setup.backColors !== setup.backInkIds.length) {
    issues.push(`verso: ${setup.backInkIds.length} de ${setup.backColors} tinta(s)`)
  }
  return issues
}

/** Folhas por unidade produzida (por bloco ou por peça). */
export function sheetsPerUnit(product: QuoteProduct): number {
  const covers = coverCount(product)
  if (product.structure === 'BLADE') return (product.blades || 0) + covers
  return (product.sets || 0) * (product.vias || 0) + covers
}

/**
 * A folha SEGUE o formato de impressão da via 1 (atividade 039)?
 *
 * No bloco, as vias e a capa são cortadas, impressas e refiladas como um jogo só: quem escolhe o
 * formato é a via 1, e o motor põe as demais no mesmo (ou no mais próximo, quando o papel não existe
 * naquela folha inteira). Por isso só a via 1 oferece a escolha de formato. Em lâminas, cada uma
 * escolhe o seu.
 */
export function followsFirstVia(product: QuoteProduct, sheet: QuoteSheet): boolean {
  if (product.structure !== 'BLOCK') return false
  const firstVia = Math.min(...product.sheets.filter((s) => s.kind === 'VIA').map((s) => s.index))
  return !(sheet.kind === 'VIA' && sheet.index === firstVia)
}

/**
 * Um formato sempre aparece com o SEU NÚMERO: "32x22 (F9)".
 *
 * O número é o que manda no cálculo — é dele que saem as aplicações por folha e as descidas de faca
 * —, e é por ele que a gráfica se refere ao formato. O tamanho sozinho não diz em quantas partes a
 * folha inteira foi dividida.
 */
export function formatLabel(name: string, formatNumber: number): string {
  return `${name} (F${formatNumber})`
}

/**
 * TIRAGEM: o total de folhas IMPRESSAS do produto, somando todas as vias/lâminas e capas.
 *
 * É o termo do métier gráfico, e não se confunde com a QUANTIDADE encomendada nem com as folhas do
 * produto: 10 blocos de 50 jogos com 2 vias são 1.000 folhas do produto, mas o formato de impressão
 * comporta 4 aplicações — 125 folhas por via, 250 de tiragem.
 *
 * Conta as folhas líquidas, sem a quebra de acerto: a quebra é papel que a máquina come, não
 * trabalho entregue.
 */
export function printRun(cost: ProductCostingResponse | null | undefined): number {
  if (!cost) return 0
  return cost.sheets.reduce((total, sheet) => total + sheet.chosen.printSheetsNet, 0)
}

/** Etapas de impressão do produto, na ordem em que o usuário as ativou. */
export function printingSteps(product: QuoteProduct): QuoteStep[] {
  return product.steps.filter((step) => step.printing)
}

/** Impressora que a ETAPA atribui a uma folha, respeitando "por folha" e "capas à parte". */
export function machineForSheet(step: QuoteStep, sheet: QuoteSheet): number | null {
  const printing = step.printing
  if (!printing) return null
  if (sheet.kind === 'COVER' && printing.separateCovers) return printing.coverMachineId
  if (printing.perSheet) return printing.machineIdBySheet[sheet.uid] ?? null
  return printing.machineId
}

/**
 * IGNORAR A PINÇA (atividade 051) desta folha: no mesmo escopo da impressora — capas separadas,
 * impressora por folha ou a do produto. Rascunho antigo, sem o campo, não ignora.
 */
export function ignoreGripForSheet(step: QuoteStep, sheet: QuoteSheet): boolean {
  const printing = step.printing
  if (!printing) return false
  if (sheet.kind === 'COVER' && printing.separateCovers) return printing.coverIgnoreGrip === true
  if (printing.perSheet) return printing.ignoreGripBySheet?.[sheet.uid] === true
  return printing.ignoreGrip === true
}

/**
 * AS CHAPAS QUE A IMPRESSÃO PODE USAR (atividade 034): as chapas da impressora escolhida.
 *
 * Não é "toda chapa do tipo que a máquina aceita" — é a lista que a própria impressora declara no
 * cadastro dela. A chapa é comprada para a máquina, e a de outra não entra nesta; oferecer o estoque
 * inteiro era oferecer matriz que aquela impressora não usa.
 *
 * A digital não usa matriz: devolve vazio, e a tela não pergunta nada.
 */
export function platesForMachine(
  machine: MachineKeyValue | undefined,
  plates: SupplyKeyValue[]
): SupplyKeyValue[] {
  if (!machine || machine.machineType === 'DIGITAL') return []
  const daMaquina = machine.plateSupplyIds ?? []
  return plates.filter((plate) => daMaquina.includes(plate.id))
}

/** Uma impressora offset em uso na etapa, com as chapas dela e a escolhida. */
export interface MachinePlates {
  machine: MachineKeyValue
  options: SupplyKeyValue[]
  chosen: SupplyKeyValue | null
  /** Tem mais de uma chapa e nenhuma (válida) escolhida: segura o cálculo. */
  missing: boolean
}

/**
 * AS CHAPAS DAS IMPRESSORAS QUE A ETAPA REALMENTE USA — a do produto, a de cada via e a da capa.
 *
 * Sai de [machineForSheet], folha a folha: olhar só a impressora do produto fazia a tela seguir
 * perguntando a chapa da Sakurai II depois de a via ter ido para a 466.
 */
export function platesInUse(
  product: QuoteProduct,
  step: QuoteStep,
  findMachine: (id: number | null) => MachineKeyValue | undefined,
  plates: SupplyKeyValue[],
): MachinePlates[] {
  const ids = new Set<number>()
  for (const sheet of product.sheets) {
    if (!coverIsPrinted(product, sheet) || !isSheetPrinted(sheet, setupFor(step, sheet))) continue
    const id = machineForSheet(step, sheet)
    if (id != null) ids.add(id)
  }
  return [...ids].flatMap((id) => {
    const machine = findMachine(id)
    if (!machine || machine.machineType !== 'OFFSET') return []
    const options = platesForMachine(machine, plates)
    const chosenId = step.printing?.plateIdByMachine?.[id]
    const chosen = options.length === 1 ? options[0]! : (options.find((plate) => plate.id === chosenId) ?? null)
    return [{ machine, options, chosen, missing: options.length > 1 && chosen === null }]
  })
}

/** Formatação monetária em reais — usada em toda a tela de orçamento. */
export function brl(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

/** "Chapa CTP 66x96 — R$ 40,00": o nome não decide nada na escolha da chapa; o preço decide. */
export function plateLabel(plate: SupplyKeyValue): string {
  return plate.unitCost == null ? plate.value : `${plate.value} — ${brl(plate.unitCost)}`
}

/**
 * A SEQUÊNCIA NUMERADA, escrita como sai do numerador (atividade 036).
 *
 * "000001 a 000010", não "1 a 10": é assim que o número aparece na folha, e é assim que a produção
 * confere a primeira. Os dígitos que o cadastro pede são justamente o que se vê aqui.
 */
/**
 * Quantos números a numeração gasta (atividade 040): um por JOGO no bloco, um por peça na lâmina.
 * 56 talões de 50 jogos são 2.800 números — de 19601 a 22400, não a 19656.
 */
export function numberedUnits(product: Pick<QuoteProduct, 'structure' | 'quantity' | 'sets'>): number {
  const quantity = product.quantity ?? 0
  return product.structure === 'BLOCK' ? quantity * (product.sets || 0) : quantity
}

export function numberingRange(numbering: QuoteNumberingResponse): string {
  const pad = (n: number) => String(n).padStart(numbering.digits, '0')
  return `${pad(numbering.startNumber)} a ${pad(numbering.lastNumber)}`
}
