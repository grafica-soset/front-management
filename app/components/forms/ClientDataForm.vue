<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { z } from 'zod'
import type { PersonType, UpdateClientRequest } from '@/types/Client'
import type { SellerListItem } from '@/types/Seller'
import { digitsOnly, formatBrazilianDocument, formatPhone } from '@/utils/clientFormatting'
import { isValidBrazilianDocument } from '@/utils/clientValidation'

type ClientDataInitial = Partial<Omit<UpdateClientRequest, 'corporateName' | 'email' | 'phone'>> & {
  corporateName?: string | null
  email?: string | null
  phone?: string | null
  sellerName?: string | null
}

/** "isento" em qualquer caixa vira "ISENTO" — como o servidor grava. */
const registration = (value: string) => {
  const text = value.trim()
  if (!text) return null
  return text.toLowerCase() === 'isento' ? 'ISENTO' : text
}

const props = withDefaults(defineProps<{
  initial?: ClientDataInitial
  /** Vendedores ativos da empresa. */
  sellers?: SellerListItem[]
  loading?: boolean
  serverError?: string | null
  submitLabel?: string
  showCancel?: boolean
  showActions?: boolean
  formId?: string
}>(), { sellers: () => [], submitLabel: 'Salvar dados', showCancel: true, showActions: true })

const emit = defineEmits<{ submit: [payload: UpdateClientRequest]; cancel: [] }>()
const form = reactive({
  personType: (props.initial?.personType ?? 'LEGAL') as PersonType,
  name: props.initial?.name ?? '',
  corporateName: props.initial?.corporateName ?? '',
  document: formatBrazilianDocument(props.initial?.document),
  email: props.initial?.email ?? '',
  phone: formatPhone(props.initial?.phone),
  stateRegistration: props.initial?.stateRegistration ?? '',
  municipalRegistration: props.initial?.municipalRegistration ?? '',
  sellerId: props.initial?.sellerId ?? null,
})
const errors = ref<Record<string, string>>({})

/** O vendedor atual continua como opção mesmo inativo (ou com a lista ainda carregando). */
const sellerOptions = computed(() => {
  const id = props.initial?.sellerId
  if (id == null || props.sellers.some((s) => s.id === id)) return props.sellers
  return [{ id, name: props.initial?.sellerName ?? 'Vendedor atual' }, ...props.sellers]
})
const isLegal = computed(() => form.personType === 'LEGAL')

watch(() => form.personType, (personType) => {
  const maxDigits = personType === 'PHYSICAL' ? 11 : 14
  form.document = formatBrazilianDocument(digitsOnly(form.document).slice(0, maxDigits))
  if (personType === 'PHYSICAL') form.corporateName = ''
})

const schema = z.object({
  personType: z.enum(['PHYSICAL', 'LEGAL']),
  name: z.string().trim().min(1, 'Informe o nome do cliente.').max(255, 'Use no máximo 255 caracteres.'),
  corporateName: z.string().max(255, 'Use no máximo 255 caracteres.').optional(),
  document: z.string().min(1, 'Informe o documento.'),
  email: z.string().max(255, 'Use no máximo 255 caracteres.').email('E-mail inválido.').optional().or(z.literal('')),
  phone: z.string().max(30, 'Use no máximo 30 caracteres.').optional(),
  stateRegistration: z.string().trim().max(20, 'Use no máximo 20 caracteres.'),
  municipalRegistration: z.string().trim().max(20, 'Use no máximo 20 caracteres.'),
})

function updateDocument(event: Event) {
  const maxDigits = form.personType === 'PHYSICAL' ? 11 : 14
  form.document = formatBrazilianDocument(digitsOnly((event.target as HTMLInputElement).value).slice(0, maxDigits))
}
function updatePhone(event: Event) {
  form.phone = formatPhone((event.target as HTMLInputElement).value)
}
function validate(): UpdateClientRequest | null {
  errors.value = {}
  const result = schema.safeParse(form)
  if (!result.success) {
    for (const issue of result.error.issues) {
      const key = String(issue.path[0])
      if (!errors.value[key]) errors.value[key] = issue.message
    }
    return null
  }
  if (!isValidBrazilianDocument(form.document, form.personType)) {
    errors.value.document = form.personType === 'PHYSICAL' ? 'Informe um CPF válido.' : 'Informe um CNPJ válido.'
    return null
  }
  return {
    personType: form.personType,
    name: form.name.trim(),
    corporateName: isLegal.value ? (form.corporateName.trim() || undefined) : undefined,
    document: digitsOnly(form.document),
    email: form.email.trim() || undefined,
    phone: digitsOnly(form.phone) || undefined,
    stateRegistration: registration(form.stateRegistration),
    municipalRegistration: registration(form.municipalRegistration),
    sellerId: form.sellerId,
  }
}
function handleSubmit() {
  const payload = validate()
  if (payload) emit('submit', payload)
}

defineExpose({ validate })
</script>

<template>
  <form :id="formId" class="space-y-5" @submit.prevent="handleSubmit">
    <fieldset>
      <legend class="label">Tipo de pessoa <span class="text-rose-500">*</span></legend>
      <div class="grid grid-cols-2 gap-3">
        <label class="choice" :class="form.personType === 'LEGAL' ? 'choice-active' : ''">
          <input v-model="form.personType" type="radio" value="LEGAL" class="text-indigo-600 focus:ring-indigo-500" />
          Pessoa jurídica
        </label>
        <label class="choice" :class="form.personType === 'PHYSICAL' ? 'choice-active' : ''">
          <input v-model="form.personType" type="radio" value="PHYSICAL" class="text-indigo-600 focus:ring-indigo-500" />
          Pessoa física
        </label>
      </div>
    </fieldset>

    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div :class="{ 'sm:col-span-2': !isLegal }">
        <label for="client-name" class="label">{{ isLegal ? 'Nome fantasia' : 'Nome' }} <span class="text-rose-500">*</span></label>
        <input id="client-name" v-model="form.name" type="text" maxlength="255" autocomplete="name" class="field" :class="{ 'field-error': errors.name }" />
        <p v-if="errors.name" class="error">{{ errors.name }}</p>
      </div>
      <div v-if="isLegal">
        <label for="client-corporate-name" class="label">Razão social</label>
        <input id="client-corporate-name" v-model="form.corporateName" type="text" maxlength="255" class="field" />
      </div>
      <div>
        <label for="client-document" class="label">{{ isLegal ? 'CNPJ' : 'CPF' }} <span class="text-rose-500">*</span></label>
        <input id="client-document" :value="form.document" type="text" inputmode="numeric" :maxlength="isLegal ? 18 : 14" class="field" :class="{ 'field-error': errors.document }" @input="updateDocument" />
        <p v-if="errors.document" class="error">{{ errors.document }}</p>
      </div>
      <div>
        <label for="client-phone" class="label">Telefone</label>
        <input id="client-phone" :value="form.phone" type="tel" maxlength="30" autocomplete="tel" class="field" @input="updatePhone" />
      </div>
      <div>
        <label for="client-state-registration" class="label">Inscrição estadual</label>
        <input id="client-state-registration" v-model="form.stateRegistration" type="text" maxlength="20" placeholder="Ex.: 398.114.207.110 ou ISENTO" class="field" :class="{ 'field-error': errors.stateRegistration }" />
        <p v-if="errors.stateRegistration" class="error">{{ errors.stateRegistration }}</p>
      </div>
      <div>
        <label for="client-municipal-registration" class="label">Inscrição municipal</label>
        <input id="client-municipal-registration" v-model="form.municipalRegistration" type="text" maxlength="20" placeholder="Ex.: 20.418-7" class="field" :class="{ 'field-error': errors.municipalRegistration }" />
        <p v-if="errors.municipalRegistration" class="error">{{ errors.municipalRegistration }}</p>
      </div>
      <div class="sm:col-span-2">
        <label for="client-seller" class="label">Vendedor responsável</label>
        <select id="client-seller" v-model="form.sellerId" class="field">
          <option :value="null">Sem vendedor</option>
          <option v-for="seller in sellerOptions" :key="seller.id" :value="seller.id">{{ seller.name }}</option>
        </select>
      </div>
      <div class="sm:col-span-2">
        <label for="client-email" class="label">E-mail</label>
        <input id="client-email" v-model="form.email" type="email" maxlength="255" autocomplete="email" class="field" :class="{ 'field-error': errors.email }" />
        <p v-if="errors.email" class="error">{{ errors.email }}</p>
      </div>
    </div>

    <div v-if="serverError" role="alert" class="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-800 dark:bg-rose-900/30 dark:text-rose-300">{{ serverError }}</div>
    <div v-if="showActions" class="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
      <button v-if="showCancel" type="button" class="btn-secondary" :disabled="loading" @click="emit('cancel')">Cancelar</button>
      <button type="submit" class="btn-primary" :disabled="loading">{{ loading ? 'Salvando...' : submitLabel }}</button>
    </div>
  </form>
</template>

<style scoped>
.label { @apply mb-2 block text-sm font-medium text-slate-900 dark:text-white; }
.field { @apply block w-full rounded-lg border border-slate-300 bg-slate-50 p-3 text-sm text-slate-900 focus:border-indigo-600 focus:ring-indigo-600 dark:border-slate-600 dark:bg-slate-700 dark:text-white; }
.field-error { @apply border-rose-500 focus:border-rose-500 focus:ring-rose-500; }
.error { @apply mt-1 text-xs text-rose-600 dark:text-rose-400; }
.choice { @apply flex cursor-pointer items-center gap-3 rounded-lg border border-slate-300 px-4 py-3 text-sm text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700; }
.choice-active { @apply border-indigo-500 bg-indigo-50 text-indigo-800 dark:border-indigo-400 dark:bg-indigo-900/20 dark:text-indigo-200; }
.btn-primary { @apply rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow-md shadow-indigo-500/20 hover:bg-indigo-700 focus:ring-4 focus:ring-indigo-300 disabled:cursor-not-allowed disabled:opacity-60; }
.btn-secondary { @apply rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:ring-4 focus:ring-slate-200 disabled:opacity-60 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700; }
</style>
