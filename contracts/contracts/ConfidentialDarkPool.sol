// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IERC7984} from "@openzeppelin/confidential-contracts/interfaces/IERC7984.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title ConfidentialDarkPool
 * @notice Homomorphic Sealed-Bid OTC Dark Pool for Institutional BNB Chain Treasuries.
 * @dev Built with Zama FHEVM (ZamaBscConfig) + optional ERC-7984 cUSDC atomic settlement.
 *
 * Privacy Guarantees:
 * - Both limit prices (`encPrice`) and order quantities (`encAmount`) stay encrypted on-chain.
 * - Order crossing (`FHE.ge`), fill size (`FHE.min`), midpoint price discovery (`FHE.shr`),
 *   and residual book updates (`FHE.sub`) execute completely inside Zama's FHE Coprocessor.
 * - MEV searchers and public block explorers cannot detect order sizes, limit levels,
 *   partial fills, or zero-fill attempts.
 */
contract ConfidentialDarkPool is ZamaBscConfig, Ownable {
    struct Order {
        uint256 orderId;
        address trader;
        bytes32 pairId;
        bool isBuy;
        bool active;
        uint64 createdAt;
        euint64 encPrice;      // Encrypted limit price in quote micro-units (e.g. cUSDC per base unit)
        euint64 encOriginal;   // Encrypted original order quantity
        euint64 encRemaining;  // Encrypted unfilled quantity
    }

    struct MatchReceipt {
        uint256 matchId;
        uint256 buyOrderId;
        uint256 sellOrderId;
        address buyer;
        address seller;
        bytes32 pairId;
        uint64 matchedAt;
        ebool encryptedMatched;
        euint64 encryptedFillSize;
        euint64 encryptedClearingPrice;
        euint64 encryptedNotional;
    }

    IERC7984 public immutable settlementToken;

    Order[] private _orders;
    MatchReceipt[] private _matches;

    event OrderSubmitted(uint256 indexed orderId, address indexed trader, bytes32 indexed pairId, bool isBuy);
    event OrderCancelled(uint256 indexed orderId, address indexed trader);
    event OrdersMatched(
        uint256 indexed matchId,
        uint256 indexed buyOrderId,
        uint256 indexed sellOrderId,
        bytes32 pairId,
        bool settledViaErc7984
    );

    error InvalidAddress();
    error InvalidOrderId();
    error NotOrderOwner();
    error OrderInactive();
    error OrderSideMismatch();
    error PairMismatch();
    error SelfMatchNotAllowed();

    constructor(address _settlementToken) Ownable(msg.sender) {
        if (_settlementToken == address(0)) revert InvalidAddress();
        settlementToken = IERC7984(_settlementToken);
    }

    /**
     * @notice Submits a sealed-bid buy or sell OTC order with encrypted limit price and quantity.
     * @param pairId Identifier for the OTC trading pair (e.g., keccak256("BNB/cUSDC")).
     * @param isBuy True for buy order, false for sell order.
     * @param encPrice Encrypted limit price (in quote base units per base asset unit).
     * @param encAmount Encrypted order quantity.
     * @param inputProof Single Zama input proof covering both encrypted inputs.
     */
    function submitOrder(
        bytes32 pairId,
        bool isBuy,
        externalEuint64 encPrice,
        externalEuint64 encAmount,
        bytes calldata inputProof
    ) external returns (uint256 orderId) {
        euint64 price = FHE.fromExternal(encPrice, inputProof);
        euint64 amount = FHE.fromExternal(encAmount, inputProof);

        FHE.allowThis(price);
        FHE.allow(price, msg.sender);
        FHE.allow(price, owner());

        FHE.allowThis(amount);
        FHE.allow(amount, msg.sender);
        FHE.allow(amount, owner());

        orderId = _orders.length;
        _orders.push(
            Order({
                orderId: orderId,
                trader: msg.sender,
                pairId: pairId,
                isBuy: isBuy,
                active: true,
                createdAt: uint64(block.timestamp),
                encPrice: price,
                encOriginal: amount,
                encRemaining: amount
            })
        );

        emit OrderSubmitted(orderId, msg.sender, pairId, isBuy);
    }

    /**
     * @notice Cancels an active dark pool order.
     */
    function cancelOrder(uint256 orderId) external {
        if (orderId >= _orders.length) revert InvalidOrderId();
        Order storage order = _orders[orderId];
        if (order.trader != msg.sender && msg.sender != owner()) revert NotOrderOwner();
        if (!order.active) revert OrderInactive();

        order.active = false;
        emit OrderCancelled(orderId, order.trader);
    }

    /**
     * @notice Homomorphically attempts to match a sealed buy order against a sealed sell order.
     * @dev Evaluates `buy.encPrice >= sell.encPrice` in FHE, computes midpoint clearing price
     *      via bit-shift `(buyPrice + sellPrice) >> 1`, updates residual depth via `FHE.sub`,
     *      and optionally settles `encryptedNotional` in ERC-7984 cUSDC atomically.
     * @param settleViaErc7984 If true, transfers `encryptedNotional` cUSDC from buyer to seller.
     */
    function matchOrders(
        uint256 buyOrderId,
        uint256 sellOrderId,
        bool settleViaErc7984
    ) external returns (uint256 matchId) {
        if (buyOrderId >= _orders.length || sellOrderId >= _orders.length) revert InvalidOrderId();

        Order storage buy = _orders[buyOrderId];
        Order storage sell = _orders[sellOrderId];

        if (!buy.active || !sell.active) revert OrderInactive();
        if (!buy.isBuy || sell.isBuy) revert OrderSideMismatch();
        if (buy.pairId != sell.pairId) revert PairMismatch();
        if (buy.trader == sell.trader) revert SelfMatchNotAllowed();

        euint64 zero = FHE.asEuint64(0);

        // 1. Homomorphic crossing check (buy limit >= sell limit) & nonzero remaining check
        ebool priceCrossed = FHE.ge(buy.encPrice, sell.encPrice);
        ebool hasLiquidity = FHE.and(FHE.gt(buy.encRemaining, zero), FHE.gt(sell.encRemaining, zero));
        ebool canFill = FHE.and(priceCrossed, hasLiquidity);

        // 2. Homomorphic fill quantity & midpoint clearing price
        euint64 rawFill = FHE.min(buy.encRemaining, sell.encRemaining);
        euint64 fillSize = FHE.select(canFill, rawFill, zero);
        euint64 midpoint = FHE.shr(FHE.add(buy.encPrice, sell.encPrice), 1);
        euint64 clearingPrice = FHE.select(canFill, midpoint, zero);
        euint64 notional = FHE.mul(fillSize, clearingPrice);

        // 3. Branchless residual orderbook updates
        buy.encRemaining = FHE.sub(buy.encRemaining, fillSize);
        sell.encRemaining = FHE.sub(sell.encRemaining, fillSize);

        FHE.allowThis(buy.encRemaining);
        FHE.allow(buy.encRemaining, buy.trader);
        FHE.allow(buy.encRemaining, owner());

        FHE.allowThis(sell.encRemaining);
        FHE.allow(sell.encRemaining, sell.trader);
        FHE.allow(sell.encRemaining, owner());

        // 4. Optional atomic confidential ERC-7984 settlement (buyer -> seller)
        if (settleViaErc7984) {
            FHE.allowTransient(notional, address(settlementToken));
            settlementToken.confidentialTransferFrom(buy.trader, sell.trader, notional);
        }

        // 5. Grant Zama ACL permissions exclusively to counterparties & matcher/operator
        _grantReceiptAcl(canFill, buy.trader, sell.trader);
        _grantReceiptAclUint(fillSize, buy.trader, sell.trader);
        _grantReceiptAclUint(clearingPrice, buy.trader, sell.trader);
        _grantReceiptAclUint(notional, buy.trader, sell.trader);

        matchId = _matches.length;
        _matches.push(
            MatchReceipt({
                matchId: matchId,
                buyOrderId: buyOrderId,
                sellOrderId: sellOrderId,
                buyer: buy.trader,
                seller: sell.trader,
                pairId: buy.pairId,
                matchedAt: uint64(block.timestamp),
                encryptedMatched: canFill,
                encryptedFillSize: fillSize,
                encryptedClearingPrice: clearingPrice,
                encryptedNotional: notional
            })
        );

        emit OrdersMatched(matchId, buyOrderId, sellOrderId, buy.pairId, settleViaErc7984);
    }

    function _grantReceiptAcl(ebool handle, address buyer, address seller) internal {
        FHE.allowThis(handle);
        FHE.allow(handle, buyer);
        FHE.allow(handle, seller);
        FHE.allow(handle, owner());
    }

    function _grantReceiptAclUint(euint64 handle, address buyer, address seller) internal {
        FHE.allowThis(handle);
        FHE.allow(handle, buyer);
        FHE.allow(handle, seller);
        FHE.allow(handle, owner());
    }

    // -------------------------------------------------------------------------
    // Encrypted View Getters
    // -------------------------------------------------------------------------

    function getOrderCount() external view returns (uint256) {
        return _orders.length;
    }

    function getMatchCount() external view returns (uint256) {
        return _matches.length;
    }

    function getOrder(uint256 orderId)
        external
        view
        returns (
            address trader,
            bytes32 pairId,
            bool isBuy,
            bool active,
            uint64 createdAt,
            euint64 encPrice,
            euint64 encOriginal,
            euint64 encRemaining
        )
    {
        if (orderId >= _orders.length) revert InvalidOrderId();
        Order storage o = _orders[orderId];
        return (o.trader, o.pairId, o.isBuy, o.active, o.createdAt, o.encPrice, o.encOriginal, o.encRemaining);
    }

    function getMatchReceipt(uint256 matchId)
        external
        view
        returns (
            uint256 buyOrderId,
            uint256 sellOrderId,
            address buyer,
            address seller,
            bytes32 pairId,
            uint64 matchedAt,
            ebool encryptedMatched,
            euint64 encryptedFillSize,
            euint64 encryptedClearingPrice,
            euint64 encryptedNotional
        )
    {
        if (matchId >= _matches.length) revert InvalidOrderId();
        MatchReceipt storage m = _matches[matchId];
        return (
            m.buyOrderId,
            m.sellOrderId,
            m.buyer,
            m.seller,
            m.pairId,
            m.matchedAt,
            m.encryptedMatched,
            m.encryptedFillSize,
            m.encryptedClearingPrice,
            m.encryptedNotional
        );
    }
}
