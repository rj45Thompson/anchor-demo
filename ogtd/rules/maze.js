// Mazing mode lands in step 4; classic games never call these.
export function mazeBoard() { throw new Error('maze mode is not built yet'); }
export function mazeInit() {}
export function mazeMoveCreep() { return false; }
export function mazePlace() {}
export function mazeRemove() {}
export function mazeCheck() { return 'outside'; }
export function mazeFlies() { return false; }
