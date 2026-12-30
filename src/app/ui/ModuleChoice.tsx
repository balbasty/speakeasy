import { MODULES, saveModule, useModule } from '../lib/module.ts';
import type { Module } from '../lib/types.ts';

/** General Training or Academic, where the two are not the same. */
export function ModuleChoice({ skill }: { skill: string }) {
  const now = useModule();
  return <div class="seg modules" role="group" aria-label={`Which ${skill}`}>{(Object.keys(MODULES) as Module[]).map(m => <button key={m} type="button" aria-pressed={m === now} onClick={() => saveModule(m)}>{MODULES[m]}</button>)}</div>;
}
