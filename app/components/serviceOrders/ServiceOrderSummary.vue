<script setup lang="ts">
/**
 * RESUMO DA ORDEM DE SERVIÇO (atividade 052): o rascunho lido como a ficha impressa do legado —
 * cabeçalho e, por produto, pré-impressão, corte e papel, etapas, expedição e venda. É a última tela
 * antes de salvar. Só exibe: os nomes chegam prontos nas props.
 */
import { computed } from 'vue'
import { useUnitConverter } from '@/composables/useUnitConverter'
import type { ActivityKeyValue } from '@/types/Activity'
import type { MachineKeyValue } from '@/types/Machine'
import type { ProductModelKeyValue } from '@/types/ProductModel'
import type { ServiceOrderDraft, ServiceOrderProduct } from '@/types/ServiceOrder'
import { brl } from '@/utils/quoteModel'
import {
  BILLING_LABELS,
  paperColorsLabel,
  draftTotal,
  intBR,
  PAYMENT_LABELS,
  prepressLabel,
  productTotal,
  structureLabel,
} from '@/utils/serviceOrder'

const props = defineProps<{
  draft: ServiceOrderDraft
  code?: string | null
  /** "Orçamento nº 12" quando veio de orçamento. */
  originLabel?: string | null
  clientName: string | null
  contactName: string | null
  addressLabel: string | null
  sellerName: string | null
  activities: ActivityKeyValue[]
  machines: MachineKeyValue[]
  models: ProductModelKeyValue[]
}>()

const { format } = useUnitConverter()

const dateBR = (iso: string | null) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR') : '—')
const machineName = (id: number | null, typed?: string | null) =>
  (id != null ? props.machines.find((m) => m.id === id)?.value : null) ?? typed ?? '—'
const activityName = (id: number | null, saved?: string) =>
  (id != null ? props.activities.find((a) => a.id === id)?.value : null) ?? saved ?? '—'
const modelName = (p: ServiceOrderProduct) =>
  (p.productModelId != null ? props.models.find((m) => m.id === p.productModelId)?.value : null) ?? p.productModelName ?? null

const size = (w: number | null, h: number | null) => (w != null && h != null ? `${format(w, { withSuffix: false })} × ${format(h)}` : '—')

const total = computed(() => draftTotal(props.draft))

const header = computed(() => [
  ['Cliente', props.clientName ?? '—'],
  ['Contato', props.contactName ?? 'Principal'],
  ['Entrega em', props.addressLabel ?? 'Endereço principal'],
  ['Vendedor', props.sellerName ?? '—'],
  ['Pedido do cliente', props.draft.customerOrderNumber || '—'],
  ['Entrada', dateBR(props.draft.entryDate)],
  ['Previsão de entrega', dateBR(props.draft.dueDate)],
  ['Faturamento', props.draft.billing ? BILLING_LABELS[props.draft.billing] : '—'],
  ['Pagamento', props.draft.payment ? PAYMENT_LABELS[props.draft.payment] : '—'],
])
</script>

<template>
  <div class="space-y-5">
    <section class="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800">
      <div class="flex flex-wrap items-baseline justify-between gap-2">
        <h2 class="text-base font-semibold text-slate-900 dark:text-white">
          Ordem de Serviço {{ code ?? '(código ao salvar)' }}
        </h2>
        <span v-if="originLabel" class="text-sm text-slate-500 dark:text-slate-400">Gerada do {{ originLabel }}</span>
      </div>
      <dl class="mt-4 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
        <div v-for="[label, value] in header" :key="label">
          <dt class="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">{{ label }}</dt>
          <dd class="text-slate-900 dark:text-white">{{ value }}</dd>
        </div>
      </dl>
      <p v-if="draft.paymentNotes" class="mt-3 text-sm text-slate-700 dark:text-slate-200"><strong>Condições:</strong> {{ draft.paymentNotes }}</p>
      <p v-if="draft.notes" class="mt-1 text-sm text-slate-700 dark:text-slate-200"><strong>Observações:</strong> {{ draft.notes }}</p>
    </section>

    <section
      v-for="(p, index) in draft.products"
      :key="index"
      class="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800"
    >
      <div class="flex flex-wrap items-baseline justify-between gap-2">
        <h3 class="text-base font-semibold text-slate-900 dark:text-white">
          {{ index + 1 }}. {{ intBR(p.quantity) }} {{ p.unit }} — {{ p.name || 'sem nome' }}
        </h3>
        <span class="text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
          {{ productTotal(p) != null ? brl(productTotal(p)!) : 'sem preço' }}
        </span>
      </div>
      <p class="mt-1 text-sm text-slate-600 dark:text-slate-300">
        {{ [modelName(p), p.typeName, structureLabel(p), p.pages ? `${p.pages} páginas` : null].filter(Boolean).join(' · ') }}
      </p>
      <p class="text-sm text-slate-600 dark:text-slate-300">
        Aberto {{ size(p.widthMm, p.heightMm) }}<template v-if="p.closedWidthMm"> · fechado {{ size(p.closedWidthMm, p.closedHeightMm) }}</template>
        <template v-if="p.numbering">
          · numeração {{ p.numbering.startNumber }}{{ p.numbering.endNumber != null ? ` a ${p.numbering.endNumber}` : '' }}
          ({{ p.numbering.units }} numerador{{ p.numbering.units > 1 ? 'es' : '' }}{{ p.numbering.series ? `, série ${p.numbering.series}` : '' }}{{ p.numbering.letterpress ? ', tipográfica' : '' }})
        </template>
      </p>

      <div class="mt-4 space-y-4 text-sm">
        <div>
          <h4 class="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Pré-impressão</h4>
          <p class="text-slate-800 dark:text-slate-100">
            {{ prepressLabel(p.prepress) || 'Nada marcado' }}
            <template v-if="p.prepress.artLocation"> · arte em {{ p.prepress.artLocation }}</template>
            <template v-if="p.prepress.artSentBy"> · envio: {{ p.prepress.artSentBy }}</template>
            <template v-if="p.prepress.plateNumber"> · chapa {{ p.prepress.plateNumber }}</template>
          </p>
          <p v-if="p.prepress.notes" class="text-slate-600 dark:text-slate-300">{{ p.prepress.notes }}</p>
        </div>

        <div>
          <h4 class="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Corte e papel</h4>
          <p v-if="p.papers.length === 0" class="text-slate-500">Sem papel informado.</p>
          <div v-else class="overflow-x-auto">
            <table class="mt-1 w-full text-left">
              <thead class="text-xs text-slate-500 dark:text-slate-400">
                <tr>
                  <th class="py-1 pr-3 font-medium">Destino</th>
                  <th class="py-1 pr-3 font-medium">Papel e formato</th>
                  <th class="py-1 pr-3 text-right font-medium">A/C</th>
                  <th class="py-1 pr-3 text-right font-medium">P/F</th>
                  <th class="py-1 pr-3 font-medium">Cores</th>
                  <th class="py-1 pr-3 text-right font-medium">Folhas</th>
                  <th class="py-1 pr-3 text-right font-medium">Pedaços</th>
                  <th class="py-1 font-medium">Máquina</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 dark:divide-slate-700/50">
                <tr v-for="(s, i) in p.papers" :key="i" class="text-slate-800 dark:text-slate-100">
                  <td class="py-1 pr-3">{{ s.destination || '—' }}</td>
                  <td class="py-1 pr-3">
                    {{ s.paperName || '—' }}
                    <span class="text-slate-500">{{ [s.wholeFormatName, s.printFormatName].filter(Boolean).join(' → ') }}</span>
                  </td>
                  <td class="py-1 pr-3 text-right tabular-nums">{{ intBR(s.applicationsPerSheet) }}</td>
                  <td class="py-1 pr-3 text-right tabular-nums">{{ intBR(s.piecesPerSheet) }}</td>
                  <td class="py-1 pr-3">{{ paperColorsLabel(s) }}<span v-if="s.colorsDescription" class="text-slate-500"> · {{ s.colorsDescription }}</span></td>
                  <td class="py-1 pr-3 text-right tabular-nums">{{ intBR(s.wholeSheets) }}</td>
                  <td class="py-1 pr-3 text-right tabular-nums">{{ intBR(s.printSheets) }}</td>
                  <td class="py-1">{{ machineName(s.machineId, s.machineName) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <h4 class="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Etapas</h4>
          <p v-if="p.steps.length === 0" class="text-slate-500">Sem etapas.</p>
          <ol v-else class="mt-1 space-y-1">
            <li v-for="(s, i) in p.steps" :key="i" class="text-slate-800 dark:text-slate-100">
              <span class="tabular-nums text-slate-500">{{ i + 1 }}.</span>
              <strong>{{ activityName(s.activityId, s.activityName) }}</strong>
              <template v-if="s.machineId"> · {{ machineName(s.machineId, s.machineName) }}</template>
              <template v-if="s.quantity != null"> · qtd. {{ s.quantity }}</template>
              <template v-if="s.placement"> · {{ s.placement }}</template>
              <template v-if="s.dieNumber"> · faca {{ s.dieNumber }}</template>
              <span v-if="s.instructions" class="block pl-5 text-slate-600 dark:text-slate-300">{{ s.instructions }}</span>
            </li>
          </ol>
        </div>

        <div class="grid gap-3 sm:grid-cols-2">
          <div>
            <h4 class="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Expedição</h4>
            <p class="text-slate-800 dark:text-slate-100">
              {{ p.packages != null ? `${intBR(p.packages)} pacote(s)` : 'Pacotes —' }} ·
              {{ p.weightKg != null ? `${intBR(p.weightKg)} kg` : 'peso —' }}
            </p>
            <p v-if="p.packagingNotes" class="text-slate-600 dark:text-slate-300">{{ p.packagingNotes }}</p>
          </div>
          <div>
            <h4 class="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Venda</h4>
            <p class="text-slate-800 dark:text-slate-100">
              Unitário {{ p.unitPrice != null ? `R$ ${p.unitPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 3 })}` : '—' }}
              <template v-if="p.deliveryTerms"> · entrega {{ p.deliveryTerms }}</template>
            </p>
          </div>
        </div>
        <p v-if="p.notes" class="text-slate-700 dark:text-slate-200"><strong>Obs.:</strong> {{ p.notes }}</p>
      </div>
    </section>

    <div class="flex items-baseline justify-end gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3 shadow-sm dark:border-slate-700 dark:bg-slate-800">
      <span class="font-semibold text-slate-900 dark:text-white">Total da OS</span>
      <span class="text-xl font-bold tabular-nums text-indigo-700 dark:text-indigo-300">{{ brl(total) }}</span>
    </div>
  </div>
</template>
