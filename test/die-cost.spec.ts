import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, expect, it, vi } from 'vitest'

vi.mock('@/composables/useQuoteCatalogs', () => ({
  useQuoteCatalogs: () => ({ findActivity: (id: number) => ({ id, value: 'Corte e Vinco', type: 'FINISHING' }) }),
}))

const { useQuoteDraftStore } = await import('@/stores/quoteDraft')

beforeEach(() => setActivePinia(createPinia()))

/** O valor da faca vai ao cálculo só quando ela é comprada para o trabalho. */
it('envia o valor da faca, e o descarta quando a faca é do cliente', () => {
  const store = useQuoteDraftStore()
  store.startNew()
  store.addStep(63)
  const parameters = store.draft!.steps[0]!.parameters
  const sent = () => store.toPayload(store.draft!).steps[0]!.parameters!.dieCost

  expect(sent()).toBeNull()
  parameters.dieCost = 350
  expect(sent()).toBe(350)
  parameters.customerOwnsDie = true
  expect(sent()).toBeNull()
  parameters.customerOwnsDie = false
  expect(sent()).toBe(350)
})
