<script setup lang="ts">
/**
 * NOVA ORDEM DE SERVIÇO direta, sem orçamento (atividade 052): o formulário manual do legado, resumo
 * e salvar. O código (AA0001...) sai no salvar.
 */
import { ref } from 'vue'
import ServiceOrderForm from '@/components/forms/ServiceOrderForm.vue'
import { useServiceOrderFormData } from '@/composables/useServiceOrderFormData'
import { useServiceOrders } from '@/composables/useServiceOrders'
import { useToast } from '@/composables/useToast'
import { useAuthStore } from '@/stores/auth'
import type { ServiceOrderDraft } from '@/types/ServiceOrder'
import { extractApiError } from '@/utils/apiError'
import { emptyDraft, toPayload } from '@/utils/serviceOrder'

definePageMeta({ middleware: 'auth' })

const auth = useAuthStore()
const toast = useToast()
const serviceOrders = useServiceOrders()
const data = useServiceOrderFormData()

const initial = ref<ServiceOrderDraft>(emptyDraft())
const nextCode = ref<string | null>(null)
const saving = ref(false)
const saveError = ref<string | null>(null)
// Um id por tentativa de salvar: o duplo clique (ou a rede que repete) não cria duas OS.
const requestId = crypto.randomUUID()

onMounted(async () => {
  if (!auth.activeCompanyId) return
  data.loadCatalogs()
  try {
    nextCode.value = await serviceOrders.getNextCode()
  } catch {
    nextCode.value = null
  }
})

const save = async (draft: ServiceOrderDraft) => {
  saving.value = true
  saveError.value = null
  try {
    const created = await serviceOrders.create(toPayload(draft, requestId))
    toast.success(`OS ${created.code} salva.`)
    await navigateTo(`/ordens-servico/${created.id}`)
  } catch (err) {
    saveError.value = extractApiError(err, 'Não foi possível salvar a OS.')
    toast.error(saveError.value)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="space-y-5">
    <header>
      <NuxtLink to="/ordens-servico" class="text-sm text-indigo-700 hover:underline dark:text-indigo-300">← Ordens de serviço</NuxtLink>
      <h1 class="mt-1 text-2xl font-bold text-slate-900 dark:text-white">Nova OS</h1>
      <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
        OS direta, sem orçamento. <template v-if="nextCode">Será a <strong>{{ nextCode }}</strong>.</template>
      </p>
    </header>

    <div v-if="!auth.activeCompanyId" class="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-900/30 dark:text-amber-200">
      Selecione uma empresa para abrir uma OS.
    </div>
    <template v-else>
      <p v-if="data.catalogError.value" class="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-900/30 dark:text-amber-200">{{ data.catalogError.value }}</p>
      <p v-if="saveError" class="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-900/30 dark:text-rose-200" role="alert">{{ saveError }}</p>
      <ServiceOrderForm
        :initial="initial"
        :code="nextCode"
        :saving="saving"
        :selected-client="data.selectedClient.value"
        :client-results="data.clientSearch.results.value"
        :client-loading="data.clientSearch.loading.value"
        :client-error="data.clientSearch.error.value"
        :contacts="data.contacts.value"
        :addresses="data.addresses.value"
        :sellers="data.sellers.value"
        :client-seller-id="data.clientSellerId.value"
        :activities="data.activities.value"
        :machines="data.machines.value"
        :papers="data.papers.value"
        :models="data.models.value"
        @client-search="data.clientSearch.search"
        @client-select="data.selectClient"
        @save="save"
        @cancel="navigateTo('/ordens-servico')"
      />
    </template>
  </div>
</template>
