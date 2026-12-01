export const CHAINS = {
  vkusno: {
    name: "Вкусно — и точка",
    color: "#e8490f",
    dark: "#9c3009",
    emoji: "🍔",
  },
  rostics: {
    name: "ROSTIC'S",
    color: "#c8102e",
    dark: "#8a0b20",
    emoji: "🍗",
  },
  burgerking: {
    name: "Бургер Кинг",
    color: "#502314",
    dark: "#31150c",
    emoji: "👑",
  },
  dodo: {
    name: "Додо Пицца",
    color: "#ff6900",
    dark: "#b34a00",
    emoji: "🍕",
  },
} as const;

export type ChainId = keyof typeof CHAINS;

export const CHAIN_IDS = Object.keys(CHAINS) as ChainId[];

export function isChainId(value: string): value is ChainId {
  return CHAIN_IDS.includes(value as ChainId);
}

export function chainName(value: string): string {
  return isChainId(value) ? CHAINS[value].name : value;
}