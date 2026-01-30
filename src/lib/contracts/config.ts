import { baseSepolia, base } from "wagmi/chains";

// Contract addresses per chain
export const CONTRACT_ADDRESSES = {
  [baseSepolia.id]: {
    futToken: "0x8c99196892257314FaeADbB0AD93D533F920f918" as `0x${string}`,
    marketCredit: "0xC91BA20D143409490b23bb570A4077BFbFD8EF82" as `0x${string}`,
    adminNFT: "0x1e1E9e483caF94Eb00a05a2cF3112d3C533a6f57" as `0x${string}`,
    employeeCredit: "0x19F114f8b1087dA449aD1991eE4E9977c9e6489A" as `0x${string}`,
    marketFactory: "0xeEc8482AdA8EA3c789AC6f0CC30362cBa3715a26" as `0x${string}`,
  },
  [base.id]: {
    // Mainnet addresses (to be deployed)
    futToken: "0x0000000000000000000000000000000000000000" as `0x${string}`,
    marketCredit: "0x0000000000000000000000000000000000000000" as `0x${string}`,
    adminNFT: "0x0000000000000000000000000000000000000000" as `0x${string}`,
    employeeCredit: "0x0000000000000000000000000000000000000000" as `0x${string}`,
    marketFactory: "0x0000000000000000000000000000000000000000" as `0x${string}`,
  },
} as const;

// Default chain for the app
export const DEFAULT_CHAIN = baseSepolia;

// Get addresses for a specific chain
export function getContractAddresses(chainId: number) {
  return CONTRACT_ADDRESSES[chainId as keyof typeof CONTRACT_ADDRESSES] ?? CONTRACT_ADDRESSES[baseSepolia.id];
}
