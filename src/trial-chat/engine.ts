import type { Loadable } from '../pool.ts';
import type { Ready } from '../running.ts';
import type { Chat } from './models.ts';

export interface Said { who: 'you' | 'examiner'; text: string }
/** How long one reply took, from the moment it was asked for. `tokens` and `perSecond` are the engine's own numbers, when it gives them. */
export interface Speed { firstMs: number; allMs: number; tokens?: number; perSecond?: number }
export interface Made { text: string; speed: Speed }

/** A large model, ready to talk: text in, text out, and nothing else. The page and the tests only know this, so a stand-in can take the place of the real engine. */
export interface ChatEngine extends Loadable {
  readonly ready: Promise<Ready>;
  /** Begins a talk again: the instructions, and what has been said so far. The model reads them now, not when the next turn comes. */
  open(system: string, talk: readonly Said[]): Promise<void>;
  /** The reply to one turn. It joins the talk, and so does the turn. `onWords` gets all the words so far. */
  reply(turn: string, onWords?: (soFar: string) => void): Promise<Made>;
  stop(): Promise<void>;
}
export type StartChat = (chat: Chat, save: boolean, onProgress: (done: number | 'starting') => void) => ChatEngine;
