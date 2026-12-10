<script setup lang="ts">
import { t } from '@/i18n'
</script>

<template>
  <span class="explicit" role="img" :aria-label="t('Explicit')" :title="t('Explicit')">E</span>
</template>

<style scoped>
/* A small dark square: it never grows a row or changes its height. */
.explicit {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 13px;
  width: 13px;
  height: 13px;
  margin-left: 6px;
  border-radius: 3px;
  border: 1px solid rgba(255, 255, 255, 0.3);
  background: #0b0b0d;
  color: #fff;
  font-size: 9px;
  font-weight: 700;
  line-height: 1;
  vertical-align: middle;
}
</style>
