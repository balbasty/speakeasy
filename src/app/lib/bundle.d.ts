export function groupOf(id: string, families: readonly string[]): string;
export function bundleAt(exam: string, person: string, mark: string, group: string): string;
export function cutter(found: (id: string, sound: Uint8Array<ArrayBuffer>) => void): (bytes: Uint8Array) => void;
