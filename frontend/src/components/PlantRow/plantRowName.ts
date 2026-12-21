// row names are unique only within their orchard
export function makePlantRowName(plantRow: {
  name: string;
  orchard: { name: string };
}) {
  return `${plantRow.orchard.name} > ${plantRow.name}`;
}
