<script setup lang="ts">
/**
 * Medida na UNIDADE DA EMPRESA, guardada em mm (atividade 052). O v-model é sempre em milímetros;
 * o usuário vê e digita em mm, cm ou m, como a empresa configurou.
 */
import { computed } from 'vue'
import { useUnitConverter } from '@/composables/useUnitConverter'

const model = defineModel<number | null>({ required: true })
defineProps<{ id?: string; disabled?: boolean; placeholder?: string }>()

const { fromMillimeters, toMillimeters, currentUnit } = useUnitConverter()

const display = computed<number | string>({
  get: () => {
    const value = fromMillimeters(model.value)
    return value == null ? '' : Number(value.toFixed(currentUnit.value === 'MILLIMETER' ? 0 : 3))
  },
  set: (value) => {
    model.value = value === '' || value == null ? null : toMillimeters(Number(value))
  },
})
</script>

<template>
  <input
    :id="id"
    v-model="display"
    type="number"
    min="0"
    step="any"
    :disabled="disabled"
    :placeholder="placeholder"
    class="block w-full rounded-lg border border-slate-300 bg-slate-50 p-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:ring-indigo-600 disabled:opacity-60 dark:border-slate-600 dark:bg-slate-700 dark:text-white"
  />
</template>
