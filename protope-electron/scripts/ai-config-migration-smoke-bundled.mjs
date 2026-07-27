// src/shared/ai/ollamaUtils.ts
function trimApiBaseURL(baseURL) {
  return baseURL.trim().replace(/\/+$/, "");
}
var OLLAMA_DEFAULT_ORIGIN = "http://localhost:11434";
var OLLAMA_DEFAULT_BASE_URL = `${OLLAMA_DEFAULT_ORIGIN}/v1`;

// src/shared/ai/providers.ts
var SETTINGS_AI_PROVIDERS = [
  {
    id: "deepseek",
    label: "DeepSeek",
    baseURL: "https://api.deepseek.com/v1",
    defaultModel: "deepseek-chat",
    models: ["deepseek-chat", "deepseek-reasoner"],
    docsURL: "https://platform.deepseek.com",
    description: "DeepSeek \u5B98\u65B9 OpenAI \u517C\u5BB9\u63A5\u53E3"
  },
  {
    id: "qwen",
    label: "Qwen\uFF08\u767E\u70BC\u6309\u91CF\uFF09",
    baseURL: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    defaultModel: "qwen-plus",
    models: ["qwen-turbo", "qwen-plus", "qwen-max", "qwen3-coder-plus"],
    docsURL: "https://bailian.console.aliyun.com",
    description: "\u963F\u91CC\u767E\u70BC\u6309\u91CF\u8BA1\u8D39\uFF08API Key \u4EE5 sk- \u5F00\u5934\uFF09"
  },
  {
    id: "xiaomi",
    label: "\u5C0F\u7C73 MiMo",
    baseURL: "https://api.xiaomimimo.com/v1",
    defaultModel: "mimo-v2.5-pro",
    models: ["mimo-v2.5-pro", "mimo-v2.5-omni", "mimo-v2-pro", "mimo-v2-omni"],
    docsURL: "https://platform.xiaomimimo.com",
    description: "\u5C0F\u7C73 MiMo \u5F00\u653E\u5E73\u53F0 OpenAI \u517C\u5BB9\u63A5\u53E3",
    apiKeyHint: "\u683C\u5F0F sk-... \u6216 tp-..."
  },
  {
    id: "volces_coding",
    label: "\u706B\u5C71\u65B9\u821F Coding Plan",
    baseURL: "https://ark.cn-beijing.volces.com/api/coding/v3",
    defaultModel: "ark-code-latest",
    models: [
      "ark-code-latest",
      "doubao-seed-2.0-code",
      "doubao-seed-2.0-pro",
      "doubao-seed-2.0-lite",
      "doubao-seed-code",
      "minimax-m2.5",
      "glm-4.7",
      "deepseek-v3.2",
      "kimi-k2.5"
    ],
    docsURL: "https://www.volcengine.com/docs/82379",
    description: "\u706B\u5C71\u65B9\u821F Coding Plan \u5957\u9910\u4E13\u7528\u5730\u5740\uFF08\u666E\u901A\u63A8\u7406 URL \u4E0D\u4F1A\u6D88\u8017\u5957\u9910\u989D\u5EA6\uFF09"
  },
  {
    id: "bailian_coding",
    label: "\u767E\u70BC Coding Plan",
    baseURL: "https://coding.dashscope.aliyuncs.com/v1",
    defaultModel: "qwen3-coder-plus",
    models: ["qwen3-coder-plus", "qwen3-coder-next", "qwen3-coder-flash"],
    docsURL: "https://help.aliyun.com/zh/model-studio/coding-plan",
    description: "\u963F\u91CC\u767E\u70BC Coding Plan \u5957\u9910\uFF08API Key \u4EE5 sk-sp- \u5F00\u5934\uFF0C\u4E0E\u6309\u91CF\u8BA1\u8D39\u4E0D\u4E92\u901A\uFF09",
    apiKeyHint: "\u683C\u5F0F sk-sp-..."
  },
  {
    id: "custom",
    label: "\u81EA\u5B9A\u4E49\u6A21\u578B",
    baseURL: "",
    defaultModel: "",
    models: [],
    docsURL: "https://platform.openai.com/docs/api-reference",
    description: "OpenAI \u517C\u5BB9\u534F\u8BAE\uFF08\u4EFB\u610F\u670D\u52A1\u5546 / \u81EA\u5EFA\u7F51\u5173 / \u8F6C\u53D1\u670D\u52A1\uFF09"
  },
  {
    id: "ollama",
    label: "\u672C\u5730\u6A21\u578B (Ollama)",
    baseURL: OLLAMA_DEFAULT_BASE_URL,
    defaultModel: "",
    models: [],
    requiresApiKey: false,
    isLocal: true,
    docsURL: "https://ollama.com",
    description: "\u672C\u5730 Ollama \u670D\u52A1\uFF08\u65E0\u9700 API Key\uFF0C\u9700\u5148 ollama serve\uFF09"
  }
];
var DEFAULT_AI_PROVIDER = "deepseek";
function getProviderConfig(id) {
  return SETTINGS_AI_PROVIDERS.find((p) => p.id === id) ?? SETTINGS_AI_PROVIDERS[0];
}

// src/shared/ai/configuredModels.ts
var SETTINGS_PROVIDER_IDS = new Set(
  SETTINGS_AI_PROVIDERS.map((item) => item.id)
);
function isSettingsProvider(id) {
  return SETTINGS_PROVIDER_IDS.has(id);
}
function templateToProvider(template) {
  return template;
}
function getTemplateLabel(template) {
  return getProviderConfig(template).label;
}
function getDefaultBaseURL(template) {
  if (template === "custom") return "";
  return getProviderConfig(template).baseURL;
}
function getDefaultModelId(template) {
  return getProviderConfig(template).defaultModel;
}
function entryToRequestFields(entry) {
  const trimmedBaseURL = trimApiBaseURL(entry.baseURL);
  const fallbackURL = getDefaultBaseURL(entry.template);
  return {
    provider: templateToProvider(entry.template),
    model: entry.modelId.trim(),
    baseURL: entry.template === "custom" || entry.template === "ollama" ? trimmedBaseURL : trimmedBaseURL || fallbackURL,
    apiKey: entry.apiKey.trim()
  };
}
function isEntryConfigured(entry) {
  if (entry.template === "ollama") {
    return Boolean(entry.modelId.trim());
  }
  if (entry.template === "custom") {
    return Boolean(entry.modelId.trim());
  }
  return Boolean(entry.apiKey.trim());
}
function entryToConfiguredModel(entry) {
  const { provider, model, baseURL, apiKey } = entryToRequestFields(entry);
  const label = entry.name.trim() || `${getTemplateLabel(entry.template)} \xB7 ${model}`;
  return {
    id: entry.id,
    name: entry.name.trim() || getTemplateLabel(entry.template),
    template: entry.template,
    provider,
    model,
    label,
    baseURL,
    apiKey
  };
}
function getConfiguredModels(state) {
  return [...state.modelEntries].filter((entry) => entry.enabled && isEntryConfigured(entry)).sort((a, b) => a.sortOrder - b.sortOrder).map(entryToConfiguredModel);
}
function resolveModelSelection(state, selection) {
  const configured2 = getConfiguredModels(state);
  if (configured2.length === 0) return null;
  if (selection) {
    if ("entryId" in selection) {
      return configured2.find((item) => item.id === selection.entryId) ?? null;
    }
    const matched = configured2.find(
      (item) => item.provider === selection.provider && item.model === selection.modelId
    );
    if (matched) return matched;
  }
  if (state.activeEntryId) {
    const active = configured2.find((item) => item.id === state.activeEntryId);
    if (active) return active;
  }
  return configured2[0];
}
function legacyProviderToTemplate(provider) {
  if (provider === "ollama") return "ollama";
  if (provider === "deepseek" || provider === "qwen" || provider === "xiaomi") return provider;
  if (provider === "volces_coding" || provider === "bailian_coding") return provider;
  if (provider === "custom") return "custom";
  return "deepseek";
}
function isLegacyProviderConfigured(provider, apiKeys, providerModels, fallbackModel = "") {
  const model = (providerModels[provider] ?? fallbackModel).trim();
  if (provider === "ollama") {
    return Boolean(model);
  }
  return Boolean(apiKeys[provider]?.trim());
}
function migrateLegacyConfig(legacy) {
  const provider = legacy.provider ?? DEFAULT_AI_PROVIDER;
  const apiKeys = legacy.apiKeys ?? {};
  const baseURLs = legacy.baseURLs ?? {};
  const providerModels = legacy.providerModels ?? {};
  const providerSetupOrder = (legacy.providerSetupOrder ?? []).filter(
    (id) => isSettingsProvider(id)
  );
  const orderedProviders = [
    ...providerSetupOrder,
    ...SETTINGS_AI_PROVIDERS.map((item) => item.id).filter((id) => !providerSetupOrder.includes(id))
  ];
  const seen = /* @__PURE__ */ new Set();
  const modelEntries = [];
  for (const legacyProvider of orderedProviders) {
    if (seen.has(legacyProvider)) continue;
    if (!isLegacyProviderConfigured(
      legacyProvider,
      apiKeys,
      providerModels,
      legacy.model ?? ""
    )) {
      continue;
    }
    seen.add(legacyProvider);
    const template = legacyProviderToTemplate(legacyProvider);
    const modelId = (providerModels[legacyProvider] ?? (legacyProvider === provider ? legacy.model : "") ?? "").trim() || getDefaultModelId(template);
    const config = getProviderConfig(legacyProvider);
    modelEntries.push({
      id: `legacy-${legacyProvider}`,
      name: legacyProvider === "ollama" ? modelId || config.label : config.label,
      template,
      modelId,
      baseURL: baseURLs[legacyProvider]?.trim() || config.baseURL,
      apiKey: apiKeys[legacyProvider]?.trim() ?? "",
      enabled: true,
      sortOrder: modelEntries.length
    });
  }
  const activeModel = (providerModels[provider] ?? legacy.model ?? "").trim();
  const activeEntry = modelEntries.find((entry) => {
    const entryProvider = templateToProvider(entry.template);
    return entryProvider === provider && entry.modelId === activeModel;
  }) ?? modelEntries[0];
  const activeFields = activeEntry ? entryToRequestFields(activeEntry) : {
    provider: DEFAULT_AI_PROVIDER,
    model: getProviderConfig(DEFAULT_AI_PROVIDER).defaultModel
  };
  return {
    modelEntries,
    activeEntryId: activeEntry?.id ?? null,
    provider: activeFields.provider,
    model: activeFields.model
  };
}
function normalizeAIConfigSnapshot(snapshot2) {
  const seenIds = /* @__PURE__ */ new Set();
  const modelEntries = snapshot2.modelEntries.map((entry) => {
    const rawTemplate = entry.template ?? "deepseek";
    const template = rawTemplate === "openai_compatible" ? "ollama" : rawTemplate;
    return { ...entry, template };
  }).filter((entry) => {
    if (!entry.id || seenIds.has(entry.id)) return false;
    seenIds.add(entry.id);
    return SETTINGS_PROVIDER_IDS.has(entry.template);
  }).map((entry, index) => ({ ...entry, sortOrder: index }));
  const activeEntryId = modelEntries.some((entry) => entry.id === snapshot2.activeEntryId) ? snapshot2.activeEntryId : modelEntries[0]?.id ?? null;
  return { modelEntries, activeEntryId };
}

// scripts/ai-config-migration-smoke-entry.ts
var results = [];
function assert(name, pass, detail) {
  results.push({ name, pass, detail });
  console.log(pass ? "PASS" : "FAIL", name, detail ?? "");
}
var migrated = migrateLegacyConfig({
  provider: "deepseek",
  model: "deepseek-chat",
  apiKeys: { deepseek: "sk-test", qwen: "sk-qwen" },
  baseURLs: {},
  providerModels: { deepseek: "deepseek-chat", qwen: "qwen-plus", ollama: "llama3:8b" },
  providerSetupOrder: ["deepseek", "qwen", "ollama"]
});
assert("migration creates 3 entries", migrated.modelEntries.length === 3, String(migrated.modelEntries.length));
assert(
  "migration active entry matches deepseek",
  migrated.activeEntryId === "legacy-deepseek",
  migrated.activeEntryId ?? "null"
);
assert(
  "migration ollama template",
  migrated.modelEntries.find((e) => e.id === "legacy-ollama")?.template === "ollama"
);
var snapshot = {
  modelEntries: migrated.modelEntries,
  activeEntryId: migrated.activeEntryId
};
var configured = getConfiguredModels(snapshot);
assert("all migrated entries configured", configured.length === 3, String(configured.length));
var disabledSnapshot = {
  modelEntries: migrated.modelEntries.map(
    (entry) => entry.id === "legacy-qwen" ? { ...entry, enabled: false } : entry
  ),
  activeEntryId: migrated.activeEntryId
};
assert(
  "disabled entry excluded",
  getConfiguredModels(disabledSnapshot).length === 2,
  String(getConfiguredModels(disabledSnapshot).length)
);
var resolvedById = resolveModelSelection(disabledSnapshot, { entryId: "legacy-qwen" });
assert("resolve by entryId ignores disabled", resolvedById === null);
var resolvedLegacy = resolveModelSelection(snapshot, {
  provider: "qwen",
  modelId: "qwen-plus"
});
assert("resolve legacy provider+modelId", resolvedLegacy?.id === "legacy-qwen", resolvedLegacy?.id);
var multiEntries = [
  {
    id: "ds-chat",
    name: "DeepSeek Chat",
    template: "deepseek",
    modelId: "deepseek-chat",
    baseURL: "https://api.deepseek.com/v1",
    apiKey: "sk-a",
    enabled: true,
    sortOrder: 0
  },
  {
    id: "ds-reasoner",
    name: "DeepSeek Reasoner",
    template: "deepseek",
    modelId: "deepseek-reasoner",
    baseURL: "https://api.deepseek.com/v1",
    apiKey: "sk-a",
    enabled: true,
    sortOrder: 1
  }
];
var multiConfigured = getConfiguredModels({
  modelEntries: multiEntries,
  activeEntryId: "ds-reasoner"
});
assert("multiple same-template entries", multiConfigured.length === 2, String(multiConfigured.length));
var requestFields = entryToRequestFields(multiEntries[1]);
assert(
  "ollama template maps to ollama provider",
  entryToRequestFields({
    ...multiEntries[0],
    template: "ollama",
    modelId: "qwen3:8b"
  }).provider === "ollama"
);
assert("deepseek request provider", requestFields.provider === "deepseek");
assert(
  "isEntryConfigured cloud needs key",
  !isEntryConfigured({
    template: "deepseek",
    modelId: "deepseek-chat",
    apiKey: ""
  })
);
assert(
  "isEntryConfigured ollama needs modelId",
  isEntryConfigured({
    template: "ollama",
    modelId: "llama3:8b",
    apiKey: ""
  })
);
assert(
  "isEntryConfigured custom needs modelId",
  isEntryConfigured({
    template: "custom",
    modelId: "gpt-4o-mini",
    apiKey: ""
  })
);
var legacyOpenAICompatibleSnapshot = {
  modelEntries: [
    {
      id: "legacy-oai",
      name: "old custom",
      template: "openai_compatible",
      modelId: "llama3:8b",
      baseURL: "http://localhost:11434/v1",
      apiKey: "",
      enabled: true,
      sortOrder: 0
    }
  ],
  activeEntryId: "legacy-oai"
};
var normalized = normalizeAIConfigSnapshot(legacyOpenAICompatibleSnapshot);
assert(
  "normalize maps openai_compatible to ollama",
  normalized.modelEntries[0]?.template === "ollama"
);
assert("normalize keeps active id", normalized.activeEntryId === "legacy-oai");
var failed = results.filter((item) => !item.pass);
if (failed.length > 0) {
  console.error("\nFailed cases:");
  for (const item of failed) {
    console.error("-", item.name, item.detail ?? "");
  }
  process.exit(1);
}
console.log(`
All ${results.length} ai-config migration smoke tests passed.`);
