/**
 * Regras puras da ORDEM DE SERVIÇO (atividade 052): rascunho vazio, conversão da resposta para o
 * rascunho e do rascunho para o corpo do POST/PUT, validação (Zod, com as mesmas regras do servidor)
 * e os textos do resumo. Sem Nuxt: é testada em `test/service-order.spec.ts`.
 */
import { z } from 'zod'
import type {
  ServiceOrder,
  ServiceOrderBilling,
  ServiceOrderDraft,
  ServiceOrderPaper,
  ServiceOrderPayment,
  ServiceOrderPrepress,
  ServiceOrderPrintSides,
  ServiceOrderProduct,
  ServiceOrderStep,
} from '@/types/ServiceOrder'
import type { SaveServiceOrderPayload } from '@/composables/useServiceOrders'

export const BILLING_LABELS: Record<ServiceOrderBilling, string> = {
  INVOICE: 'NF-e',
  RECEIPT: 'Recibo',
}

export const PAYMENT_LABELS: Record<ServiceOrderPayment, string> = {
  UPFRONT: 'À vista',
  TO_ARRANGE: 'A combinar',
  DOWN_PAYMENT_AND_DELIVERY: 'Sinal + entrega',
}

/** t/i como na ficha do legado. */
export const PRINT_SIDES_LABELS: Record<ServiceOrderPrintSides, string> = {
  FRONT_ONLY: 'Só frente',
  SHEETWISE: 'F/V',
  WORK_AND_TURN: 'T/R',
}

/** Os checkboxes da pré-impressão, na ordem da ficha. */
export const PREPRESS_FLAGS: { key: keyof ServiceOrderPrepress; label: string }[] = [
  { key: 'finalArt', label: 'Arte final' },
  { key: 'bleed', label: 'Sangrado' },
  { key: 'locateArt', label: 'Localizar arte' },
  { key: 'changeArt', label: 'Alterar arte' },
  { key: 'lineArt', label: 'Traço' },
  { key: 'photos', label: 'Fotos' },
  { key: 'proof', label: 'Prova' },
  { key: 'locatePlate', label: 'Localizar chapa' },
  { key: 'destroyPlate', label: 'Destruir chapa' },
]

/** Data local de hoje no formato do input (AAAA-MM-DD). */
export function today(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function emptyPrepress(): ServiceOrderPrepress {
  return {
    finalArt: false, bleed: false, locateArt: false, changeArt: false, lineArt: false, photos: false,
    proof: false, artLocation: null, artSentBy: null, plateNumber: null, locatePlate: false,
    destroyPlate: false, notes: null,
  }
}

export function emptyPaper(): ServiceOrderPaper {
  return {
    destination: null, paperId: null, paperName: '', wholeFormatName: null, printFormatName: null,
    applicationsPerSheet: null, piecesPerSheet: null, printSides: 'FRONT_ONLY', frontColors: 1,
    backColors: 0, colorsDescription: null, wholeSheets: null, printSheets: null, machineId: null,
    machineName: null,
  }
}

export function emptyStep(): ServiceOrderStep {
  return { activityId: null, machineId: null, quantity: null, placement: null, dieNumber: null, instructions: null }
}

export function emptyOrderProduct(): ServiceOrderProduct {
  return {
    id: null, name: '', productModelId: null, typeName: null, quantity: null, unit: 'un', pages: null,
    widthMm: null, heightMm: null, closedWidthMm: null, closedHeightMm: null, structure: 'BLADE',
    sets: null, viaCount: null, numbering: null, prepress: emptyPrepress(), papers: [emptyPaper()],
    steps: [], packages: null, weightKg: null, packagingNotes: null, unitPrice: null,
    deliveryTerms: null, notes: null,
  }
}

export function emptyDraft(now: Date = new Date()): ServiceOrderDraft {
  return {
    clientId: null, contactId: null, deliveryAddressId: null, sellerId: null, customerOrderNumber: null,
    entryDate: today(now), dueDate: null, billing: null, payment: null, paymentNotes: null, notes: null,
    products: [emptyOrderProduct()],
  }
}

/** A OS gravada como rascunho editável (cópia profunda: a tela pode mexer à vontade). */
export function draftOf(order: ServiceOrder): ServiceOrderDraft {
  const copy = JSON.parse(JSON.stringify(order)) as ServiceOrder
  return {
    clientId: copy.clientId,
    contactId: copy.contactId,
    deliveryAddressId: copy.deliveryAddressId,
    sellerId: copy.sellerId,
    customerOrderNumber: copy.customerOrderNumber,
    entryDate: copy.entryDate,
    dueDate: copy.dueDate,
    billing: copy.billing,
    payment: copy.payment,
    paymentNotes: copy.paymentNotes,
    notes: copy.notes,
    products: copy.products.map((p) => ({ ...p, prepress: { ...emptyPrepress(), ...p.prepress } })),
  }
}

const blankToNull = (value: string | null | undefined) => {
  const t = value?.trim()
  return t ? t : null
}

/** Número de campo numérico: vazio (o input devolve '') vira nulo. */
const num = (value: unknown): number | null =>
  value === '' || value == null || Number.isNaN(Number(value)) ? null : Number(value)

/**
 * O corpo do POST/PUT. Tira o que é do servidor (posições, nomes copiados, totais) e normaliza
 * textos em branco e números vazios; linha de papel sem papel algum é descartada.
 */
export function toPayload(draft: ServiceOrderDraft, requestId?: string): SaveServiceOrderPayload {
  return {
    clientId: draft.clientId ?? 0,
    contactId: draft.contactId,
    deliveryAddressId: draft.deliveryAddressId,
    sellerId: draft.sellerId,
    customerOrderNumber: blankToNull(draft.customerOrderNumber),
    entryDate: draft.entryDate,
    dueDate: blankToNull(draft.dueDate),
    billing: draft.billing,
    payment: draft.payment,
    paymentNotes: blankToNull(draft.paymentNotes),
    notes: blankToNull(draft.notes),
    requestId: requestId ?? null,
    products: draft.products.map((p) => ({
      id: p.id,
      name: p.name.trim(),
      productModelId: p.productModelId,
      typeName: blankToNull(p.typeName),
      quantity: num(p.quantity),
      unit: blankToNull(p.unit) ?? 'un',
      pages: num(p.pages),
      widthMm: num(p.widthMm),
      heightMm: num(p.heightMm),
      closedWidthMm: num(p.closedWidthMm),
      closedHeightMm: num(p.closedHeightMm),
      structure: p.structure,
      sets: p.structure === 'BLOCK' ? num(p.sets) : null,
      viaCount: p.structure === 'BLOCK' ? num(p.viaCount) : null,
      numbering: p.numbering
        ? {
            startNumber: num(p.numbering.startNumber) ?? 0,
            endNumber: num(p.numbering.endNumber),
            units: num(p.numbering.units) ?? 1,
            series: blankToNull(p.numbering.series),
            letterpress: p.numbering.letterpress,
          }
        : null,
      prepress: {
        ...p.prepress,
        artLocation: blankToNull(p.prepress.artLocation),
        artSentBy: blankToNull(p.prepress.artSentBy),
        plateNumber: blankToNull(p.prepress.plateNumber),
        notes: blankToNull(p.prepress.notes),
      },
      papers: p.papers
        .filter((s) => s.paperName.trim() || s.paperId != null)
        .map((s) => ({
          destination: blankToNull(s.destination),
          paperId: s.paperId,
          paperName: s.paperName.trim(),
          wholeFormatName: blankToNull(s.wholeFormatName),
          printFormatName: blankToNull(s.printFormatName),
          applicationsPerSheet: num(s.applicationsPerSheet),
          piecesPerSheet: num(s.piecesPerSheet),
          printSides: s.printSides,
          frontColors: num(s.frontColors) ?? 0,
          backColors: s.printSides === 'FRONT_ONLY' ? 0 : num(s.backColors) ?? 0,
          colorsDescription: blankToNull(s.colorsDescription),
          wholeSheets: num(s.wholeSheets),
          printSheets: num(s.printSheets),
          machineId: s.machineId,
          machineName: s.machineId != null ? null : blankToNull(s.machineName),
        })),
      steps: p.steps.map((s) => ({
        activityId: s.activityId,
        machineId: s.machineId,
        quantity: num(s.quantity),
        placement: blankToNull(s.placement),
        dieNumber: blankToNull(s.dieNumber),
        instructions: blankToNull(s.instructions),
      })),
      packages: num(p.packages),
      weightKg: num(p.weightKg),
      packagingNotes: blankToNull(p.packagingNotes),
      unitPrice: num(p.unitPrice),
      deliveryTerms: blankToNull(p.deliveryTerms),
      notes: blankToNull(p.notes),
    })),
  } as SaveServiceOrderPayload
}

// ---- Validação: as mesmas regras do servidor, para o usuário ver antes de salvar ----

const optionalPositive = z.number().int().positive().nullable()

const paperSchema = z
  .object({
    paperName: z.string().min(1, 'informe o papel de todas as linhas de papel'),
    applicationsPerSheet: optionalPositive,
    piecesPerSheet: optionalPositive,
    printSides: z.enum(['FRONT_ONLY', 'SHEETWISE', 'WORK_AND_TURN']),
    frontColors: z.number().int().min(0).max(12, 'as cores vão de 0 a 12 por face'),
    backColors: z.number().int().min(0).max(12, 'as cores vão de 0 a 12 por face'),
  })
  .refine((s) => s.printSides === 'FRONT_ONLY' || s.backColors > 0, {
    message: 'impressão frente e verso precisa de cores no verso',
  })

const productSchema = z
  .object({
    name: z.string().min(1, 'todo produto precisa de nome'),
    quantity: z.number({ error: 'informe a quantidade' }).int().positive('a quantidade deve ser maior que zero'),
    widthMm: optionalPositive,
    heightMm: optionalPositive,
    closedWidthMm: optionalPositive,
    closedHeightMm: optionalPositive,
    numbering: z
      .object({ startNumber: z.number().min(0), endNumber: z.number().nullable(), units: z.number().int().min(1) })
      .refine((n) => n.endNumber == null || n.endNumber >= n.startNumber, { message: 'o número final é menor que o inicial' })
      .nullable(),
    papers: z.array(paperSchema),
    steps: z.array(z.object({ activityId: z.number({ error: 'escolha a atividade de todas as etapas' }) })),
    unitPrice: z.number().min(0, 'o preço unitário não pode ser negativo').nullable(),
  })

/**
 * Largura e altura andam juntas. Fora do schema de propósito: no Zod, a regra do objeto não roda
 * quando um campo dele já falhou, e o usuário só veria este erro depois de corrigir o outro.
 */
function pairIssues(product: { widthMm: number | null; heightMm: number | null; closedWidthMm: number | null; closedHeightMm: number | null }): string[] {
  const issues: string[] = []
  if ((product.widthMm == null) !== (product.heightMm == null)) issues.push('informe largura e altura do formato aberto')
  if ((product.closedWidthMm == null) !== (product.closedHeightMm == null)) issues.push('informe largura e altura do formato fechado')
  return issues
}

/**
 * O que impede salvar, em frases para a tela ("Talão de Pedido: informe a quantidade"). Vazio =
 * pode salvar. As linhas de papel em branco não contam (o payload as descarta).
 */
export function draftIssues(draft: ServiceOrderDraft): string[] {
  const issues: string[] = []
  if (!draft.clientId) issues.push('Escolha o cliente')
  if (!draft.entryDate) issues.push('Informe a data de entrada')
  if (draft.dueDate && draft.entryDate && draft.dueDate < draft.entryDate) {
    issues.push('A entrega não pode ser antes da entrada')
  }
  if (draft.products.length === 0) issues.push('A OS precisa de ao menos um produto')
  const payload = toPayload(draft)
  payload.products.forEach((product, index) => {
    const label = product.name || `Produto ${index + 1}`
    const result = productSchema.safeParse(product)
    const messages = [...(result.success ? [] : result.error.issues.map((i) => i.message)), ...pairIssues(product)]
    for (const message of new Set(messages)) issues.push(`${label}: ${message}`)
  })
  return issues
}

// ---- Resumo ----

/** "1.000" — números da ficha. */
export const intBR = (value: number | null | undefined) =>
  value == null ? '—' : value.toLocaleString('pt-BR', { maximumFractionDigits: 3 })

/** Cores da linha como na ficha: "4x4 T/R", "1x0". */
export function paperColorsLabel(paper: Pick<ServiceOrderPaper, 'frontColors' | 'backColors' | 'printSides'>): string {
  const back = paper.printSides === 'FRONT_ONLY' ? 0 : paper.backColors
  const sides = paper.printSides === 'FRONT_ONLY' ? '' : ` ${PRINT_SIDES_LABELS[paper.printSides]}`
  return `${paper.frontColors}x${back}${sides}`
}

/** Unitário × quantidade, como o servidor grava (2 casas). Nulo sem os dois. */
export function productTotal(product: Pick<ServiceOrderProduct, 'unitPrice' | 'quantity'>): number | null {
  const unit = num(product.unitPrice)
  const qty = num(product.quantity)
  if (unit == null || qty == null) return null
  return Math.round(unit * qty * 100) / 100
}

export function draftTotal(draft: Pick<ServiceOrderDraft, 'products'>): number {
  return draft.products.reduce((acc, p) => acc + (productTotal(p) ?? 0), 0)
}

/** Os marcados da pré-impressão, por extenso: "Arte final, Prova". */
export function prepressLabel(prepress: ServiceOrderPrepress): string {
  return PREPRESS_FLAGS.filter((f) => prepress[f.key] === true).map((f) => f.label).join(', ')
}

/** "Bloco: 50 jogos × 2 vias" / "Lâminas". */
export function structureLabel(product: Pick<ServiceOrderProduct, 'structure' | 'sets' | 'viaCount'>): string {
  if (product.structure === 'BLADE') return 'Lâminas'
  const parts = [product.sets ? `${product.sets} jogos` : null, product.viaCount ? `${product.viaCount} vias` : null]
    .filter(Boolean)
    .join(' × ')
  return parts ? `Bloco: ${parts}` : 'Bloco'
}
