/**
 * O que o formulário da OS (atividade 052) precisa do servidor: cadastros (atividades, máquinas,
 * papéis ativos da empresa, modelos, vendedores) e o cliente escolhido com contatos e endereços.
 * Compartilhado pela OS nova e pela edição; o formulário em si não chama API.
 */
import { ref } from 'vue'
import { useActivities } from '@/composables/useActivities'
import { useClients } from '@/composables/useClients'
import { useClientSearch } from '@/composables/useClientSearch'
import { useCustomerPapers } from '@/composables/useCustomerPapers'
import { useMachineCatalog } from '@/composables/useMachineCatalog'
import { useProductModels } from '@/composables/useProductModels'
import { useSellers } from '@/composables/useSellers'
import type { ActivityKeyValue } from '@/types/Activity'
import type { ClientAddress, ClientContact, ClientSearchItem } from '@/types/Client'
import type { MachineKeyValue } from '@/types/Machine'
import type { ProductModelKeyValue } from '@/types/ProductModel'
import type { SellerListItem } from '@/types/Seller'
import type { ServiceOrderPaperOption } from '@/types/ServiceOrder'

export function useServiceOrderFormData() {
  const clientsApi = useClients()
  const clientSearch = useClientSearch()

  const activities = ref<ActivityKeyValue[]>([])
  const machines = ref<MachineKeyValue[]>([])
  const papers = ref<ServiceOrderPaperOption[]>([])
  const models = ref<ProductModelKeyValue[]>([])
  const sellers = ref<SellerListItem[]>([])
  const catalogError = ref<string | null>(null)

  const selectedClient = ref<ClientSearchItem | null>(null)
  const contacts = ref<ClientContact[]>([])
  const addresses = ref<ClientAddress[]>([])
  /** O vendedor responsável pelo cliente recém-escolhido, se ativo. */
  const clientSellerId = ref<number | null>(null)

  /** Cada cadastro falha sozinho: sem um deles a OS ainda se digita (papel e máquina aceitam texto). */
  async function loadCatalogs() {
    const results = await Promise.allSettled([
      useActivities().listKeyValues(true),
      useMachineCatalog().listAll(true),
      useCustomerPapers().listCustomerPapers({ onlyActive: true }),
      useProductModels().listKeyValues(true),
      useSellers().list(),
    ])
    const [acts, machs, paps, mods, sells] = results
    if (acts.status === 'fulfilled') activities.value = acts.value
    if (machs.status === 'fulfilled') machines.value = machs.value
    if (paps.status === 'fulfilled') {
      papers.value = paps.value
        .map((e) => ({ id: e.paper.id, name: e.paper.longName || e.paper.code }))
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
    }
    if (mods.status === 'fulfilled') models.value = mods.value
    if (sells.status === 'fulfilled') sellers.value = sells.value
    catalogError.value = results.some((r) => r.status === 'rejected')
      ? 'Alguns cadastros não carregaram; recarregue a página se faltar alguma opção.'
      : null
  }

  /** Escolhe o cliente e traz contatos e endereços dele. */
  async function selectClient(client: ClientSearchItem | null) {
    selectedClient.value = client
    contacts.value = []
    addresses.value = []
    clientSellerId.value = null
    if (!client) return
    try {
      const full = await clientsApi.getById(client.id)
      if (selectedClient.value?.id !== client.id) return
      contacts.value = full.contacts
      addresses.value = full.addresses
      clientSellerId.value = sellers.value.some((s) => s.id === full.sellerId) ? (full.sellerId ?? null) : null
    } catch {
      // Sem a lista, a OS segue com o contato e o endereço principais.
    }
  }

  /** OS aberta: monta o cliente gravado a partir do id. */
  async function loadClient(clientId: number) {
    try {
      const c = await clientsApi.getById(clientId)
      selectedClient.value = {
        id: c.id,
        personType: c.personType,
        name: c.name,
        corporateName: c.corporateName ?? null,
        email: c.email ?? null,
        document: c.document,
      }
      contacts.value = c.contacts
      addresses.value = c.addresses
    } catch {
      selectedClient.value = null
    }
  }

  return {
    activities, machines, papers, models, sellers, catalogError,
    selectedClient, contacts, addresses, clientSellerId, clientSearch,
    loadCatalogs, selectClient, loadClient,
  }
}
