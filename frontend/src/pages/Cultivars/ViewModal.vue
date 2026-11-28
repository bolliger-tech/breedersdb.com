<template>
  <EntityFetchWrapper :error="error" :fetching="fetching">
    <EntityModalContent
      v-if="cultivar"
      sprite-icon="cultivar"
      :title="cultivar.display_name"
      :print-data="print || undefined"
      @edit="edit"
    >
      <template #title-text>
        <EntityName
          :cultivar="cultivar"
          :lot="cultivar.lot"
          :crossing="cultivar.lot?.crossing"
          no-link
        />
      </template>

      <template #default>
        <h3 class="q-my-md">{{ t('entity.basics') }}</h3>
        <CultivarEntityTable :cultivar="cultivar">
          <EntityViewTableRow
            :label="t('cultivars.pedigree.title')"
            render-empty
          >
            <q-btn
              v-if="parentKnown"
              flat
              dense
              no-caps
              padding="0"
              class="cultivar-pedigree-button"
              :label="t('base.show')"
              @click="pedigreeOpen = true"
            />
            <span v-else class="text-muted">
              {{ t('cultivars.pedigree.parentsUnknown') }}
            </span>
          </EntityViewTableRow>
        </CultivarEntityTable>
        <CultivarPedigreeDialog
          v-if="parentKnown"
          v-model="pedigreeOpen"
          :cultivar-id="cultivar.id"
          :display-name="cultivar.display_name"
        />

        <EntityViewAllAttributions :attributions="attributions" show-entity />

        <h3 class="q-mb-md">{{ t('plantGroups.title', 2) }}</h3>
        <EntityRelatedTable
          entity-key="plantGroups"
          :rows="cultivar.plant_groups || []"
          row-key="id"
          :columns="plantGroupColumns"
          default-sort-by="display_name"
          @row-click="(_, row) => $router.push(`/groups/${row.id}`)"
        >
          <template #body-cell-display_name="cellProps">
            <q-td key="display_name" :props="cellProps">
              <RouterLink
                :to="`/groups/${cellProps.row.id}`"
                class="undecorated-link"
              >
                {{ cellProps.row.display_name }}
              </RouterLink>
            </q-td>
          </template>
        </EntityRelatedTable>

        <h3 class="q-mb-md">{{ t('plants.active') }}</h3>
        <PlantList
          :rows="plantsActive"
          :visible-columns="[
            'label_id',
            'plant_group_name',
            'plant_row',
            'distance_plant_row_start',
            'orchard',
            'date_planted',
          ]"
        />

        <h3 class="q-mb-md">{{ t('plants.eliminated') }}</h3>
        <PlantList
          :rows="plantsDisabled"
          :visible-columns="[
            'label_id',
            'plant_group_name',
            'plant_row',
            'distance_plant_row_start',
            'orchard',
            'date_planted',
            'date_eliminated',
          ]"
        />
      </template>

      <template #action-left>
        <CultivarButtonDelete
          :cultivar-id="cultivar.id"
          @deleted="
            () => $router.push({ path: '/cultivars', query: route.query })
          "
        />
      </template>
    </EntityModalContent>
  </EntityFetchWrapper>
</template>

<script setup lang="ts">
import EntityModalContent from 'src/components/Entity/EntityModalContent.vue';
import CultivarButtonDelete from 'src/components/Cultivar/CultivarButtonDelete.vue';
import type { ResultOf } from 'src/graphql';
import { graphql } from 'src/graphql';
import { computed, ref } from 'vue';
import { cultivarFragment } from 'src/components/Cultivar/cultivarFragment';
import { useI18n } from 'src/composables/useI18n';
import { useRoute, useRouter } from 'vue-router';
import CultivarPedigreeDialog from 'src/components/Cultivar/CultivarPedigreeDialog.vue';
import { hasKnownParent } from 'src/components/Cultivar/pedigree';
import CultivarEntityTable from 'src/components/Cultivar/CultivarEntityTable.vue';
import EntityViewTableRow from 'src/components/Entity/View/EntityViewTableRow.vue';
import EntityName from 'src/components/Entity/EntityName.vue';
import {
  cachedAttributionsFragment,
  type CachedAttributionsFragment,
} from 'src/components/Attribution/cachedAttributionsFragment';
import EntityViewAllAttributions from 'src/components/Entity/View/EntityViewAllAttributions.vue';
import { plantGroupFragment } from 'src/components/PlantGroup/plantGroupFragment';
import { useLocalizedSort } from 'src/composables/useLocalizedSort';
import EntityRelatedTable from 'src/components/Entity/EntityRelatedTable.vue';
import { plantFragment } from 'src/components/Plant/plantFragment';
import PlantList from 'src/components/Plant/PlantList.vue';
import EntityFetchWrapper from 'src/components/Entity/EntityFetchWrapper.vue';
import { makeQrLabel } from 'src/utils/labelUtils';
import { useQuery } from '@urql/vue';

const props = defineProps<{ entityId: number | string }>();

const query = graphql(
  `
    query Cultivar(
      $id: Int!
      $CultivarWithLot: Boolean = true
      $LotWithOrchard: Boolean = false
      $LotWithCrossing: Boolean = true
      $PlantGroupWithCultivar: Boolean! = false
      $PlantWithSegments: Boolean! = true
      $CachedAttributionsWithEntites: Boolean! = true
    ) {
      cultivars_by_pk(id: $id) {
        ...cultivarFragment
        plant_groups {
          ...plantGroupFragment
          plantsActive: plants(where: { disabled: { _eq: false } }) {
            ...plantFragment
          }
          plantsDisabled: plants(where: { disabled: { _eq: true } }) {
            ...plantFragment
          }
        }
        cached_attributions {
          ...cachedAttributionsFragment
        }
      }
    }
  `,
  [
    cultivarFragment,
    plantGroupFragment,
    cachedAttributionsFragment,
    plantFragment,
  ],
);

const { data, fetching, error } = await useQuery({
  requestPolicy: 'cache-and-network',
  query,
  variables: { id: parseInt(props.entityId.toString()) },
  context: { additionalTypenames: ['cached_attributions'] },
});

const cultivar = computed(() => data.value?.cultivars_by_pk);

const parentKnown = computed(() => {
  const crossing = cultivar.value?.lot?.crossing;
  return !!crossing && hasKnownParent(crossing);
});
const pedigreeOpen = ref(false);

const attributions = computed(
  () =>
    (cultivar.value?.cached_attributions || []) as CachedAttributionsFragment[],
);

const plantsActive = computed(
  () => cultivar.value?.plant_groups.flatMap((pg) => pg.plantsActive) || [],
);
const plantsDisabled = computed(
  () => cultivar.value?.plant_groups.flatMap((pg) => pg.plantsDisabled) || [],
);

const { t, d } = useI18n();

const print = computed(
  () =>
    cultivar.value &&
    cultivar.value.label_id &&
    makeQrLabel({
      code: cultivar.value.label_id,
      desc: cultivar.value.display_name,
    }),
);

const route = useRoute();
const router = useRouter();
async function edit() {
  await router.push({
    path: `/cultivars/${props.entityId}/edit`,
    query: route.query,
  });
}

type PlantGroup = NonNullable<
  NonNullable<ResultOf<typeof query>['cultivars_by_pk']>['plant_groups']
>[0];

const { localizedSortPredicate } = useLocalizedSort();

const plantGroupColumns = [
  {
    name: 'display_name',
    label: t('entity.commonColumns.name'),
    align: 'left' as const,
    field: 'display_name',
    sortable: true,
    sort: (a: PlantGroup['display_name'], b: PlantGroup['display_name']) =>
      localizedSortPredicate(a, b),
  },
  {
    name: 'label_id',
    label: t('plantGroups.fields.labelId'),
    align: 'left' as const,
    field: 'label_id',
    sortable: true,
    sort: (a: PlantGroup['label_id'], b: PlantGroup['label_id']) =>
      localizedSortPredicate(a || '', b || ''),
  },
  {
    name: 'created',
    label: t('entity.commonColumns.created'),
    align: 'left' as const,
    field: (row: PlantGroup) => d(row.created, 'YmdHis'),
    sortable: true,
  },
];
</script>

<style lang="scss" scoped>
// Looks like the other values (e.g. the lot link) and keeps the row height.
.cultivar-pedigree-button {
  color: var(--q-link-color);
  min-height: 0;
  font-size: inherit;
  font-weight: inherit;
  line-height: inherit;
  vertical-align: baseline;
}
</style>
