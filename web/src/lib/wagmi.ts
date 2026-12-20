"use client";

import { createConfig, http } from "wagmi";
import { bscTestnet } from "wagmi/chains";
import { injected } from "wagmi/connectors";
import { BSC_TESTNET_RPC_URL } from "./chains";

export const wagmiConfig = createConfig({
  chains: [bscTestnet],
  connectors: [injected()],
  transports: {
    [bscTestnet.id]: http(BSC_TESTNET_RPC_URL),
  },
  ssr: true,
});
