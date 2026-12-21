<script setup lang="ts">
/**
 * ORDENS DE SERVIÇO (atividade 052): a grade pelo código, da mais recente para a mais antiga, com
 * busca por código, cliente ou produto. O administrador ajusta daqui o próximo código — para
 * continuar a numeração do Soset (a próxima depois da AL0776 é a AL0777).
 */
import { computed, ref } from 'vue'
import Modal from '@/components/ui/Modal.vue'
import { useServiceOrders } from '@/composables/useServiceOrders'
import { useToast } from '@/composables/useToast'
import { useAuthStore } from '@/stores/auth'
import type { ServiceOrderRow } from '@/types/ServiceOrder'
import { extractApiError } from '@/utils/apiError'
import { brl } from '@/utils/quoteModel'

definePageMeta({ middleware: 'auth' })

const auth = useAuthStore()
const toast = useToast()
const serviceOrders = useServiceOrders()

const PAGE_SIZE = 20
const items = ref<ServiceOrderRow[]>([])
const page = ref(0)
const totalItems = ref(0)
const totalPages = ref(0)
const search = ref('')
const loading = ref(false)
const listError = ref<string | null>(null)
const hasCompany = computed(() => !!auth.activeCompanyId)

let requestVersion = 0
const refresh = async () => {
  if (!hasCompany.value) return
  const version = ++requestVersion
  loading.value = true
  listError.value = null
  try {
    const res = await serviceOrders.listPage({ page: page.value, size: PAGE_SIZE, search: search.value.trim() })
    if (version !== requestVersion) return
    items.value = res.items
    totalItems.value = res.totalItems
    totalPages.value = res.totalPages
  } catch (err) {
    if (version === requestVersion) listError.value = extractApiError(err, 'Falha ao carregar as ordens de serviço.')
  } finally {
    if (version === requestVersion) loading.value = false
  }
}

onMounted(refresh)
let searchTimer: ReturnType<typeof setTimeout> | undefined
watch(search, () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => { page.value = 0; refresh() }, 300)
})
onBeforeUnmount(() => clearTimeout(searchTimer))

const goToPage = (next: number) => {
  if (next < 0 || next >= totalPages.value) return
  page.value = next
  refresh()
}

const dateOf = (iso: string | null) => (iso ? new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString('pt-BR') : '—')

// ---- Próximo código ----
const codeOpen = ref(false)
const currentNext = ref('')
const nextCodeInput = ref('')
const codeSaving = ref(false)
const codeError = ref<string | null>(null)

const openCode = async () => {
  codeError.value = null
  codeOpen.value = true
  try {
    currentNext.value = await serviceOrders.getNextCode()
    nextCodeInput.value = currentNext.value
  } catch (err) {
    codeError.value = extractApiError(err, 'Não foi possível ler o próximo código.')
  }
}

const saveCode = async () => {
  codeSaving.value = true
  codeError.value = null
  try {
    const saved = await serviceOrders.setNextCode(nextCodeInput.value.trim().toUpperCase())
    toast.success(`A próxima OS será a ${saved}.`)
    codeOpen.value = false
  } catch (err) {
    codeError.value = extractApiError(err, 'Não foi possível mudar o próximo código.')
  } finally {
    codeSaving.value = false
  }
}
</script>

<template>
  <div class="space-y-6">
    <header class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold text-slate-900 dark:text-white">Ordens de serviço</h1>
        <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">Rascunhos das OS, da mais recente à mais antiga.</p>
      </div>
      <div v-if="hasCompany" class="flex gap-2">
        <button v-if="auth.canManageActiveCompany" type="button" class="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700" @click="openCode">
          Próximo código
        </button>
        <NuxtLink to="/ordens-servico/nova" class="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-md shadow-indigo-500/20 hover:bg-indigo-700">
          <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" /></svg>
          Nova OS
        </NuxtLink>
      </div>
    </header>

    <div v-if="!hasCompany" class="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-900/30 dark:text-amber-200">
      Selecione uma empresa para ver as ordens de serviço.
    </div>

    <template v-else>
      <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800" role="search">
        <label for="os-search" class="sr-only">Buscar OS</label>
        <input id="os-search" v-model="search" type="search" placeholder="Buscar por código, cliente ou produto" class="block w-full rounded-lg border border-slate-300 bg-slate-50 p-2 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-700 dark:text-white" />
      </div>

      <div class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
        <div v-if="loading" class="p-6 text-sm text-slate-500 dark:text-slate-400">Carregando...</div>
        <div v-else-if="listError" class="bg-rose-50 p-6 text-sm text-rose-700 dark:bg-rose-900/20 dark:text-rose-300">{{ listError }}</div>
        <div v-else-if="items.length === 0" class="p-8 text-center text-sm text-slate-500 dark:text-slate-400">Nenhuma ordem de serviço.</div>
        <div v-else class="overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead class="bg-slate-50/50 text-xs uppercase text-slate-700 dark:bg-slate-700/50 dark:text-slate-300">
              <tr>
                <th class="px-5 py-3 font-semibold">Código</th>
                <th class="px-5 py-3 font-semibold">Cliente</th>
                <th class="px-5 py-3 font-semibold">Serviço</th>
                <th class="px-5 py-3 font-semibold">Origem</th>
                <th class="px-5 py-3 text-right font-semibold">Total</th>
                <th class="px-5 py-3 font-semibold">Entrada</th>
                <th class="px-5 py-3 font-semibold">Entrega</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-700/50">
              <tr v-for="row in items" :key="row.id" class="cursor-pointer hover:bg-slate-50/80 dark:hover:bg-slate-700/30" @click="navigateTo(`/ordens-servico/${row.id}`)">
                <td class="px-5 py-3 font-semibold tabular-nums">
                  <NuxtLink :to="`/ordens-servico/${row.id}`" class="text-indigo-700 hover:underline dark:text-indigo-300" @click.stop>{{ row.code }}</NuxtLink>
                </td>
                <td class="px-5 py-3 text-slate-800 dark:text-slate-100">{{ row.clientName }}</td>
                <td class="px-5 py-3 text-slate-700 dark:text-slate-200">{{ row.description }}</td>
                <td class="px-5 py-3 text-slate-600 dark:text-slate-300">{{ row.origin === 'QUOTE' ? `Orç. nº ${row.quoteNumber}` : 'Direta' }}</td>
                <td class="px-5 py-3 text-right font-medium tabular-nums text-slate-900 dark:text-white">{{ brl(row.total) }}</td>
                <td class="px-5 py-3 text-slate-600 dark:text-slate-300">{{ dateOf(row.entryDate) }}</td>
                <td class="px-5 py-3 text-slate-600 dark:text-slate-300">{{ dateOf(row.dueDate) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-if="!loading && !listError && totalPages > 1" class="flex items-center justify-between border-t border-slate-100 px-5 py-3 dark:border-slate-700/50">
          <span class="text-xs text-slate-500 dark:text-slate-400">{{ totalItems }} OS — página {{ page + 1 }} de {{ totalPages }}</span>
          <div class="flex gap-2">
            <button type="button" :disabled="page === 0" class="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700" @click="goToPage(page - 1)">Anterior</button>
            <button type="button" :disabled="page + 1 >= totalPages" class="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700" @click="goToPage(page + 1)">Próxima</button>
          </div>
        </div>
      </div>
    </template>

    <Modal :is-open="codeOpen" title="Próximo código de OS" size="md" @close="codeOpen = false">
      <form class="space-y-4" @submit.prevent="saveCode">
        <p class="text-sm text-slate-600 dark:text-slate-300">
          Os códigos seguem AA0001 … AA9999, AB0001… Só avança: um código já usado nunca volta.
          <template v-if="currentNext"> Hoje a próxima é a <strong>{{ currentNext }}</strong>.</template>
        </p>
        <div>
          <label for="os-next-code" class="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">Próxima OS</label>
          <input id="os-next-code" v-model="nextCodeInput" type="text" maxlength="6" placeholder="AL0777" class="block w-full rounded-lg border border-slate-300 bg-slate-50 p-2.5 text-sm uppercase text-slate-900 dark:border-slate-600 dark:bg-slate-700 dark:text-white" />
        </div>
        <p v-if="codeError" class="text-sm text-rose-700 dark:text-rose-300" role="alert">{{ codeError }}</p>
        <div class="flex justify-end gap-2">
          <button type="button" class="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700" @click="codeOpen = false">Cancelar</button>
          <button type="submit" :disabled="codeSaving || !/^[A-Za-z]{2}\d{4}$/.test(nextCodeInput.trim())" class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50">Salvar</button>
        </div>
      </form>
    </Modal>
  </div>
</template>
