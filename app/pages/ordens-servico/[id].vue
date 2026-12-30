<script setup lang="ts">
/**
 * A ORDEM DE SERVIÇO aberta (atividade 052): primeiro o resumo — é aqui que o "Gerar OS" do
 * orçamento aterrissa, com tudo importado. "Editar" abre o mesmo formulário da OS nova; salvar volta
 * ao resumo.
 */
import { computed, ref } from 'vue'
import ServiceOrderForm from '@/components/forms/ServiceOrderForm.vue'
import ServiceOrderSummary from '@/components/serviceOrders/ServiceOrderSummary.vue'
import { useServiceOrderFormData } from '@/composables/useServiceOrderFormData'
import { useServiceOrders } from '@/composables/useServiceOrders'
import { useToast } from '@/composables/useToast'
import type { ServiceOrder, ServiceOrderDraft } from '@/types/ServiceOrder'
import { extractApiError } from '@/utils/apiError'
import { draftOf, toPayload } from '@/utils/serviceOrder'

definePageMeta({ middleware: 'auth' })

const route = useRoute()
const toast = useToast()
const serviceOrders = useServiceOrders()
const data = useServiceOrderFormData()

const id = computed(() => Number(route.params.id))
const order = ref<ServiceOrder | null>(null)
const draft = ref<ServiceOrderDraft | null>(null)
const loading = ref(true)
const loadError = ref<string | null>(null)
const editing = ref(false)
const saving = ref(false)

const load = async () => {
  loading.value = true
  loadError.value = null
  try {
    order.value = await serviceOrders.getById(id.value)
    draft.value = draftOf(order.value)
    await data.loadClient(order.value.clientId)
  } catch (err) {
    loadError.value = extractApiError(err, 'Não foi possível abrir a OS.')
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  data.loadCatalogs()
  load()
})

const originLabel = computed(() =>
  order.value?.origin === 'QUOTE' && order.value.quoteNumber != null ? `orçamento nº ${order.value.quoteNumber}` : null,
)

const summaryNames = computed(() => {
  const o = order.value
  if (!o) return { clientName: null, contactName: null, addressLabel: null, sellerName: null }
  const address = data.addresses.value.find((a) => a.id === o.deliveryAddressId)
  return {
    clientName: o.clientName,
    contactName: data.contacts.value.find((c) => c.id === o.contactId)?.name ?? null,
    addressLabel: address ? [address.nickname, address.street, address.number, address.city].filter(Boolean).join(', ') : null,
    sellerName: o.sellerName,
  }
})

const save = async (edited: ServiceOrderDraft) => {
  saving.value = true
  try {
    order.value = await serviceOrders.update(id.value, toPayload(edited))
    draft.value = draftOf(order.value)
    editing.value = false
    toast.success(`OS ${order.value.code} salva.`)
    window.scrollTo({ top: 0 })
  } catch (err) {
    toast.error(extractApiError(err, 'Não foi possível salvar a OS.'))
  } finally {
    saving.value = false
  }
}

const remove = async () => {
  if (!order.value) return
  if (!window.confirm(`Excluir a OS ${order.value.code}? O código não será reaproveitado.`)) return
  try {
    await serviceOrders.remove(order.value.id)
    toast.success(`OS ${order.value.code} excluída.`)
    await navigateTo('/ordens-servico')
  } catch (err) {
    toast.error(extractApiError(err, 'Não foi possível excluir a OS.'))
  }
}

const cancelEdit = () => {
  if (order.value) draft.value = draftOf(order.value)
  editing.value = false
}
</script>

<template>
  <div class="space-y-5">
    <header class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <NuxtLink to="/ordens-servico" class="text-sm text-indigo-700 hover:underline dark:text-indigo-300">← Ordens de serviço</NuxtLink>
        <h1 class="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
          OS {{ order?.code ?? '' }}
          <span v-if="order" class="ml-2 rounded-full bg-slate-100 px-2.5 py-0.5 align-middle text-xs font-medium text-slate-700 dark:bg-slate-700 dark:text-slate-200">Rascunho</span>
        </h1>
        <p v-if="order" class="mt-1 text-sm text-slate-500 dark:text-slate-400">
          <template v-if="order.origin === 'QUOTE' && order.quoteId">
            Gerada do <NuxtLink :to="`/orcamentos/${order.quoteId}`" class="text-indigo-700 hover:underline dark:text-indigo-300">orçamento nº {{ order.quoteNumber }}</NuxtLink>
          </template>
          <template v-else>OS direta</template>
          <template v-if="order.createdByName"> · aberta por {{ order.createdByName }}</template>
        </p>
      </div>
      <div v-if="order && !editing" class="flex gap-2">
        <button type="button" class="rounded-lg border border-rose-200 px-4 py-2.5 text-sm font-medium text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-300 dark:hover:bg-slate-700" @click="remove">Excluir</button>
        <button type="button" class="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-md shadow-indigo-500/20 hover:bg-indigo-700" @click="editing = true">Editar</button>
      </div>
    </header>

    <div v-if="loading" class="text-sm text-slate-500 dark:text-slate-400">Carregando a OS...</div>
    <div v-else-if="loadError" class="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-900/30 dark:text-rose-200">{{ loadError }}</div>
    <template v-else-if="order && draft">
      <ServiceOrderSummary
        v-if="!editing"
        :draft="draft"
        :code="order.code"
        :origin-label="originLabel"
        v-bind="summaryNames"
        :activities="data.activities.value"
        :machines="data.machines.value"
        :models="data.models.value"
      />
      <ServiceOrderForm
        v-else
        :initial="draft"
        :code="order.code"
        :origin-label="originLabel"
        :saving="saving"
        :selected-client="data.selectedClient.value"
        :client-results="data.clientSearch.results.value"
        :client-loading="data.clientSearch.loading.value"
        :client-error="data.clientSearch.error.value"
        :contacts="data.contacts.value"
        :addresses="data.addresses.value"
        :sellers="data.sellers.value"
        :client-seller-id="data.clientSellerId.value"
        :saved-seller-name="order.sellerName"
        :activities="data.activities.value"
        :machines="data.machines.value"
        :papers="data.papers.value"
        :models="data.models.value"
        @client-search="data.clientSearch.search"
        @client-select="data.selectClient"
        @save="save"
        @cancel="cancelEdit"
      />
    </template>
  </div>
</template>
