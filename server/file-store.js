import fs from 'node:fs';
import { RatingStore } from './ratings.js';

export class FileStore extends RatingStore {
  constructor(file) {
    super();
    this.file = file;
    if (fs.existsSync(file)) for (const p of JSON.parse(fs.readFileSync(file, 'utf8'))) this.players.set(p.token, p);
  }
  save() {
    fs.writeFileSync(this.file + '.tmp', JSON.stringify([...this.players.values()].filter((p) => p.games)));
    fs.renameSync(this.file + '.tmp', this.file);
  }
}
