import YAML from 'yaml';
import type { ImposterConfig, OpenApiSpec } from './types.js';

/** Serialise a canonical Imposter config to deterministic YAML. */
export function toImposterYaml(config: ImposterConfig): string {
  return YAML.stringify(config, { indent: 2 });
}

/** Parse a raw spec document (JSON or YAML) into an OpenAPI object. */
export function loadSpec(raw: string): OpenApiSpec {
  return YAML.parse(raw) as OpenApiSpec;
}
