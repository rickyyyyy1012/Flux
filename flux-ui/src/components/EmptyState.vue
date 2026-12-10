<script setup lang="ts">
import { LogIn, Music4 } from 'lucide-vue-next'

import { t } from '@/i18n'

withDefaults(
  defineProps<{
    title: string
    description: string
    actionLabel?: string | null
  }>(),
  { actionLabel: t('Sign in to Apple Music') },
)

const emit = defineEmits<{ signIn: [] }>()
</script>

<template>
  <div class="empty">
    <span class="empty__mark">
      <Music4 :size="20" :stroke-width="1.7" />
    </span>
    <h2 class="empty__title">{{ title }}</h2>
    <p class="empty__description">{{ description }}</p>
    <button v-if="actionLabel" class="empty__action" type="button" @click="emit('signIn')">
      <LogIn :size="14" :stroke-width="2" />
      <span>{{ actionLabel }}</span>
    </button>
  </div>
</template>

<style scoped>
.empty {
  animation: empty-in var(--motion-base) var(--flux-ease) both;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 56px 24px;
  border-radius: var(--flux-radius);
  border: 1px dashed var(--flux-hairline-strong);
  background: rgba(255, 255, 255, 0.015);
  text-align: center;
}

.empty__mark {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  margin-bottom: 4px;
  border-radius: 12px;
  color: var(--flux-text-muted);
  background: var(--flux-card);
  border: 1px solid var(--flux-hairline);
}

.empty__title {
  font-size: 16px;
  font-weight: 600;
  letter-spacing: -0.02em;
}

.empty__description {
  max-width: 360px;
  font-size: 12.5px;
  color: var(--flux-text-muted);
}

.empty__action {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 34px;
  margin-top: 8px;
  padding: 0 16px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  color: #0a0b10;
  background: var(--flux-text);
  transition:
    transform var(--motion-base) var(--flux-ease),
    background var(--motion-base) var(--flux-ease);
}

@keyframes empty-in {
  from {
    opacity: 0;
    transform: translateY(4px);
  }
}

.empty__action:hover {
  background: #fff;
  transform: translateY(-1px);
}

.empty__action:focus-visible {
  outline: 2px solid var(--flux-focus);
  outline-offset: 3px;
}
</style>
