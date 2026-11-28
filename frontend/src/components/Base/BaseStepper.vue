<template>
  <q-stepper
    v-model="modelValue"
    animated
    header-nav
    contracted
    :transition-duration="transitionDuration"
    class="base-stepper"
    :data-settled-step="settledStep"
    @transition="handleTransition"
  >
    <slot></slot>
  </q-stepper>
</template>

<script setup lang="ts">
import { ref, type Slot } from 'vue';

export interface AttributionAddStepsProps {
  transitionDuration?: number;
}

const props = withDefaults(defineProps<AttributionAddStepsProps>(), {
  transitionDuration: 300,
});

const modelValue = defineModel<string | number>({ required: true });

defineSlots<{
  default: Slot;
}>();

const emit = defineEmits<{
  afterTransition: [to: string | number];
}>();

const WAIT_AFTER_TRANSITION = 10;

// Set after the afterTransition listeners ran (e.g. their scroll to top), so
// e2e tests can wait for the step to be settled.
const settledStep = ref<string | number>(modelValue.value);

function handleTransition(to: string | number) {
  setTimeout(() => {
    emit('afterTransition', to);
    settledStep.value = to;
  }, props.transitionDuration + WAIT_AFTER_TRANSITION);
}
</script>

<style scoped>
:global(.base-stepper .q-stepper__tab--active) {
  background: color-mix(in srgb, currentColor 9%, white 5%);
}
/* The span wraps ligature icons, Quasar's dark mode colors it black. */
:global(
  .base-stepper
    :is(.q-stepper__tab--active, .q-stepper__tab--done)
    :is(.q-icon, .q-icon > span)
) {
  color: white;
}

:global(.base-stepper .q-stepper__header) {
  min-height: 50px;
}
:global(.base-stepper .q-stepper__header .q-stepper__tab) {
  min-height: clamp(50px, 7svw, 72px);
}

/* Center center the icons */
:global(
  .base-stepper .q-stepper__header .q-stepper__tab:is(:last-child, :first-child)
) {
  justify-content: center;
}
:global(
  .base-stepper
    .q-stepper__header
    .q-stepper__tab:is(:last-child, :first-child)
    .q-stepper__dot
) {
  transform: none;
}
</style>
