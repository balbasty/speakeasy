import workerUrl from './worker.ts?worker&url';
import { ModelWorker } from '../running.ts';
import type { ChatEngine, Made, Said, StartChat } from './engine.ts';
import type { Chat } from './models.ts';
import type { Answer, Work } from './worker.ts';

/** A worker with one large model. */
class RealChat extends ModelWorker<{ chat: Chat; save: boolean }, Work, Answer> implements ChatEngine {
  constructor(chat: Chat, save: boolean, onProgress: (done: number | 'starting') => void) { super(workerUrl, { chat, save }, onProgress, 'classic'); }
  async open(system: string, talk: readonly Said[]) { await this.send({ open: { system, talk } }); }
  async reply(turn: string, onWords?: (soFar: string) => void) { return (await this.send({ turn }, [], onWords)).answer as Made; }
}
export const startChat: StartChat = (chat, save, onProgress) => new RealChat(chat, save, onProgress);
