import { graphql, type FragmentOf } from 'src/graphql';
import {
  attributeFragment,
  type AttributeFragment,
} from 'src/components/Attribute/attributeFragment';

type Fragment = FragmentOf<typeof attributionFormFragment>;

export type AttributionFormFragment = Omit<
  Fragment,
  'attribution_form_fields'
> & {
  attribution_form_fields: (Omit<
    Fragment['attribution_form_fields'][0],
    'attribute'
  > & {
    attribute: AttributeFragment;
  })[];
};

export const attributionFormFieldFragment = graphql(
  `
    fragment attributionFormFieldFragment on attribution_form_fields @_unmask {
      id
      priority
      required
      attribute {
        ...attributeFragment
      }
    }
  `,
  [attributeFragment],
);

// For the additionalTypenames of queries with the attributionFormFragment: its
// result contains no attributes if all attributes of the form are disabled, so
// enabling one wouldn't invalidate the cached result.
export const attributionFormTypenames = ['attribution_forms', 'attributes'];

export const attributionFormFragment = graphql(
  `
    fragment attributionFormFragment on attribution_forms @_unmask {
      id
      name
      description
      disabled
      attribution_form_fields(
        where: { attribute: { disabled: { _eq: false } } }
        order_by: { priority: asc }
      ) {
        ...attributionFormFieldFragment
      }
      created
      modified
    }
  `,
  [attributionFormFieldFragment],
);
