/** Raw tokens preserve precision, escaping, duplicate keys and source order. */
export interface JsonPrimitive {
  readonly type: 'string' | 'number' | 'boolean' | 'null'
  readonly raw: string
}

export interface JsonChild {
  readonly key: string | undefined
  readonly node: JsonNode
}

export interface JsonContainer {
  readonly type: 'object' | 'array'
  readonly children: readonly JsonChild[]
}

export type JsonNode = JsonPrimitive | JsonContainer

export function isContainer(node: JsonNode): node is JsonContainer {
  return node.type === 'object' || node.type === 'array'
}
