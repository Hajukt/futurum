// ============================================================================
// FUT Token ABI (ERC20)
// ============================================================================
export const FUT_TOKEN_ABI = [
  // Read functions
  {
    type: "function",
    name: "name",
    inputs: [],
    outputs: [{ type: "string" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "symbol",
    inputs: [],
    outputs: [{ type: "string" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "decimals",
    inputs: [],
    outputs: [{ type: "uint8" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "totalSupply",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "balanceOf",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "allowance",
    inputs: [
      { name: "owner", type: "address" },
      { name: "spender", type: "address" },
    ],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  // Write functions
  {
    type: "function",
    name: "approve",
    inputs: [
      { name: "spender", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ type: "bool" }],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "transfer",
    inputs: [
      { name: "to", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ type: "bool" }],
    stateMutability: "nonpayable",
  },
] as const;

// ============================================================================
// Market Factory ABI
// ============================================================================
export const MARKET_FACTORY_ABI = [
  // Read functions
  {
    type: "function",
    name: "creditPriceFut",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "creditsOf",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "totalMarkets",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "marketById",
    inputs: [{ name: "marketId", type: "uint256" }],
    outputs: [{ type: "address" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getAllMarkets",
    inputs: [],
    outputs: [{ type: "address[]" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "quoteBuyCredits",
    inputs: [{ name: "amount", type: "uint256" }],
    outputs: [{ name: "totalFut", type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "treasury",
    inputs: [],
    outputs: [{ type: "address" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "paused",
    inputs: [],
    outputs: [{ type: "bool" }],
    stateMutability: "view",
  },
  // Write functions
  {
    type: "function",
    name: "buyCredits",
    inputs: [{ name: "amount", type: "uint256" }],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "redeemCredit",
    inputs: [
      { name: "question", type: "string" },
      { name: "outcomeLabels", type: "string[]" },
      { name: "liquidityParameter", type: "uint256" },
      { name: "endTime", type: "uint256" },
      { name: "adminRecipient", type: "address" },
    ],
    outputs: [
      { name: "marketId", type: "uint256" },
      { name: "marketAddress", type: "address" },
    ],
    stateMutability: "nonpayable",
  },
  // Events
  {
    type: "event",
    name: "CreditsPurchased",
    inputs: [
      { name: "buyer", type: "address", indexed: true },
      { name: "amount", type: "uint256", indexed: false },
      { name: "futPaid", type: "uint256", indexed: false },
    ],
  },
  {
    type: "event",
    name: "CreditRedeemed",
    inputs: [
      { name: "marketId", type: "uint256", indexed: true },
      { name: "marketAddress", type: "address", indexed: true },
      { name: "admin", type: "address", indexed: true },
      { name: "question", type: "string", indexed: false },
    ],
  },
] as const;

// ============================================================================
// LMSR Market ABI
// ============================================================================
export const LMSR_MARKET_ABI = [
  // Read functions
  {
    type: "function",
    name: "marketId",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "question",
    inputs: [],
    outputs: [{ type: "string" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "numOutcomes",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getOutcomeLabels",
    inputs: [],
    outputs: [{ type: "string[]" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "liquidityParameter",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "status",
    inputs: [],
    outputs: [{ type: "uint8" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getPrices",
    inputs: [],
    outputs: [{ name: "prices", type: "uint256[]" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getShares",
    inputs: [],
    outputs: [{ type: "int256[]" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "totalTrades",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "previewTradeCost",
    inputs: [
      { name: "outcomeIndex", type: "uint256" },
      { name: "sharesDelta", type: "int256" },
    ],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getEmployeeCredits",
    inputs: [{ name: "employee", type: "address" }],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "isMarketAdmin",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ type: "bool" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "winningOutcome",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "endTime",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "isExpired",
    inputs: [],
    outputs: [{ type: "bool" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "timeRemaining",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "canTrade",
    inputs: [],
    outputs: [{ type: "bool" }],
    stateMutability: "view",
  },
  // Write functions
  {
    type: "function",
    name: "submitTrade",
    inputs: [
      { name: "outcomeIndex", type: "uint256" },
      { name: "sharesDelta", type: "int256" },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "openMarket",
    inputs: [],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "closeMarket",
    inputs: [],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "resolveMarket",
    inputs: [{ name: "_winningOutcome", type: "uint256" }],
    outputs: [],
    stateMutability: "nonpayable",
  },
  // Events
  {
    type: "event",
    name: "MarketOpened",
    inputs: [{ name: "marketId", type: "uint256", indexed: true }],
  },
  {
    type: "event",
    name: "MarketClosed",
    inputs: [{ name: "marketId", type: "uint256", indexed: true }],
  },
  {
    type: "event",
    name: "MarketResolved",
    inputs: [
      { name: "marketId", type: "uint256", indexed: true },
      { name: "winningOutcome", type: "uint256", indexed: false },
    ],
  },
  {
    type: "event",
    name: "TradeSubmitted",
    inputs: [
      { name: "marketId", type: "uint256", indexed: true },
      { name: "forecaster", type: "address", indexed: true },
      { name: "outcomeIndex", type: "uint256", indexed: false },
      { name: "sharesDelta", type: "int256", indexed: false },
      { name: "creditCost", type: "uint256", indexed: false },
      { name: "newPrices", type: "uint256[]", indexed: false },
    ],
  },
] as const;

// ============================================================================
// Employee Credit Token ABI (ERC1155)
// ============================================================================
export const EMPLOYEE_CREDIT_ABI = [
  // Read functions
  {
    type: "function",
    name: "balanceOf",
    inputs: [
      { name: "account", type: "address" },
      { name: "id", type: "uint256" },
    ],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "creditsOf",
    inputs: [
      { name: "employee", type: "address" },
      { name: "marketId", type: "uint256" },
    ],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "totalMinted",
    inputs: [{ name: "marketId", type: "uint256" }],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "totalBurned",
    inputs: [{ name: "marketId", type: "uint256" }],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "totalCirculating",
    inputs: [{ name: "marketId", type: "uint256" }],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  // Write functions
  {
    type: "function",
    name: "mint",
    inputs: [
      { name: "marketId", type: "uint256" },
      { name: "employee", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "mintBatch",
    inputs: [
      { name: "marketId", type: "uint256" },
      { name: "employees", type: "address[]" },
      { name: "amounts", type: "uint256[]" },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  // Events
  {
    type: "event",
    name: "CreditsMinted",
    inputs: [
      { name: "marketId", type: "uint256", indexed: true },
      { name: "employee", type: "address", indexed: true },
      { name: "amount", type: "uint256", indexed: false },
      { name: "mintedBy", type: "address", indexed: true },
    ],
  },
  {
    type: "event",
    name: "CreditsBurned",
    inputs: [
      { name: "marketId", type: "uint256", indexed: true },
      { name: "employee", type: "address", indexed: true },
      { name: "amount", type: "uint256", indexed: false },
      { name: "reason", type: "string", indexed: false },
    ],
  },
] as const;

// ============================================================================
// Market Admin NFT ABI (ERC721)
// ============================================================================
export const MARKET_ADMIN_NFT_ABI = [
  // Read functions
  {
    type: "function",
    name: "balanceOf",
    inputs: [{ name: "owner", type: "address" }],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "ownerOf",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [{ type: "address" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "isMarketAdmin",
    inputs: [
      { name: "tokenId", type: "uint256" },
      { name: "account", type: "address" },
    ],
    outputs: [{ type: "bool" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getMarketQuestion",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [{ type: "string" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "totalSupply",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "tokenOfOwnerByIndex",
    inputs: [
      { name: "owner", type: "address" },
      { name: "index", type: "uint256" },
    ],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
] as const;

// ============================================================================
// Market Credit ABI (ERC1155)
// ============================================================================
export const MARKET_CREDIT_ABI = [
  {
    type: "function",
    name: "balanceOf",
    inputs: [
      { name: "account", type: "address" },
      { name: "id", type: "uint256" },
    ],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
] as const;
