let generation = 0;

export const nextWalletConnectionGeneration = () => ++generation;
export const getWalletConnectionGeneration = () => generation;
