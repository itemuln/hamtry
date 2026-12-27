// Account-scoped, in-memory GET cache. Concurrent readers share one fetch;
// invalidation detaches an in-flight result so it cannot repopulate the cache.
export function createAccountCache(fetcher, ttl = 60000, now = Date.now) {
  const entries = new Map()
  const key = (owner, path) => JSON.stringify([owner, path])
  const fresh = (entry) => entry && entry.expires > now()
  return {
    peek(owner, path) {
      const entry = entries.get(key(owner, path))
      return fresh(entry) ? structuredClone(entry.value) : undefined
    },
    read(owner, path, { signal } = {}) {
      if (!owner) return Promise.reject(new Error('Account is required'))
      if (signal?.aborted) return Promise.reject(signal.reason)
      const id = key(owner, path)
      let entry = entries.get(id)
      if (!fresh(entry) && !entry?.pending) {
        entry = {}
        entries.set(id, entry)
        const current = entry
        current.pending = Promise.resolve().then(() => fetcher(path)).then(value => {
          if (entries.get(id) === current) {
            current.value = value
            current.expires = now() + ttl
            current.pending = null
          }
          return value
        }, error => {
          if (entries.get(id) === current) entries.delete(id)
          throw error
        })
      }
      const result = entry.pending || Promise.resolve(entry.value)
      if (!signal) return result.then(value => structuredClone(value))
      return new Promise((resolve, reject) => {
        const abort = () => reject(signal.reason)
        signal.addEventListener('abort', abort, { once: true })
        result.then(value => { if (!signal.aborted) resolve(structuredClone(value)) }, reject)
          .finally(() => signal.removeEventListener('abort', abort))
      })
    },
    set(owner, path, value) {
      if (owner) entries.set(key(owner, path), { value: structuredClone(value), expires: now() + ttl })
    },
    invalidate(owner, paths) {
      for (const id of entries.keys()) {
        const [account, path] = JSON.parse(id)
        if ((!owner || account === owner) && (!paths || paths.includes(path))) entries.delete(id)
      }
    },
  }
}
