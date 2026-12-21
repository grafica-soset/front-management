import { describe, it, expect } from 'vitest'
import {
  paperColorsLabel,
  draftIssues,
  draftOf,
  draftTotal,
  emptyDraft,
  emptyPaper,
  emptyOrderProduct,
  prepressLabel,
  productTotal,
  structureLabel,
  toPayload,
  today,
} from '@/utils/serviceOrder'
import type { ServiceOrder, ServiceOrderDraft } from '@/types/ServiceOrder'

/** OS direta (atividade 052): o rascunho, o que vai para a API e o que impede salvar. */
function talao(): ServiceOrderDraft {
  const draft = emptyDraft(new Date(2026, 11, 18))
  draft.clientId = 41
  const p = draft.products[0]!
  p.name = ' Talão de Pedido '
  p.quantity = 20
  p.unitPrice = 18.5
  p.structure = 'BLOCK'
  p.sets = 50
  p.viaCount = 2
  p.papers[0] = { ...emptyPaper(), paperName: 'Apergaminhado 56', frontColors: 1 }
  return draft
}

describe('Rascunho da OS', () => {
  it('nasce com a data de hoje, um produto e uma linha de papel', () => {
    const draft = emptyDraft(new Date(2026, 11, 18))
    expect(draft.entryDate).toBe('2026-12-18')
    expect(draft.products).toHaveLength(1)
    expect(draft.products[0]!.papers).toHaveLength(1)
    expect(draft.products[0]!.unit).toBe('un')
    expect(today(new Date(2027, 0, 5))).toBe('2027-01-05')
  })

  it('o rascunho vazio diz o que falta', () => {
    const issues = draftIssues(emptyDraft())
    expect(issues).toContain('Escolha o cliente')
    expect(issues).toContain('Produto 1: todo produto precisa de nome')
    expect(issues).toContain('Produto 1: informe a quantidade')
  })

  it('talão completo pode salvar', () => {
    expect(draftIssues(talao())).toEqual([])
  })

  it('frente e verso sem cor no verso é recusado, como no servidor', () => {
    const draft = talao()
    draft.products[0]!.papers[0]!.printSides = 'SHEETWISE'
    draft.products[0]!.papers[0]!.backColors = 0
    expect(draftIssues(draft)).toContain('Talão de Pedido: impressão frente e verso precisa de cores no verso')
  })

  it('etapa sem atividade, formato pela metade e entrega antes da entrada', () => {
    const draft = talao()
    draft.products[0]!.steps.push({ activityId: null, machineId: null, quantity: null, placement: null, dieNumber: null, instructions: null })
    draft.products[0]!.widthMm = 150
    draft.dueDate = '2026-12-10'
    const issues = draftIssues(draft)
    expect(issues).toContain('Talão de Pedido: escolha a atividade de todas as etapas')
    expect(issues).toContain('Talão de Pedido: informe largura e altura do formato aberto')
    expect(issues).toContain('A entrega não pode ser antes da entrada')
  })
})

describe('Corpo do POST/PUT', () => {
  it('limpa textos, descarta linha de papel vazia e zera o verso de "só frente"', () => {
    const draft = talao()
    draft.customerOrderNumber = '   '
    draft.products[0]!.papers[0]!.backColors = 4
    draft.products[0]!.papers.push(emptyPaper())
    const payload = toPayload(draft, 'tentativa-1')
    expect(payload.customerOrderNumber).toBeNull()
    expect(payload.requestId).toBe('tentativa-1')
    expect(payload.products[0]!.name).toBe('Talão de Pedido')
    expect(payload.products[0]!.papers).toHaveLength(1)
    expect(payload.products[0]!.papers[0]!.backColors).toBe(0)
  })

  it('lâminas não mandam jogos nem vias; número vazio do input vira nulo', () => {
    const draft = talao()
    const p = draft.products[0]!
    p.structure = 'BLADE'
    ;(p as unknown as { pages: unknown }).pages = ''
    const payload = toPayload(draft)
    expect(payload.products[0]!.sets).toBeNull()
    expect(payload.products[0]!.viaCount).toBeNull()
    expect(payload.products[0]!.pages).toBeNull()
  })

  it('a OS gravada vira rascunho editável sem mexer na original', () => {
    const order = {
      ...talao(),
      id: 4, customerId: 3, code: 'AL0777', status: 'DRAFT', origin: 'QUOTE', quoteId: 31, quoteNumber: 12,
      clientId: 41, clientName: 'Cartório', sellerName: null, total: 370, createdByName: null, createdAt: null, updatedAt: null,
    } as ServiceOrder
    const draft = draftOf(order)
    draft.products[0]!.name = 'Outro'
    expect(order.products[0]!.name).toBe(' Talão de Pedido ')
    expect(draft.clientId).toBe(41)
  })
})

describe('Resumo', () => {
  it('total = unitário × quantidade, em centavos', () => {
    expect(productTotal({ unitPrice: 0.142, quantity: 5000 })).toBe(710)
    expect(productTotal({ unitPrice: null, quantity: 5000 })).toBeNull()
    const draft = talao()
    draft.products.push({ ...emptyOrderProduct(), name: 'Recibo', quantity: 10, unitPrice: 3.333 })
    expect(draftTotal(draft)).toBeCloseTo(403.33, 2)
  })

  it('cores, pré-impressão e estrutura como na ficha', () => {
    expect(paperColorsLabel({ frontColors: 4, backColors: 4, printSides: 'WORK_AND_TURN' })).toBe('4x4 T/R')
    expect(paperColorsLabel({ frontColors: 1, backColors: 3, printSides: 'FRONT_ONLY' })).toBe('1x0')
    const prepress = talao().products[0]!.prepress
    prepress.finalArt = true
    prepress.proof = true
    expect(prepressLabel(prepress)).toBe('Arte final, Prova')
    expect(structureLabel({ structure: 'BLOCK', sets: 50, viaCount: 2 })).toBe('Bloco: 50 jogos × 2 vias')
    expect(structureLabel({ structure: 'BLADE', sets: null, viaCount: null })).toBe('Lâminas')
  })
})
