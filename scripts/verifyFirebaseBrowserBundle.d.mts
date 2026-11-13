type FirebaseBrowserSourceMap = {
  sources?: string[];
  sourcesContent?: Array<string | null>;
};

type BundleEvaluation = {
  passed: boolean;
  message: string;
};

export function evaluateFirebaseBrowserBundle(
  sourceMap: FirebaseBrowserSourceMap,
): BundleEvaluation;
