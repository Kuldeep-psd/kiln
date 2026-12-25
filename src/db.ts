// Tiny IndexedDB key-value store. Projects are JSON; assets are Blobs.
const open = new Promise<IDBDatabase>((resolve, reject) => {
  // Kiln's name before the rename. Changing it would hide everyone's saved projects.
  const req = indexedDB.open('workbench', 1)
  req.onupgradeneeded = () => req.result.createObjectStore('kv')
  req.onsuccess = () => resolve(req.result)
  req.onerror = () => reject(req.error)
})

function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  return open.then(db => new Promise((resolve, reject) => {
    const req = fn(db.transaction('kv', mode).objectStore('kv'))
    req.onsuccess = () => resolve(req.result as T)
    req.onerror = () => reject(req.error)
  }))
}

export const get = <T>(key: string) => tx<T | undefined>('readonly', s => s.get(key))
export const set = (key: string, value: unknown) => tx<void>('readwrite', s => s.put(value, key))
export const del = (key: string) => tx<void>('readwrite', s => s.delete(key))
export const keys = (prefix: string) =>
  tx<string[]>('readonly', s => s.getAllKeys(IDBKeyRange.bound(prefix, prefix + '￿')))
