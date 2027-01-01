import { mkdir, readdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const SAFE_ID = /^[a-f0-9]{32}$/;

export function createFsStore(directory) {
  const fileFor = (id) => {
    if (!SAFE_ID.test(id)) throw new Error('Invalid envelope id.');
    return join(directory, `${id}.bin`);
  };
  return {
    kind: 'filesystem',
    async get(id) {
      try {
        return await readFile(fileFor(id));
      } catch (error) {
        if (error.code === 'ENOENT') return null;
        throw error;
      }
    },
    async put(id, bytes) {
      await mkdir(directory, { recursive: true });
      await writeFile(fileFor(id), bytes);
    },
    async delete(id) {
      try {
        await unlink(fileFor(id));
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
    },
    async list() {
      try {
        const names = await readdir(directory);
        return names.filter((name) => name.endsWith('.bin')).map((name) => name.slice(0, -4)).filter((id) => SAFE_ID.test(id));
      } catch (error) {
        if (error.code === 'ENOENT') return [];
        throw error;
      }
    },
  };
}
