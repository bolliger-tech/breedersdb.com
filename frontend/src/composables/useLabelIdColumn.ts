import { useI18n } from 'src/composables/useI18n';

export function useLabelIdColumn() {
  const { t } = useI18n();

  return {
    name: 'label_id',
    label: t('entity.commonColumns.labelId'),
    align: 'left' as const,
    field: 'label_id',
    sortable: true,
  };
}
