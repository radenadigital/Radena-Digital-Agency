import rawHooks from '../data/hooks.json';

export interface HookTemplateItem {
  id: string;
  formula: string;
  platform: string;
  adSafeLevel: string;
  titleId: string;
  hookTemplate: string;
  exampleId: string;
  bodyScriptTemplate: string;
  ctaTemplate: string;
  visualDirection: string;
}

export const HOOK_LIBRARY: HookTemplateItem[] = rawHooks as HookTemplateItem[];

export const HOOK_FORMULAS: string[] = Array.from(
  new Set(HOOK_LIBRARY.map((h) => h.formula))
);

export function extractHookVariables(item: HookTemplateItem): string[] {
  const combined = `${item.hookTemplate} ${item.bodyScriptTemplate} ${item.ctaTemplate}`;
  const seen = new Set<string>();
  const keys: string[] = [];
  const re = /\{([a-zA-Z0-9_]+)\}/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(combined)) !== null) {
    if (!seen.has(match[1])) {
      seen.add(match[1]);
      keys.push(match[1]);
    }
  }
  return keys;
}

export function formatHookVariableLabel(key: string): string {
  return key
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function renderHookTemplate(
  template: string,
  values: Record<string, string>
): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_match, key: string) => {
    const val = values[key]?.trim();
    return val ? val : `[${key.replace(/_/g, ' ')}]`;
  });
}
