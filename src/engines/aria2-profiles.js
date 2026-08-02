import { testAria2Connection } from "./aria2-engine.js";

export const ARIA2_PROFILES_STORAGE_KEY = "aria2Profiles";

function createProfileId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `aria2-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeProfile(input, { id, isDefault = false } = {}) {
  const name = String(input?.name || "").trim();
  if (!name) throw new Error("Aria2 profile name is required");

  const rawDomain = String(input?.domain || "").trim();
  let parsed;
  try {
    parsed = new URL(rawDomain);
  } catch {
    throw new Error("Aria2 profile domain must be an http or https URL");
  }
  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new Error("Aria2 profile domain must use http or https");
  }
  if (parsed.pathname !== "/" || parsed.search || parsed.hash || parsed.username || parsed.password) {
    throw new Error("Aria2 profile domain must be a plain origin");
  }
  if (parsed.port) {
    throw new Error("Aria2 profile port must use the separate port field");
  }
  const domain = parsed.origin;

  const port = String(input?.port || "6800").trim();
  const portNumber = Number(port);
  if (!Number.isInteger(portNumber) || portNumber < 1 || portNumber > 65535) {
    throw new Error("Aria2 profile port must be between 1 and 65535");
  }

  const rawPath = String(input?.path || "/jsonrpc").trim();
  const path = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;

  return {
    id: String(id || input?.id || ""),
    name,
    domain,
    port,
    path,
    token: String(input?.token || ""),
    dir: String(input?.dir || "").trim(),
    default: isDefault
  };
}

function ensureSingleDefault(profiles, preferredId = null) {
  if (profiles.length === 0) return [];
  const selectedId =
    (preferredId && profiles.some((profile) => profile.id === preferredId) && preferredId) ||
    profiles.find((profile) => profile.default)?.id ||
    profiles[0].id;
  return profiles.map((profile) => ({
    ...profile,
    default: profile.id === selectedId
  }));
}

export function createAria2ProfileStore({
  storage,
  storageKey = ARIA2_PROFILES_STORAGE_KEY,
  idFactory = createProfileId,
  connectionTester = testAria2Connection
} = {}) {
  if (!storage?.get || !storage?.set) {
    throw new Error("Aria2 profile store requires get/set storage");
  }

  async function readProfiles() {
    const stored = await storage.get(storageKey);
    if (!Array.isArray(stored)) return [];
    return ensureSingleDefault(stored.map((profile) => ({ ...profile })));
  }

  async function writeProfiles(profiles, preferredId = null) {
    const normalized = ensureSingleDefault(profiles, preferredId);
    await storage.set(storageKey, normalized);
    return normalized;
  }

  async function list() {
    return readProfiles();
  }

  async function get(id) {
    const profiles = await readProfiles();
    return profiles.find((profile) => profile.id === id) || null;
  }

  async function getDefault() {
    const profiles = await readProfiles();
    return profiles.find((profile) => profile.default) || null;
  }

  async function create(input) {
    const profiles = await readProfiles();
    const id = String(idFactory());
    if (!id || profiles.some((profile) => profile.id === id)) {
      throw new Error("Aria2 profile id must be unique");
    }
    const shouldBeDefault = profiles.length === 0 || input?.default === true;
    const profile = normalizeProfile(input, { id, isDefault: shouldBeDefault });
    const saved = await writeProfiles(
      [...profiles, profile],
      shouldBeDefault ? id : null
    );
    return saved.find((entry) => entry.id === id);
  }

  async function update(id, changes) {
    const profiles = await readProfiles();
    const index = profiles.findIndex((profile) => profile.id === id);
    if (index < 0) throw new Error(`Aria2 profile not found: ${id}`);

    const current = profiles[index];
    const shouldBeDefault = changes?.default === true || current.default;
    const updated = normalizeProfile(
      { ...current, ...changes },
      { id: current.id, isDefault: shouldBeDefault }
    );
    profiles[index] = updated;
    const saved = await writeProfiles(
      profiles,
      changes?.default === true ? current.id : null
    );
    return saved.find((profile) => profile.id === current.id);
  }

  async function remove(id) {
    const profiles = await readProfiles();
    const remaining = profiles.filter((profile) => profile.id !== id);
    if (remaining.length === profiles.length) return false;
    await writeProfiles(remaining);
    return true;
  }

  async function setDefault(id) {
    const profiles = await readProfiles();
    if (!profiles.some((profile) => profile.id === id)) {
      throw new Error(`Aria2 profile not found: ${id}`);
    }
    const saved = await writeProfiles(profiles, id);
    return saved.find((profile) => profile.id === id);
  }

  async function testConnection(id) {
    const profile = await get(id);
    if (!profile) throw new Error(`Aria2 profile not found: ${id}`);
    return connectionTester(profile);
  }

  return {
    list,
    get,
    getDefault,
    create,
    update,
    remove,
    setDefault,
    testConnection
  };
}

export default createAria2ProfileStore;
