/**
 * Formatter handler for the "Definition" custom section (loaded via core:require
 * in DefinitionSection.fragment.xml). Serialises a few service fields into a
 * pretty-printed JSON document shown in the Monaco-based CodeEditor control.
 */

/**
 * @namespace imposter.lab.admin.ext.fragment
 */
export function toJson(
  name: string,
  protocol: string,
  basePath: string,
  status: string,
  sourceUri: string,
): string {
  return JSON.stringify(
    {
      name: name ?? null,
      protocol: protocol ?? null,
      basePath: basePath ?? null,
      status: status ?? null,
      sourceUri: sourceUri ?? null,
    },
    null,
    2,
  );
}
