import {
  DEFAULT_STATE,
  EMPTY_STATE,
  SCHEMA_VERSION,
  clone,
  normalizeState,
} from './logic.js';

export const LEGACY_STORAGE_KEY = 'plan-estudio-v1';
export const PROFILES_KEY = 'plan-estudio-profiles-v1';
export const ACTIVE_PROFILE_KEY = 'plan-estudio-active-profile-v1';
export const PROFILE_DATA_PREFIX = 'plan-estudio-data-v1:';
export const STORAGE_SCHEMA_VERSION = 3;

export function profileDataKey(profileId) {
  return `${PROFILE_DATA_PREFIX}${profileId}`;
}

export function generateProfileId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `profile-${crypto.randomUUID()}`;
  }
  return `profile-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function normalizeProfileName(value) {
  return String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 24);
}

export function profileInitial(name) {
  const chars = Array.from(normalizeProfileName(name));
  return chars.length > 0 ? chars[0].toLocaleUpperCase('es') : '?';
}

export function readProfilesFromStorage(storage = window.localStorage) {
  try {
    const raw = storage.getItem(PROFILES_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    const seen = new Set();
    const cleaned = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const id = typeof item.id === 'string' ? item.id.trim() : '';
      const name = normalizeProfileName(item.name);
      if (!id || !name || seen.has(id)) continue;
      seen.add(id);
      cleaned.push({
        id,
        name,
        createdAt: typeof item.createdAt === 'string' ? item.createdAt : '',
      });
    }
    return cleaned.length > 0 ? cleaned : null;
  } catch {
    return null;
  }
}

export function saveProfileState(
  profileId,
  profileState,
  storage = window.localStorage,
) {
  try {
    storage.setItem(
      profileDataKey(profileId),
      JSON.stringify({ schemaVersion: SCHEMA_VERSION, ...profileState }),
    );
    return true;
  } catch {
    return false;
  }
}

export function loadProfileState(profileId, storage = window.localStorage) {
  try {
    const key = profileDataKey(profileId);
    const raw = storage.getItem(key);
    if (!raw) return normalizeState(clone(EMPTY_STATE));
    const parsed = JSON.parse(raw);
    const normalized = normalizeState(parsed);
    // Migración de esquema: guarda la versión normalizada actual.
    if (parsed?.schemaVersion !== SCHEMA_VERSION) {
      try {
        storage.setItem(key, JSON.stringify(normalized));
      } catch {
        // Si no se puede guardar la migración, se usa en memoria.
      }
    }
    return normalized;
  } catch {
    return normalizeState(clone(EMPTY_STATE));
  }
}

export function saveProfilesToStorage(profiles, storage = window.localStorage) {
  try {
    storage.setItem(PROFILES_KEY, JSON.stringify(profiles));
    return true;
  } catch {
    return false;
  }
}

export function getStoredActiveProfileId(storage = window.localStorage) {
  try {
    return storage.getItem(ACTIVE_PROFILE_KEY);
  } catch {
    return null;
  }
}

export function saveActiveProfileIdToStorage(
  profileId,
  storage = window.localStorage,
) {
  try {
    storage.setItem(ACTIVE_PROFILE_KEY, profileId);
  } catch {
    // El perfil sigue activo en memoria aunque el navegador no permita guardar.
  }
}

export function initializeProfileStorage(storage = window.localStorage) {
  let profiles = readProfilesFromStorage(storage);
  if (!profiles) {
    const id = generateProfileId();
    profiles = [{ id, name: 'Mi plan', createdAt: new Date().toISOString() }];

    let legacyState = null;
    try {
      const legacyRaw = storage.getItem(LEGACY_STORAGE_KEY);
      if (legacyRaw) legacyState = normalizeState(JSON.parse(legacyRaw));
    } catch {
      legacyState = null;
    }

    const initialData = legacyState || normalizeState(clone(DEFAULT_STATE));
    const savedData = saveProfileState(id, initialData, storage);
    const savedProfiles = saveProfilesToStorage(profiles, storage);
    if (legacyState && savedData && savedProfiles) {
      try {
        storage.removeItem(LEGACY_STORAGE_KEY);
      } catch {
        // La clave antigua ya está migrada; si no se borra, se ignora.
      }
    }
  }

  const storedActive = getStoredActiveProfileId(storage);
  const activeProfileId = profiles.some((profile) => profile.id === storedActive)
    ? storedActive
    : profiles[0].id;
  saveActiveProfileIdToStorage(activeProfileId, storage);
  const state = loadProfileState(activeProfileId, storage);
  return { profiles, activeProfileId, state };
}
