import {
  buildClientSchema,
  getIntrospectionQuery,
  isObjectType,
  printType,
} from 'graphql';
import { runQuery } from './runQuery';

export async function describeSchema(
  authorization: string,
  typeNames: string[] = [],
) {
  const { json, hasErrors } = await runQuery(
    authorization,
    getIntrospectionQuery(),
  );
  if (hasErrors) {
    throw new Error(`Failed to load the schema: ${json}`);
  }
  const schema = buildClientSchema(JSON.parse(json).data);

  if (!typeNames.length) {
    return Object.values(schema.getQueryType()!.getFields())
      .map((field) => `${field.name}: ${field.type}`)
      .join('\n');
  }

  const unknown = typeNames.filter((name) => !schema.getType(name));
  if (unknown.length) {
    throw new Error(
      `Unknown types: ${unknown.join(', ')}. Call this tool without type names to list the available query fields and their types.`,
    );
  }

  return typeNames
    .map((name) => {
      const type = schema.getType(name)!;
      if (isObjectType(type)) {
        // Hasura repeats the same descriptions for the arguments of every
        // relationship, which makes up most of the text
        for (const field of Object.values(type.getFields())) {
          field.args.forEach((arg) => (arg.description = undefined));
        }
      }
      return printType(type);
    })
    .join('\n\n');
}
