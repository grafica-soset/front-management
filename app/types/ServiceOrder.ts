/**
 * ORDEM DE SERVIÇO (atividade 052) — o rascunho com os dados de entrada do trabalho.
 *
 * Espelha `.docs/service-orders-api.md` do management-api. Medidas em mm canônicos; a tela mostra e
 * digita na unidade da empresa.
 */
import type { ActivityType } from './Activity'

export type ServiceOrderStatus = 'DRAFT'
export type ServiceOrderOrigin = 'DIRECT' | 'QUOTE'
export type ServiceOrderBilling = 'INVOICE' | 'RECEIPT'
export type ServiceOrderPayment = 'UPFRONT' | 'TO_ARRANGE' | 'DOWN_PAYMENT_AND_DELIVERY'
/** O "t/i" da ficha: só frente, F/V (cada lado com a sua chapa) ou T/R (tira/retira). */
export type ServiceOrderPrintSides = 'FRONT_ONLY' | 'SHEETWISE' | 'WORK_AND_TURN'
export type ServiceOrderStructure = 'BLADE' | 'BLOCK'

export interface ServiceOrderPrepress {
  finalArt: boolean
  bleed: boolean
  locateArt: boolean
  changeArt: boolean
  lineArt: boolean
  photos: boolean
  proof: boolean
  artLocation: string | null
  artSentBy: string | null
  plateNumber: string | null
  locatePlate: boolean
  destroyPlate: boolean
  notes: string | null
}

export interface ServiceOrderNumbering {
  startNumber: number
  endNumber: number | null
  units: number
  series: string | null
  letterpress: boolean
}

/** Uma linha de "Corte e Papel". */
export interface ServiceOrderPaper {
  id?: number | null
  position?: number
  destination: string | null
  paperId: number | null
  paperName: string
  wholeFormatName: string | null
  printFormatName: string | null
  applicationsPerSheet: number | null
  piecesPerSheet: number | null
  printSides: ServiceOrderPrintSides
  frontColors: number
  backColors: number
  colorsDescription: string | null
  wholeSheets: number | null
  printSheets: number | null
  machineId: number | null
  machineName: string | null
}

/** Uma ETAPA: atividade do cadastro, com máquina e instrução. Vira trabalho (em lotes) na produção. */
export interface ServiceOrderStep {
  id?: number | null
  position?: number
  activityId: number | null
  activityName?: string
  activityType?: ActivityType | null
  machineId: number | null
  machineName?: string | null
  quantity: number | null
  placement: string | null
  dieNumber: string | null
  instructions: string | null
}

export interface ServiceOrderProduct {
  id: number | null
  position?: number
  quoteProductId?: number | null
  name: string
  productModelId: number | null
  productModelName?: string | null
  typeName: string | null
  quantity: number | null
  unit: string
  pages: number | null
  widthMm: number | null
  heightMm: number | null
  closedWidthMm: number | null
  closedHeightMm: number | null
  structure: ServiceOrderStructure
  sets: number | null
  viaCount: number | null
  numbering: ServiceOrderNumbering | null
  prepress: ServiceOrderPrepress
  papers: ServiceOrderPaper[]
  steps: ServiceOrderStep[]
  packages: number | null
  weightKg: number | null
  packagingNotes: string | null
  unitPrice: number | null
  totalPrice?: number | null
  deliveryTerms: string | null
  notes: string | null
}

/** O que a tela edita: o corpo do POST/PUT sem `customerId` (o composable o põe). */
export interface ServiceOrderDraft {
  clientId: number | null
  contactId: number | null
  deliveryAddressId: number | null
  sellerId: number | null
  customerOrderNumber: string | null
  entryDate: string
  dueDate: string | null
  billing: ServiceOrderBilling | null
  payment: ServiceOrderPayment | null
  paymentNotes: string | null
  notes: string | null
  products: ServiceOrderProduct[]
}

export interface SaveServiceOrderRequest extends Omit<ServiceOrderDraft, 'clientId'> {
  customerId: number
  clientId: number
  requestId?: string | null
}

export interface ServiceOrder extends ServiceOrderDraft {
  id: number
  customerId: number
  code: string
  status: ServiceOrderStatus
  origin: ServiceOrderOrigin
  quoteId: number | null
  quoteNumber: number | null
  clientId: number
  clientName: string | null
  sellerName: string | null
  total: number
  createdByName: string | null
  createdAt: string | null
  updatedAt: string | null
}

export interface ServiceOrderRow {
  id: number
  code: string
  status: ServiceOrderStatus
  origin: ServiceOrderOrigin
  quoteId: number | null
  quoteNumber: number | null
  clientId: number
  clientName: string
  description: string
  productCount: number
  total: number
  entryDate: string
  dueDate: string | null
  createdAt: string
  updatedAt: string
}

export interface ServiceOrderPage {
  items: ServiceOrderRow[]
  page: number
  size: number
  totalItems: number
  totalPages: number
}

/** Papel do cadastro oferecido na linha de papel (o nome completo é o que vai para a OS). */
export interface ServiceOrderPaperOption {
  id: number
  name: string
}
