/**
 * 本地持久化：IndexedDB（照片/视频/音频二进制）+ localStorage（文字、主题、自定义色板）
 */

const DB_NAME = 'xmas-lumiere-v1';
const DB_VER = 1;
const STORE_PHOTOS = 'photos';
const STORE_MUSIC = 'music';

const KEY_SETTINGS = 'xmas-lumiere-settings';

function openDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VER);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PHOTOS)) {
        db.createObjectStore(STORE_PHOTOS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_MUSIC)) {
        db.createObjectStore(STORE_MUSIC);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function loadSettings() {
  const defaults = {
    title: 'Merry Christmas',
    greeting: '愿冬夜星辰与漫天微光，皆为你而亮',
    theme: 'champagne',
    customColors: null, // { tree, light, accent, sky } 或 null
    songId: 'silentNight',
    autoOrbit: true,
  };
  try {
    const raw = localStorage.getItem(KEY_SETTINGS);
    if (!raw) return defaults;
    return { ...defaults, ...JSON.parse(raw) };
  } catch {
    return defaults;
  }
}

export function saveSettings(partial) {
  try {
    const cur = loadSettings();
    localStorage.setItem(KEY_SETTINGS, JSON.stringify({ ...cur, ...partial }));
  } catch {}
}

export async function loadSavedPhotos() {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PHOTOS, 'readonly');
      const req = tx.objectStore(STORE_PHOTOS).getAll();
      req.onsuccess = () => {
        const list = (req.result || []).sort((a, b) => (a.order || 0) - (b.order || 0));
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function savePhotoItem(item) {
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PHOTOS, 'readwrite');
      tx.objectStore(STORE_PHOTOS).put(item);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  } catch {}
}

export async function deletePhotoItem(id) {
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PHOTOS, 'readwrite');
      tx.objectStore(STORE_PHOTOS).delete(id);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  } catch {}
}

export async function clearSavedPhotos() {
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PHOTOS, 'readwrite');
      tx.objectStore(STORE_PHOTOS).clear();
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  } catch {}
}

export async function loadSavedMusic() {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_MUSIC, 'readonly');
      const req = tx.objectStore(STORE_MUSIC).get('track');
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function saveCustomMusic(blob, name) {
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_MUSIC, 'readwrite');
      tx.objectStore(STORE_MUSIC).put({ blob, name }, 'track');
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  } catch {}
}

export async function clearCustomMusic() {
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_MUSIC, 'readwrite');
      tx.objectStore(STORE_MUSIC).delete('track');
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  } catch {}
}
