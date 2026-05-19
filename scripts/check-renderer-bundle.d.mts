export const DEFAULT_INITIAL_JS_BUDGET: number;
export const DEFAULT_LAZY_JS_BUDGET: number;

export function checkRendererBundle(options?: {
  root?: string;
  initialJsBudget?: number;
  lazyJsBudget?: number;
}): {
  failures: string[];
};
