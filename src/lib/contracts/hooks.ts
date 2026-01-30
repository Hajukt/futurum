"use client";

import { useReadContract, useWriteContract, useWaitForTransactionReceipt, useAccount, useChainId } from "wagmi";
import { parseEther, formatEther } from "viem";
import { getContractAddresses } from "./config";
import {
  FUT_TOKEN_ABI,
  MARKET_FACTORY_ABI,
  LMSR_MARKET_ABI,
  EMPLOYEE_CREDIT_ABI,
  MARKET_ADMIN_NFT_ABI,
  MARKET_CREDIT_ABI,
} from "./abis";

// ============================================================================
// FUT Token Hooks
// ============================================================================

export function useFutBalance() {
  const { address } = useAccount();
  const chainId = useChainId();
  const addresses = getContractAddresses(chainId);

  return useReadContract({
    address: addresses.futToken,
    abi: FUT_TOKEN_ABI,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    query: { 
      enabled: !!address,
      refetchOnWindowFocus: true,
      staleTime: 0, // Always refetch
    },
  });
}

export function useFutAllowance(spender: `0x${string}` | undefined) {
  const { address } = useAccount();
  const chainId = useChainId();
  const addresses = getContractAddresses(chainId);

  return useReadContract({
    address: addresses.futToken,
    abi: FUT_TOKEN_ABI,
    functionName: "allowance",
    args: address && spender ? [address, spender] : undefined,
    query: { 
      enabled: !!address && !!spender,
      refetchOnWindowFocus: true,
      staleTime: 0,
    },
  });
}

export function useApproveFut() {
  const chainId = useChainId();
  const addresses = getContractAddresses(chainId);
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const approve = (spender: `0x${string}`, amount: bigint) => {
    writeContract({
      address: addresses.futToken,
      abi: FUT_TOKEN_ABI,
      functionName: "approve",
      args: [spender, amount],
    });
  };

  return { approve, hash, isPending, isConfirming, isSuccess, error };
}

// ============================================================================
// Market Factory Hooks
// ============================================================================

export function useCreditPrice() {
  const chainId = useChainId();
  const addresses = getContractAddresses(chainId);

  return useReadContract({
    address: addresses.marketFactory,
    abi: MARKET_FACTORY_ABI,
    functionName: "creditPriceFut",
  });
}

export function useUserCredits() {
  const { address } = useAccount();
  const chainId = useChainId();
  const addresses = getContractAddresses(chainId);

  return useReadContract({
    address: addresses.marketFactory,
    abi: MARKET_FACTORY_ABI,
    functionName: "creditsOf",
    args: address ? [address] : undefined,
    query: { 
      enabled: !!address,
      refetchOnWindowFocus: true,
      staleTime: 0,
    },
  });
}

export function useTotalMarkets() {
  const chainId = useChainId();
  const addresses = getContractAddresses(chainId);

  return useReadContract({
    address: addresses.marketFactory,
    abi: MARKET_FACTORY_ABI,
    functionName: "totalMarkets",
  });
}

export function useAllMarkets() {
  const chainId = useChainId();
  const addresses = getContractAddresses(chainId);

  return useReadContract({
    address: addresses.marketFactory,
    abi: MARKET_FACTORY_ABI,
    functionName: "getAllMarkets",
  });
}

export function useMarketAddress(marketId: bigint | undefined) {
  const chainId = useChainId();
  const addresses = getContractAddresses(chainId);

  return useReadContract({
    address: addresses.marketFactory,
    abi: MARKET_FACTORY_ABI,
    functionName: "marketById",
    args: marketId !== undefined ? [marketId] : undefined,
    query: { enabled: marketId !== undefined },
  });
}

export function useBuyCredits() {
  const chainId = useChainId();
  const addresses = getContractAddresses(chainId);
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const buyCredits = (amount: bigint) => {
    writeContract({
      address: addresses.marketFactory,
      abi: MARKET_FACTORY_ABI,
      functionName: "buyCredits",
      args: [amount],
    });
  };

  return { buyCredits, hash, isPending, isConfirming, isSuccess, error };
}

export function useRedeemCredit() {
  const chainId = useChainId();
  const addresses = getContractAddresses(chainId);
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const redeemCredit = (
    question: string,
    outcomeLabels: string[],
    liquidityParameter: bigint,
    endTime: bigint,
    adminRecipient: `0x${string}`
  ) => {
    writeContract({
      address: addresses.marketFactory,
      abi: MARKET_FACTORY_ABI,
      functionName: "redeemCredit",
      args: [question, outcomeLabels, liquidityParameter, endTime, adminRecipient],
    });
  };

  return { redeemCredit, hash, isPending, isConfirming, isSuccess, error };
}

// ============================================================================
// LMSR Market Hooks
// ============================================================================

export function useMarketData(marketAddress: `0x${string}` | undefined) {
  const question = useReadContract({
    address: marketAddress,
    abi: LMSR_MARKET_ABI,
    functionName: "question",
    query: { enabled: !!marketAddress },
  });

  const outcomes = useReadContract({
    address: marketAddress,
    abi: LMSR_MARKET_ABI,
    functionName: "getOutcomeLabels",
    query: { enabled: !!marketAddress },
  });

  const prices = useReadContract({
    address: marketAddress,
    abi: LMSR_MARKET_ABI,
    functionName: "getPrices",
    query: { enabled: !!marketAddress },
  });

  const shares = useReadContract({
    address: marketAddress,
    abi: LMSR_MARKET_ABI,
    functionName: "getShares",
    query: { enabled: !!marketAddress },
  });

  const status = useReadContract({
    address: marketAddress,
    abi: LMSR_MARKET_ABI,
    functionName: "status",
    query: { enabled: !!marketAddress },
  });

  const liquidityParam = useReadContract({
    address: marketAddress,
    abi: LMSR_MARKET_ABI,
    functionName: "liquidityParameter",
    query: { enabled: !!marketAddress },
  });

  const marketId = useReadContract({
    address: marketAddress,
    abi: LMSR_MARKET_ABI,
    functionName: "marketId",
    query: { enabled: !!marketAddress },
  });

  const endTime = useReadContract({
    address: marketAddress,
    abi: LMSR_MARKET_ABI,
    functionName: "endTime",
    query: { enabled: !!marketAddress },
  });

  const canTrade = useReadContract({
    address: marketAddress,
    abi: LMSR_MARKET_ABI,
    functionName: "canTrade",
    query: { enabled: !!marketAddress },
  });

  return {
    question: question.data,
    outcomes: outcomes.data,
    prices: prices.data,
    shares: shares.data,
    status: status.data,
    liquidityParameter: liquidityParam.data,
    marketId: marketId.data,
    endTime: endTime.data,
    canTrade: canTrade.data,
    isLoading: question.isLoading || outcomes.isLoading || prices.isLoading,
    error: question.error || outcomes.error || prices.error,
    refetch: () => {
      question.refetch();
      outcomes.refetch();
      prices.refetch();
      shares.refetch();
      status.refetch();
      liquidityParam.refetch();
      endTime.refetch();
      canTrade.refetch();
    },
  };
}

export function useEmployeeCreditsForMarket(marketAddress: `0x${string}` | undefined) {
  const { address } = useAccount();

  return useReadContract({
    address: marketAddress,
    abi: LMSR_MARKET_ABI,
    functionName: "getEmployeeCredits",
    args: address ? [address] : undefined,
    query: { enabled: !!marketAddress && !!address },
  });
}

export function usePreviewTradeCost(
  marketAddress: `0x${string}` | undefined,
  outcomeIndex: number,
  sharesDelta: bigint
) {
  return useReadContract({
    address: marketAddress,
    abi: LMSR_MARKET_ABI,
    functionName: "previewTradeCost",
    args: marketAddress ? [BigInt(outcomeIndex), sharesDelta] : undefined,
    query: { enabled: !!marketAddress && sharesDelta !== 0n },
  });
}

export function useSubmitTrade(marketAddress: `0x${string}` | undefined) {
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const submitTrade = (outcomeIndex: number, sharesDelta: bigint) => {
    if (!marketAddress) return;
    writeContract({
      address: marketAddress,
      abi: LMSR_MARKET_ABI,
      functionName: "submitTrade",
      args: [BigInt(outcomeIndex), sharesDelta],
    });
  };

  return { submitTrade, hash, isPending, isConfirming, isSuccess, error };
}

export function useIsMarketAdmin(marketAddress: `0x${string}` | undefined) {
  const { address } = useAccount();

  return useReadContract({
    address: marketAddress,
    abi: LMSR_MARKET_ABI,
    functionName: "isMarketAdmin",
    args: address ? [address] : undefined,
    query: { enabled: !!marketAddress && !!address },
  });
}

export function useOpenMarket(marketAddress: `0x${string}` | undefined) {
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const openMarket = () => {
    if (!marketAddress) return;
    writeContract({
      address: marketAddress,
      abi: LMSR_MARKET_ABI,
      functionName: "openMarket",
    });
  };

  return { openMarket, hash, isPending, isConfirming, isSuccess, error };
}

export function useCloseMarket(marketAddress: `0x${string}` | undefined) {
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const closeMarket = () => {
    if (!marketAddress) return;
    writeContract({
      address: marketAddress,
      abi: LMSR_MARKET_ABI,
      functionName: "closeMarket",
    });
  };

  return { closeMarket, hash, isPending, isConfirming, isSuccess, error };
}

export function useResolveMarket(marketAddress: `0x${string}` | undefined) {
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const resolveMarket = (winningOutcome: number) => {
    if (!marketAddress) return;
    writeContract({
      address: marketAddress,
      abi: LMSR_MARKET_ABI,
      functionName: "resolveMarket",
      args: [BigInt(winningOutcome)],
    });
  };

  return { resolveMarket, hash, isPending, isConfirming, isSuccess, error };
}

// ============================================================================
// Employee Credit Token Hooks
// ============================================================================

export function useMintEmployeeCredits() {
  const chainId = useChainId();
  const addresses = getContractAddresses(chainId);
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const mintCredits = (marketId: bigint, employee: `0x${string}`, amount: bigint) => {
    writeContract({
      address: addresses.employeeCredit,
      abi: EMPLOYEE_CREDIT_ABI,
      functionName: "mint",
      args: [marketId, employee, amount],
    });
  };

  return { mintCredits, hash, isPending, isConfirming, isSuccess, error };
}

export function useMintBatchEmployeeCredits() {
  const chainId = useChainId();
  const addresses = getContractAddresses(chainId);
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const mintBatch = (marketId: bigint, employees: `0x${string}`[], amounts: bigint[]) => {
    writeContract({
      address: addresses.employeeCredit,
      abi: EMPLOYEE_CREDIT_ABI,
      functionName: "mintBatch",
      args: [marketId, employees, amounts],
    });
  };

  return { mintBatch, hash, isPending, isConfirming, isSuccess, error };
}

export function useTotalCreditsForMarket(marketId: bigint | undefined) {
  const chainId = useChainId();
  const addresses = getContractAddresses(chainId);

  return useReadContract({
    address: addresses.employeeCredit,
    abi: EMPLOYEE_CREDIT_ABI,
    functionName: "totalCirculating",
    args: marketId !== undefined ? [marketId] : undefined,
    query: { enabled: marketId !== undefined },
  });
}

// ============================================================================
// Utility Hooks
// ============================================================================

export function useContractAddresses() {
  const chainId = useChainId();
  return getContractAddresses(chainId);
}

// Market status enum mapping
export const MarketStatus = {
  Created: 0,
  Open: 1,
  Closed: 2,
  Resolved: 3,
} as const;

export function getMarketStatusLabel(status: number | undefined): string {
  switch (status) {
    case 0:
      return "Created";
    case 1:
      return "Open";
    case 2:
      return "Closed";
    case 3:
      return "Resolved";
    default:
      return "Unknown";
  }
}
