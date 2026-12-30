// The right answers since the last wrong one.
export const inARow = (rights: boolean[]): number => rights.length - 1 - rights.lastIndexOf(false);
