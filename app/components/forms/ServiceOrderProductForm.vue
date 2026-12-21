<script setup lang="ts">
/**
 * UM PRODUTO DA ORDEM DE SERVIÇO (atividade 052) — o formulário manual, no desenho da OS do Soset
 * legado: abas Produto · Pré-impressão · Corte e Papel · Etapas · Expedição e Venda.
 *
 * Diferente do legado, os acabamentos não são checkboxes fixos (picote, grampo, furo...): são as
 * ETAPAS, uma lista de atividades do cadastro com máquina, quantidade, posição e instrução. É delas
 * que a produção vai sair, dividida em lotes.
 *
 * Formulário puro: o produto vem no v-model e os cadastros (atividades, máquinas, papéis, modelos)
 * nas props. Nenhuma chamada de API aqui.
 */
import { computed, ref } from 'vue'
import LengthInput from '@/components/ui/LengthInput.vue'
import { useUnitConverter } from '@/composables/useUnitConverter'
import type { ActivityKeyValue } from '@/types/Activity'
import type { MachineKeyValue } from '@/types/Machine'
import type { ProductModelKeyValue } from '@/types/ProductModel'
import type { ServiceOrderPaperOption as PaperOption, ServiceOrderProduct } from '@/types/ServiceOrder'
import {
  emptyPaper,
  emptyStep,
  PREPRESS_FLAGS,
  PRINT_SIDES_LABELS,
  productTotal,
} from '@/utils/serviceOrder'
import { brl } from '@/utils/quoteModel'

const product = defineModel<ServiceOrderProduct>({ required: true })
const props = defineProps<{
  activities: ActivityKeyValue[]
  machines: MachineKeyValue[]
  papers: PaperOption[]
  models: ProductModelKeyValue[]
}>()

const { suffix } = useUnitConverter()

const TABS = [
  { key: 'produto', label: 'Produto' },
  { key: 'pre', label: 'Pré-impressão' },
  { key: 'papel', label: 'Corte e Papel' },
  { key: 'etapas', label: 'Etapas' },
  { key: 'venda', label: 'Expedição e Venda' },
] as const
type TabKey = (typeof TABS)[number]['key']
const tab = ref<TabKey>('produto')

const tabCount = (key: TabKey) => {
  if (key === 'papel') return product.value.papers.length
  if (key === 'etapas') return product.value.steps.length
  return null
}

// ---- Numeração ----
const hasNumbering = computed({
  get: () => product.value.numbering != null,
  set: (on: boolean) => {
    product.value.numbering = on ? { startNumber: 1, endNumber: null, units: 1, series: null, letterpress: false } : null
  },
})

// ---- Papel: digitado ou do cadastro ----
const paperListId = `os-papers-${Math.random().toString(36).slice(2, 8)}`

/** Digitou o nome de um papel do cadastro: a linha passa a apontar para ele. */
const onPaperName = (index: number, name: string) => {
  const line = product.value.papers[index]
  if (!line) return
  line.paperName = name
  line.paperId = props.papers.find((p) => p.name === name)?.id ?? null
}

const addPaper = () => product.value.papers.push(emptyPaper())
const removePaper = (index: number) => product.value.papers.splice(index, 1)

// Só as máquinas de impressão fazem sentido na linha de papel.
const PRINTING_TYPES = ['OFFSET', 'DIGITAL', 'SCREEN_PRINTING']
const printingMachines = computed(() => props.machines.filter((m) => PRINTING_TYPES.includes(m.machineType)))

// ---- Etapas ----
const addStep = () => product.value.steps.push(emptyStep())
const removeStep = (index: number) => product.value.steps.splice(index, 1)
const moveStep = (index: number, delta: number) => {
  const target = index + delta
  const steps = product.value.steps
  if (target < 0 || target >= steps.length) return
  const [step] = steps.splice(index, 1)
  if (step) steps.splice(target, 0, step)
}

const activityOf = (id: number | null) => props.activities.find((a) => a.id === id)
/** As máquinas da atividade escolhida; sem máquinas cadastradas nela, todas. */
const machinesForStep = (activityId: number | null) => {
  const ids = activityOf(activityId)?.machineIds ?? []
  return ids.length ? props.machines.filter((m) => ids.includes(m.id)) : props.machines
}
const onActivity = (index: number, activityId: number | null) => {
  const step = product.value.steps[index]
  if (!step) return
  step.activityId = activityId
  const options = machinesForStep(activityId).map((m) => m.id)
  // Máquina que não é da atividade nova sai; a única possível já vem escolhida.
  if (step.machineId != null && !options.includes(step.machineId)) step.machineId = null
  if (step.machineId == null && (activityOf(activityId)?.machineIds?.length ?? 0) === 1) step.machineId = options[0] ?? null
}

const total = computed(() => productTotal(product.value))

const inputClass =
  'block w-full rounded-lg border border-slate-300 bg-slate-50 p-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:ring-indigo-600 disabled:opacity-60 dark:border-slate-600 dark:bg-slate-700 dark:text-white'
const cellClass =
  'block w-full rounded-md border border-slate-300 bg-white p-1.5 text-sm text-slate-900 focus:border-indigo-600 focus:ring-indigo-600 dark:border-slate-600 dark:bg-slate-700 dark:text-white'
const labelClass = 'mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200'
</script>

<template>
  <div>
    <div class="flex flex-wrap gap-1 border-b border-slate-200 dark:border-slate-700" role="tablist">
      <button
        v-for="t in TABS"
        :key="t.key"
        type="button"
        role="tab"
        :aria-selected="tab === t.key"
        class="-mb-px border-b-2 px-3 py-2 text-sm font-medium"
        :class="tab === t.key ? 'border-indigo-600 text-indigo-700 dark:text-indigo-300' : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'"
        @click="tab = t.key"
      >
        {{ t.label }}
        <span v-if="tabCount(t.key)" class="ml-1 rounded-full bg-slate-100 px-1.5 text-xs text-slate-600 dark:bg-slate-700 dark:text-slate-300">{{ tabCount(t.key) }}</span>
      </button>
    </div>

    <!-- PRODUTO -->
    <div v-show="tab === 'produto'" class="grid gap-4 pt-4 sm:grid-cols-6">
      <div class="sm:col-span-4">
        <label :class="labelClass">Nome do serviço <span class="text-rose-500">*</span></label>
        <input v-model="product.name" type="text" maxlength="150" placeholder="Ex.: Talão de Pedido" :class="inputClass" />
      </div>
      <div class="sm:col-span-2">
        <label :class="labelClass">Modelo</label>
        <select v-model="product.productModelId" :class="inputClass">
          <option :value="null">—</option>
          <option v-for="m in models" :key="m.id" :value="m.id">{{ m.value }}</option>
        </select>
      </div>
      <div class="sm:col-span-2">
        <label :class="labelClass">Tipo</label>
        <input v-model="product.typeName" type="text" maxlength="150" placeholder="Ex.: Talão 2 vias" :class="inputClass" />
      </div>
      <div>
        <label :class="labelClass">Quantidade <span class="text-rose-500">*</span></label>
        <input v-model.number="product.quantity" type="number" min="1" :class="inputClass" />
      </div>
      <div>
        <label :class="labelClass">Unidade</label>
        <input v-model="product.unit" type="text" maxlength="20" list="os-units" :class="inputClass" />
        <datalist id="os-units"><option value="un" /><option value="bloco" /><option value="cento" /><option value="milheiro" /><option value="jogo" /></datalist>
      </div>
      <div>
        <label :class="labelClass">Páginas</label>
        <input v-model.number="product.pages" type="number" min="1" :class="inputClass" />
      </div>
      <div>
        <label :class="labelClass">Montagem</label>
        <select v-model="product.structure" :class="inputClass">
          <option value="BLADE">Lâminas</option>
          <option value="BLOCK">Bloco (jogos × vias)</option>
        </select>
      </div>

      <template v-if="product.structure === 'BLOCK'">
        <div>
          <label :class="labelClass">Jogos por bloco</label>
          <input v-model.number="product.sets" type="number" min="1" :class="inputClass" />
        </div>
        <div>
          <label :class="labelClass">Vias</label>
          <input v-model.number="product.viaCount" type="number" min="1" :class="inputClass" />
        </div>
      </template>

      <fieldset class="sm:col-span-3">
        <legend :class="labelClass">Formato aberto ({{ suffix }})</legend>
        <div class="flex items-center gap-2">
          <LengthInput v-model="product.widthMm" placeholder="Largura" />
          <span class="text-slate-400">×</span>
          <LengthInput v-model="product.heightMm" placeholder="Altura" />
        </div>
      </fieldset>
      <fieldset class="sm:col-span-3">
        <legend :class="labelClass">Formato fechado ({{ suffix }})</legend>
        <div class="flex items-center gap-2">
          <LengthInput v-model="product.closedWidthMm" placeholder="Largura" />
          <span class="text-slate-400">×</span>
          <LengthInput v-model="product.closedHeightMm" placeholder="Altura" />
        </div>
      </fieldset>

      <div class="sm:col-span-6 rounded-lg border border-slate-200 p-4 dark:border-slate-700">
        <label class="inline-flex items-center gap-2 text-sm font-medium text-slate-800 dark:text-slate-100">
          <input v-model="hasNumbering" type="checkbox" class="rounded border-slate-300 text-indigo-600" />
          Numeração
        </label>
        <div v-if="product.numbering" class="mt-3 grid gap-3 sm:grid-cols-5">
          <div>
            <label :class="labelClass">De</label>
            <input v-model.number="product.numbering.startNumber" type="number" min="0" :class="inputClass" />
          </div>
          <div>
            <label :class="labelClass">Até</label>
            <input v-model.number="product.numbering.endNumber" type="number" min="0" :class="inputClass" />
          </div>
          <div>
            <label :class="labelClass">Numeradores</label>
            <input v-model.number="product.numbering.units" type="number" min="1" :class="inputClass" />
          </div>
          <div>
            <label :class="labelClass">Série</label>
            <input v-model="product.numbering.series" type="text" maxlength="20" :class="inputClass" />
          </div>
          <label class="inline-flex items-end gap-2 pb-2.5 text-sm text-slate-700 dark:text-slate-200">
            <input v-model="product.numbering.letterpress" type="checkbox" class="rounded border-slate-300 text-indigo-600" />
            Na tipográfica
          </label>
        </div>
      </div>

      <div class="sm:col-span-6">
        <label :class="labelClass">Observação do produto</label>
        <textarea v-model="product.notes" rows="2" maxlength="2000" :class="inputClass" />
      </div>
    </div>

    <!-- PRÉ-IMPRESSÃO -->
    <div v-show="tab === 'pre'" class="space-y-4 pt-4">
      <div class="flex flex-wrap gap-x-6 gap-y-3">
        <label v-for="flag in PREPRESS_FLAGS" :key="flag.key" class="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
          <input v-model="product.prepress[flag.key]" type="checkbox" class="rounded border-slate-300 text-indigo-600" />
          {{ flag.label }}
        </label>
      </div>
      <div class="grid gap-4 sm:grid-cols-3">
        <div>
          <label :class="labelClass">Local da arte</label>
          <input v-model="product.prepress.artLocation" type="text" maxlength="200" placeholder="Pasta ou OS anterior" :class="inputClass" />
        </div>
        <div>
          <label :class="labelClass">Envio da arte</label>
          <input v-model="product.prepress.artSentBy" type="text" maxlength="100" list="os-art-sent" placeholder="WhatsApp, e-mail..." :class="inputClass" />
          <datalist id="os-art-sent"><option value="WhatsApp" /><option value="E-mail" /><option value="Pen drive" /><option value="Criação da gráfica" /></datalist>
        </div>
        <div>
          <label :class="labelClass">Nº da chapa</label>
          <input v-model="product.prepress.plateNumber" type="text" maxlength="50" :class="inputClass" />
        </div>
        <div class="sm:col-span-3">
          <label :class="labelClass">Observação da pré-impressão</label>
          <textarea v-model="product.prepress.notes" rows="2" maxlength="2000" :class="inputClass" />
        </div>
      </div>
    </div>

    <!-- CORTE E PAPEL -->
    <div v-show="tab === 'papel'" class="space-y-3 pt-4">
      <datalist :id="paperListId">
        <option v-for="p in papers" :key="p.id" :value="p.name" />
      </datalist>
      <p class="text-sm text-slate-500 dark:text-slate-400">
        Uma linha por papel/destino (lâmina, 1ª via, capa...). O papel pode ser digitado ou escolhido do cadastro.
      </p>
      <div
        v-for="(paper, index) in product.papers"
        :key="index"
        class="rounded-lg border border-slate-200 p-3 dark:border-slate-700"
      >
        <div class="grid gap-3 sm:grid-cols-12">
          <div class="sm:col-span-2">
            <label class="text-xs font-medium text-slate-600 dark:text-slate-300">Destino</label>
            <input v-model="paper.destination" type="text" maxlength="50" list="os-destinations" placeholder="1ª via" :class="cellClass" />
          </div>
          <div class="sm:col-span-5">
            <label class="text-xs font-medium text-slate-600 dark:text-slate-300">Papel <span class="text-rose-500">*</span></label>
            <input
              :value="paper.paperName"
              type="text"
              maxlength="255"
              :list="paperListId"
              placeholder="Digite ou escolha"
              :class="cellClass"
              @input="onPaperName(index, ($event.target as HTMLInputElement).value)"
            />
            <span v-if="paper.paperId" class="text-[11px] text-emerald-700 dark:text-emerald-300">do cadastro</span>
          </div>
          <div class="sm:col-span-2">
            <label class="text-xs font-medium text-slate-600 dark:text-slate-300">Folha inteira</label>
            <input v-model="paper.wholeFormatName" type="text" maxlength="50" placeholder="66x96" :class="cellClass" />
          </div>
          <div class="sm:col-span-3">
            <label class="text-xs font-medium text-slate-600 dark:text-slate-300">Formato de impressão</label>
            <input v-model="paper.printFormatName" type="text" maxlength="80" placeholder="32x44 F4/64x88" :class="cellClass" />
          </div>
          <div>
            <label class="text-xs font-medium text-slate-600 dark:text-slate-300" title="Aplicações por folha">A/C</label>
            <input v-model.number="paper.applicationsPerSheet" type="number" min="1" :class="cellClass" />
          </div>
          <div>
            <label class="text-xs font-medium text-slate-600 dark:text-slate-300" title="Pedaços por folha inteira">P/F</label>
            <input v-model.number="paper.piecesPerSheet" type="number" min="1" :class="cellClass" />
          </div>
          <div class="sm:col-span-2">
            <label class="text-xs font-medium text-slate-600 dark:text-slate-300" title="Tira/retira ou frente/verso">T/I</label>
            <select v-model="paper.printSides" :class="cellClass">
              <option v-for="(label, key) in PRINT_SIDES_LABELS" :key="key" :value="key">{{ label }}</option>
            </select>
          </div>
          <div class="sm:col-span-2">
            <label class="text-xs font-medium text-slate-600 dark:text-slate-300">Cores (frente × verso)</label>
            <div class="flex items-center gap-1">
              <input v-model.number="paper.frontColors" type="number" min="0" max="12" :class="cellClass" />
              <span class="text-slate-400">×</span>
              <input v-model.number="paper.backColors" type="number" min="0" max="12" :disabled="paper.printSides === 'FRONT_ONLY'" :class="cellClass" />
            </div>
          </div>
          <div class="sm:col-span-2">
            <label class="text-xs font-medium text-slate-600 dark:text-slate-300">Tintas</label>
            <input v-model="paper.colorsDescription" type="text" maxlength="100" list="os-inks" placeholder="4 cores Escala" :class="cellClass" />
          </div>
          <div>
            <label class="text-xs font-medium text-slate-600 dark:text-slate-300">Folhas</label>
            <input v-model.number="paper.wholeSheets" type="number" min="0" :class="cellClass" />
          </div>
          <div>
            <label class="text-xs font-medium text-slate-600 dark:text-slate-300" title="Folhas de impressão (pedaços)">Pedaços</label>
            <input v-model.number="paper.printSheets" type="number" min="0" :class="cellClass" />
          </div>
          <div class="sm:col-span-2">
            <label class="text-xs font-medium text-slate-600 dark:text-slate-300">Máquina</label>
            <select v-model="paper.machineId" :class="cellClass">
              <option :value="null">{{ paper.machineName && !paper.machineId ? paper.machineName : '—' }}</option>
              <option v-for="m in printingMachines" :key="m.id" :value="m.id">{{ m.value }}</option>
            </select>
          </div>
        </div>
        <div class="mt-2 text-right">
          <button type="button" class="text-xs font-medium text-rose-700 hover:underline dark:text-rose-300" @click="removePaper(index)">Remover linha</button>
        </div>
      </div>
      <datalist id="os-destinations"><option value="Lâmina" /><option value="1ª via" /><option value="2ª via" /><option value="3ª via" /><option value="Capa" /><option value="Miolo" /></datalist>
      <datalist id="os-inks"><option value="4 cores Escala" /><option value="Preto" /><option value="Azul" /><option value="Vermelho" /></datalist>
      <button type="button" class="rounded-lg border border-indigo-200 px-3 py-1.5 text-sm font-medium text-indigo-700 hover:bg-indigo-50 dark:border-indigo-800 dark:text-indigo-300 dark:hover:bg-slate-700" @click="addPaper">
        + Linha de papel
      </button>
    </div>

    <!-- ETAPAS -->
    <div v-show="tab === 'etapas'" class="space-y-3 pt-4">
      <p class="text-sm text-slate-500 dark:text-slate-400">
        Na ordem de execução: impressão, corte, picote, grampo, dobra, empacotar... Cada etapa é uma atividade do
        cadastro — é daqui que a produção vai sair, dividida em lotes.
      </p>
      <p v-if="product.steps.length === 0" class="rounded-lg border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500 dark:border-slate-600 dark:text-slate-400">
        Nenhuma etapa.
      </p>
      <div v-for="(step, index) in product.steps" :key="index" class="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
        <div class="grid gap-3 sm:grid-cols-12">
          <div class="flex items-end gap-1 sm:col-span-1">
            <span class="pb-1.5 text-sm font-semibold tabular-nums text-slate-500">{{ index + 1 }}.</span>
          </div>
          <div class="sm:col-span-4">
            <label class="text-xs font-medium text-slate-600 dark:text-slate-300">Atividade <span class="text-rose-500">*</span></label>
            <select :value="step.activityId" :class="cellClass" @change="onActivity(index, Number(($event.target as HTMLSelectElement).value) || null)">
              <option :value="null">Escolha...</option>
              <option v-if="step.activityId && !activityOf(step.activityId)" :value="step.activityId">{{ step.activityName }} (inativa)</option>
              <option v-for="a in activities" :key="a.id" :value="a.id">{{ a.value }}</option>
            </select>
          </div>
          <div class="sm:col-span-3">
            <label class="text-xs font-medium text-slate-600 dark:text-slate-300">Máquina</label>
            <select v-model="step.machineId" :class="cellClass">
              <option :value="null">—</option>
              <option v-for="m in machinesForStep(step.activityId)" :key="m.id" :value="m.id">{{ m.value }}</option>
            </select>
          </div>
          <div class="sm:col-span-1">
            <label class="text-xs font-medium text-slate-600 dark:text-slate-300">Qtd.</label>
            <input v-model.number="step.quantity" type="number" min="0" :class="cellClass" />
          </div>
          <div class="sm:col-span-2">
            <label class="text-xs font-medium text-slate-600 dark:text-slate-300">Posição</label>
            <input v-model="step.placement" type="text" maxlength="50" list="os-placements" placeholder="cabeço" :class="cellClass" />
          </div>
          <div class="sm:col-span-1">
            <label class="text-xs font-medium text-slate-600 dark:text-slate-300">Faca</label>
            <input v-model="step.dieNumber" type="text" maxlength="30" :class="cellClass" />
          </div>
          <div class="sm:col-span-12">
            <label class="text-xs font-medium text-slate-600 dark:text-slate-300">Instrução</label>
            <input v-model="step.instructions" type="text" maxlength="1000" :class="cellClass" />
          </div>
        </div>
        <div class="mt-2 flex justify-end gap-3 text-xs font-medium">
          <button type="button" class="text-slate-600 hover:underline disabled:opacity-40 dark:text-slate-300" :disabled="index === 0" @click="moveStep(index, -1)">↑ Subir</button>
          <button type="button" class="text-slate-600 hover:underline disabled:opacity-40 dark:text-slate-300" :disabled="index === product.steps.length - 1" @click="moveStep(index, 1)">↓ Descer</button>
          <button type="button" class="text-rose-700 hover:underline dark:text-rose-300" @click="removeStep(index)">Remover</button>
        </div>
      </div>
      <datalist id="os-placements"><option value="cabeço" /><option value="lado" /><option value="meio" /><option value="pé" /></datalist>
      <button type="button" class="rounded-lg border border-indigo-200 px-3 py-1.5 text-sm font-medium text-indigo-700 hover:bg-indigo-50 dark:border-indigo-800 dark:text-indigo-300 dark:hover:bg-slate-700" @click="addStep">
        + Etapa
      </button>
    </div>

    <!-- EXPEDIÇÃO E VENDA -->
    <div v-show="tab === 'venda'" class="grid gap-4 pt-4 sm:grid-cols-4">
      <div>
        <label :class="labelClass">Pacotes</label>
        <input v-model.number="product.packages" type="number" min="0" :class="inputClass" />
      </div>
      <div>
        <label :class="labelClass">Peso (kg)</label>
        <input v-model.number="product.weightKg" type="number" min="0" step="0.001" :class="inputClass" />
      </div>
      <div class="sm:col-span-2">
        <label :class="labelClass">Observação da expedição</label>
        <input v-model="product.packagingNotes" type="text" maxlength="1000" :class="inputClass" />
      </div>
      <div>
        <label :class="labelClass">Preço unitário (R$)</label>
        <input v-model.number="product.unitPrice" type="number" min="0" step="0.001" :class="inputClass" />
      </div>
      <div>
        <span :class="labelClass">Total</span>
        <p class="py-2.5 text-sm font-semibold tabular-nums text-slate-900 dark:text-white">{{ total != null ? brl(total) : '—' }}</p>
      </div>
      <div class="sm:col-span-2">
        <label :class="labelClass">Prazo de entrega</label>
        <input v-model="product.deliveryTerms" type="text" maxlength="500" placeholder="5 dias úteis" :class="inputClass" />
      </div>
    </div>
  </div>
</template>
