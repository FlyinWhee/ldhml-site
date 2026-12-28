// The 100 ids that the first version of the simulation added to registry/people.json by mistake (CLAUDE.md here): the build leaves them out.
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

export const simOnlyIds = async () => new Set(JSON.parse(await readFile(path.join(path.dirname(fileURLToPath(import.meta.url)), 'registry-ids.json'), 'utf8')));
