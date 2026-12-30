<script setup lang="ts">
/**
 * FORMULÁRIO DA ORDEM DE SERVIÇO (atividade 052) — cabeçalho + produtos, e o RESUMO antes de salvar.
 *
 * Dois passos: "Dados" (o formulário manual do legado) e "Resumo" (a ficha lida de cima a baixo).
 * Salvar só existe no resumo — é a confirmação do rascunho.
 *
 * Formulário puro: recebe o rascunho inicial e os cadastros nas props, emite a busca de cliente e o
 * rascunho validado em `save`. Quem chama a API é a página.
 */
import { computed, ref, watch } from 'vue'
import ClientSearchCombobox from '@/components/clients/ClientSearchCombobox.vue'
import ServiceOrderProductForm from '@/components/forms/ServiceOrderProductForm.vue'
import ServiceOrderSummary from '@/components/serviceOrders/ServiceOrderSummary.vue'
import type { ActivityKeyValue } from '@/types/Activity'
import type { ClientAddress, ClientContact, ClientSearchItem } from '@/types/Client'
import type { MachineKeyValue } from '@/types/Machine'
import type { ProductModelKeyValue } from '@/types/ProductModel'
import type { SellerListItem } from '@/types/Seller'
import type { ServiceOrderDraft, ServiceOrderPaperOption as PaperOption } from '@/types/ServiceOrder'
import { brl } from '@/utils/quoteModel'
import {
  BILLING_LABELS,
  draftIssues,
  draftTotal,
  emptyOrderProduct,
  PAYMENT_LABELS,
} from '@/utils/serviceOrder'

const props = defineProps<{
  initial: ServiceOrderDraft
  code?: string | null
  originLabel?: string | null
  saving?: boolean
  /** O cliente escolhido (para mostrar) e o resultado da busca. */
  selectedClient: ClientSearchItem | null
  clientResults: ClientSearchItem[]
  clientLoading: boolean
  clientError: string | null
  contacts: ClientContact[]
  addresses: ClientAddress[]
  sellers: SellerListItem[]
  /** Vendedor responsável pelo cliente escolhido: entra se o campo está vazio. */
  clientSellerId?: number | null
  /** Nome do vendedor gravado, caso ele já não esteja entre os ativos. */
  savedSellerName?: string | null
  activities: ActivityKeyValue[]
  machines: MachineKeyValue[]
  papers: PaperOption[]
  models: ProductModelKeyValue[]
}>()

const emit = defineEmits<{
  (e: 'client-search', term: string): void
  (e: 'client-select', client: ClientSearchItem | null): void
  (e: 'save', draft: ServiceOrderDraft): void
  (e: 'cancel'): void
}>()

const draft = ref<ServiceOrderDraft>(JSON.parse(JSON.stringify(props.initial)))
watch(() => props.initial, (value) => { draft.value = JSON.parse(JSON.stringify(value)) })

// Contato e endereço do cliente: trocou de cliente, os dele.
watch(
  () => props.selectedClient?.id,
  (id, previous) => {
    if (previous !== undefined && id !== previous) {
      draft.value.contactId = null
      draft.value.deliveryAddressId = null
    }
    draft.value.clientId = id ?? null
  },
)
watch(
  () => props.contacts,
  (contacts) => {
    if (draft.value.contactId == null) draft.value.contactId = contacts.find((c) => c.primary)?.id ?? null
  },
)

// O vendedor do cliente entra sozinho; o escolhido à mão fica.
let sellerFromClient: number | null = null
watch(
  () => props.clientSellerId,
  (id) => {
    if (draft.value.sellerId != null && draft.value.sellerId !== sellerFromClient) return
    draft.value.sellerId = id ?? null
    sellerFromClient = id ?? null
  },
)

const step = ref<'form' | 'summary'>('form')
const activeProduct = ref(0)

const addProduct = () => {
  draft.value.products.push(emptyOrderProduct())
  activeProduct.value = draft.value.products.length - 1
}
const removeProduct = (index: number) => {
  if (draft.value.products.length === 1) return
  if (!window.confirm(`Remover o produto "${draft.value.products[index]?.name || index + 1}"?`)) return
  draft.value.products.splice(index, 1)
  activeProduct.value = Math.min(activeProduct.value, draft.value.products.length - 1)
}

const issues = computed(() => draftIssues(draft.value))
const showIssues = ref(false)
const goToSummary = () => {
  showIssues.value = true
  if (issues.value.length === 0) {
    step.value = 'summary'
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

const sellerOptions = computed(() => {
  const id = draft.value.sellerId
  if (id == null || props.sellers.some((s) => s.id === id)) return props.sellers
  return [{ id, name: props.savedSellerName ?? 'Vendedor atual' }, ...props.sellers]
})

const contactLabel = (c: ClientContact) => [c.name, c.position, c.primary ? 'principal' : null].filter(Boolean).join(' · ')
const addressLabel = (a: ClientAddress) =>
  [a.nickname, [a.street, a.number].filter(Boolean).join(', '), a.neighborhood, a.city && a.state ? `${a.city}/${a.state}` : a.city]
    .filter(Boolean)
    .join(' — ')

const summaryNames = computed(() => ({
  clientName: props.selectedClient?.name ?? null,
  contactName: props.contacts.find((c) => c.id === draft.value.contactId)?.name ?? null,
  addressLabel: (() => {
    const a = props.addresses.find((x) => x.id === draft.value.deliveryAddressId)
    return a ? addressLabel(a) : null
  })(),
  sellerName: sellerOptions.value.find((s) => s.id === draft.value.sellerId)?.name ?? null,
}))

const total = computed(() => draftTotal(draft.value))

const inputClass =
  'block w-full rounded-lg border border-slate-300 bg-slate-50 p-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:ring-indigo-600 disabled:opacity-60 dark:border-slate-600 dark:bg-slate-700 dark:text-white'
const labelClass = 'mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200'
const cardClass = 'rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800'
</script>

<template>
  <div class="space-y-5">
    <ol class="flex items-center gap-2 text-sm" aria-label="Passos">
      <li :class="step === 'form' ? 'font-semibold text-indigo-700 dark:text-indigo-300' : 'text-slate-500'">1. Dados</li>
      <li class="text-slate-400">→</li>
      <li :class="step === 'summary' ? 'font-semibold text-indigo-700 dark:text-indigo-300' : 'text-slate-500'">2. Resumo e salvar</li>
    </ol>

    <template v-if="step === 'form'">
      <!-- CABEÇALHO -->
      <section :class="cardClass">
        <h2 class="mb-4 text-base font-semibold text-slate-900 dark:text-white">Cliente e pedido</h2>
        <div class="grid gap-4 sm:grid-cols-6">
          <div class="sm:col-span-3">
            <span :class="labelClass">Cliente <span class="text-rose-500">*</span></span>
            <ClientSearchCombobox
              :selected="selectedClient"
              :results="clientResults"
              :loading="clientLoading"
              :error="clientError"
              @search="emit('client-search', $event)"
              @select="emit('client-select', $event)"
            />
          </div>
          <div class="sm:col-span-3">
            <label :class="labelClass">Contato</label>
            <select v-model="draft.contactId" :disabled="!selectedClient" :class="inputClass">
              <option :value="null">—</option>
              <option v-for="c in contacts" :key="c.id" :value="c.id">{{ contactLabel(c) }}</option>
            </select>
          </div>
          <div class="sm:col-span-3">
            <label :class="labelClass">Endereço de entrega</label>
            <select v-model="draft.deliveryAddressId" :disabled="!selectedClient" :class="inputClass">
              <option :value="null">Principal do cliente</option>
              <option v-for="a in addresses" :key="a.id" :value="a.id">{{ addressLabel(a) }}</option>
            </select>
          </div>
          <div class="sm:col-span-2">
            <label :class="labelClass">Vendedor</label>
            <select v-model="draft.sellerId" :class="inputClass">
              <option :value="null">—</option>
              <option v-for="s in sellerOptions" :key="s.id" :value="s.id">{{ s.name }}</option>
            </select>
          </div>
          <div>
            <label :class="labelClass">Pedido do cliente</label>
            <input v-model="draft.customerOrderNumber" type="text" maxlength="50" :class="inputClass" />
          </div>
          <div class="sm:col-span-2">
            <label :class="labelClass">Entrada <span class="text-rose-500">*</span></label>
            <input v-model="draft.entryDate" type="date" :class="inputClass" />
          </div>
          <div class="sm:col-span-2">
            <label :class="labelClass">Previsão de entrega</label>
            <input v-model="draft.dueDate" type="date" :min="draft.entryDate" :class="inputClass" />
          </div>
          <div class="sm:col-span-2">
            <label :class="labelClass">Faturamento</label>
            <select v-model="draft.billing" :class="inputClass">
              <option :value="null">—</option>
              <option v-for="(label, key) in BILLING_LABELS" :key="key" :value="key">{{ label }}</option>
            </select>
          </div>
          <div class="sm:col-span-2">
            <label :class="labelClass">Pagamento</label>
            <select v-model="draft.payment" :class="inputClass">
              <option :value="null">—</option>
              <option v-for="(label, key) in PAYMENT_LABELS" :key="key" :value="key">{{ label }}</option>
            </select>
          </div>
          <div class="sm:col-span-4">
            <label :class="labelClass">Condições de pagamento</label>
            <input v-model="draft.paymentNotes" type="text" maxlength="1000" placeholder="50% no pedido, 50% na entrega" :class="inputClass" />
          </div>
          <div class="sm:col-span-6">
            <label :class="labelClass">Observações da OS</label>
            <textarea v-model="draft.notes" rows="2" maxlength="2000" :class="inputClass" />
          </div>
        </div>
      </section>

      <!-- PRODUTOS -->
      <section :class="cardClass">
        <div class="mb-3 flex flex-wrap items-center gap-2">
          <h2 class="mr-2 text-base font-semibold text-slate-900 dark:text-white">Produtos</h2>
          <button
            v-for="(p, index) in draft.products"
            :key="index"
            type="button"
            class="rounded-full border px-3 py-1 text-sm"
            :class="activeProduct === index ? 'border-indigo-600 bg-indigo-50 font-medium text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-200' : 'border-slate-300 text-slate-600 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700'"
            @click="activeProduct = index"
          >
            {{ index + 1 }}. {{ p.name || 'Novo produto' }}
          </button>
          <button type="button" class="rounded-full border border-dashed border-indigo-300 px-3 py-1 text-sm font-medium text-indigo-700 hover:bg-indigo-50 dark:border-indigo-700 dark:text-indigo-300 dark:hover:bg-slate-700" @click="addProduct">
            + Produto
          </button>
        </div>
        <template v-for="(_, index) in draft.products" :key="index">
          <div v-if="activeProduct === index">
            <ServiceOrderProductForm
              v-model="draft.products[index]!"
              :activities="activities"
              :machines="machines"
              :papers="papers"
              :models="models"
            />
            <div v-if="draft.products.length > 1" class="mt-4 text-right">
              <button type="button" class="text-sm font-medium text-rose-700 hover:underline dark:text-rose-300" @click="removeProduct(index)">Remover este produto</button>
            </div>
          </div>
        </template>
      </section>

      <div v-if="showIssues && issues.length" class="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-900/30 dark:text-rose-200" role="alert">
        <p class="font-medium">Antes de seguir:</p>
        <ul class="mt-1 list-inside list-disc">
          <li v-for="issue in issues" :key="issue">{{ issue }}</li>
        </ul>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-3">
        <span class="text-sm text-slate-600 dark:text-slate-300">Total: <strong class="tabular-nums">{{ brl(total) }}</strong></span>
        <div class="flex gap-2">
          <button type="button" class="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700" @click="emit('cancel')">Cancelar</button>
          <button type="button" class="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-md shadow-indigo-500/20 hover:bg-indigo-700" @click="goToSummary">Ver resumo →</button>
        </div>
      </div>
    </template>

    <template v-else>
      <ServiceOrderSummary
        :draft="draft"
        :code="code"
        :origin-label="originLabel"
        v-bind="summaryNames"
        :activities="activities"
        :machines="machines"
        :models="models"
      />
      <div class="flex flex-wrap justify-end gap-2">
        <button type="button" :disabled="saving" class="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700" @click="step = 'form'">← Voltar e editar</button>
        <button type="button" :disabled="saving" class="rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white shadow-md shadow-emerald-500/20 hover:bg-emerald-700 disabled:opacity-50" @click="emit('save', draft)">
          {{ saving ? 'Salvando...' : 'Salvar OS' }}
        </button>
      </div>
    </template>
  </div>
</template>
