export function createMemoryStore() {
  const records = new Map();
  return {
    kind: 'memory',
    async get(id) {
      const value = records.get(id);
      return value ? Buffer.from(value) : null;
    },
    async put(id, bytes) {
      records.set(id, Buffer.from(bytes));
    },
    async delete(id) {
      records.delete(id);
    },
    async list() {
      return [...records.keys()];
    },
  };
}
