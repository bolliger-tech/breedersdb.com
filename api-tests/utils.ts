import { adminHeaders, postOrFail } from './fetch';

export const iso8601dateRegex =
  /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?(([+-]\d\d:\d\d)|Z)?$/i;

/** As admin, because the role user can't create a variety crossing. */
export async function insertVarietyCrossing() {
  const { data } = await postOrFail(
    {
      query: /* GraphQL */ `
        mutation InsertVarietyCrossing {
          insert_crossings_one(
            object: {
              name: "APPLE"
              is_variety: true
              lots: {
                data: {
                  name_segment: "000"
                  orchard: { data: { name: "Variety orchard" } }
                }
              }
            }
          ) {
            id
            lots {
              id
            }
          }
        }
      `,
    },
    adminHeaders,
  );
  const crossing = data.insert_crossings_one;
  return { crossing_id: crossing.id, lot_id: crossing.lots[0].id };
}
