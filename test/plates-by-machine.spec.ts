import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { MachineKeyValue } from '@/types/Machine'
import type { SupplyKeyValue } from '@/types/Supply'
import { platesInUse } from '@/utils/quoteModel'

vi.mock('@/composables/useQuoteCatalogs', () => ({
  useQuoteCatalogs: () => ({ findActivity: (id: number) => ({ id, value: 'Impressão', type: 'PRINTING' }) }),
}))

const { useQuoteDraftStore, withProductDefaults } = await import('@/stores/quoteDraft')

const SII = 3
const S466 = 18
const RICOH = 19
const plate = (id: number, value: string, unitCost: number) =>
  ({ id, value, unitCost, type: 'PLATE', unitOfMeasure: 'UNIT', plateType: 'CTP', active: true }) as SupplyKeyValue
const plates = [plate(4, '58 CTP', 40), plate(6, '58 Laser', 29.89), plate(2, '466 CTP', 41.69), plate(5, '466 Fotolito', 100.8)]
const machines: MachineKeyValue[] = [
  { id: SII, value: 'Sakurai II', machineType: 'OFFSET', active: true, plateSupplyIds: [4, 6] },
  { id: S466, value: 'Sakurai 466', machineType: 'OFFSET', active: true, plateSupplyIds: [2, 5] },
  { id: RICOH, value: 'Ricoh 7200', machineType: 'DIGITAL', active: true },
]
const findMachine = (id: number | null) => machines.find((m) => m.id === id)

/** A chapa é da impressora: trocá-la troca a pergunta (orçamento 13, "Porta Exames"). */
describe('chapa por impressora', () => {
  beforeEach(() => setActivePinia(createPinia()))

  const open = () => {
    const store = useQuoteDraftStore()
    store.startNew()
    store.addStep(27)
    const draft = store.draft!
    const step = draft.steps[0]!
    const sheet = draft.sheets[0]!
    Object.assign(step.printing!.bySheet[sheet.uid]!, { frontColors: 4, frontCoverage: 40 })
    const inUse = () => platesInUse(store.draft!, store.draft!.steps[0]!, findMachine, plates)
    const sent = () => store.toPayload(store.draft!).steps[0]!.printing!.sheets[0]!
    return { store, step, sheet, inUse, sent }
  }

  it('trocar a impressora do produto pede a chapa da nova, e não envia a da antiga', () => {
    const { store, step, inUse, sent } = open()
    store.setMachine(step.uid, 'PRODUCT', SII)
    store.setPlate(step.uid, SII, 4)
    expect(sent().plateSupplyId).toBe(4)

    store.setMachine(step.uid, 'PRODUCT', S466)
    expect(inUse().map((p) => [p.machine.id, p.options.map((o) => o.id), p.missing])).toEqual([[S466, [2, 5], true]])
    expect(sent().plateSupplyId).toBeNull()

    store.setPlate(step.uid, S466, 5)
    expect(inUse()[0]!.missing).toBe(false)
    expect(sent().plateSupplyId).toBe(5)
  })

  it('com impressora por via, a pergunta é a da impressora da via — não a do produto', () => {
    const { store, step, sheet, inUse, sent } = open()
    store.setMachine(step.uid, 'PRODUCT', SII)
    store.setPlate(step.uid, SII, 4)
    step.printing!.perSheet = true
    store.setMachine(step.uid, sheet.uid, S466)

    expect(inUse().map((p) => p.machine.id)).toEqual([S466])
    expect(sent()).toMatchObject({ printingMachineId: S466, plateSupplyId: null })
  })

  it('digital não pergunta chapa', () => {
    const { store, step, inUse } = open()
    store.setMachine(step.uid, 'PRODUCT', RICOH)
    expect(inUse()).toEqual([])
  })

  it('rascunho antigo: a chapa única vira a da impressora do produto', () => {
    const { store, step } = open()
    Object.assign(step.printing!, { machineId: SII, plateSupplyId: 4 })
    const migrated = withProductDefaults(JSON.parse(JSON.stringify(store.draft!))).steps[0]!.printing!
    expect(migrated.plateIdByMachine).toEqual({ [SII]: 4 })
    expect(migrated).not.toHaveProperty('plateSupplyId')
  })
})

describe('vendedor do cliente no orçamento', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('entra sozinho e troca com o cliente, mas não derruba o escolhido à mão', () => {
    const store = useQuoteDraftStore()
    store.applyClientSeller(7)
    expect(store.sellerId).toBe(7)
    store.applyClientSeller(8)
    expect(store.sellerId).toBe(8)
    store.applyClientSeller(null)
    expect(store.sellerId).toBeNull()

    store.sellerId = 5
    store.applyClientSeller(8)
    expect(store.sellerId).toBe(5)
  })
})
