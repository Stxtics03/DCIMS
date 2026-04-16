// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title DCIMSContract
 * @notice On-chain SLA registry and breach audit trail for DCIMS.
 *         Designed for minimal gas usage: only IDs and numerics go on-chain.
 *         All client/node metadata is stored in Oracle; this contract is the
 *         tamper-evident proof layer that neither party can alter after the fact.
 *
 * @dev Deployed on Hardhat local network for development.
 *      Target: Polygon PoS mainnet for production.
 *      Gas estimates: registerSLA ~65,000 | recordBreach ~45,000
 */
contract DCIMSContract {

    // =========================================================
    // State
    // =========================================================

    address public immutable admin;

    struct SLA {
        uint256 slaId;
        uint256 nodeId;
        uint8   uptimePct;       // e.g. 99 for 99%
        uint256 penaltyWei;      // penalty per breach in wei
        uint64  endDate;         // unix timestamp
        uint32  breachCount;
        bool    exists;
        bool    terminated;
    }

    // slaId => SLA
    mapping(uint256 => SLA) private slas;

    // =========================================================
    // Events (indexed for cheap off-chain querying)
    // =========================================================

    event SLARegistered(
        uint256 indexed slaId,
        uint256 indexed nodeId,
        uint8           uptimePct,
        uint256         penaltyWei,
        uint64          endDate,
        uint256         registeredAt
    );

    event SLABreached(
        uint256 indexed slaId,
        uint256 indexed nodeId,
        uint8           actualUptimePct,
        uint32          durationMin,
        uint256         detectedAt,
        uint32          breachIndex
    );

    event SLATerminated(
        uint256 indexed slaId,
        uint256         terminatedAt
    );

    // =========================================================
    // Modifiers
    // =========================================================

    modifier onlyAdmin() {
        require(msg.sender == admin, "DCIMSContract: caller is not admin");
        _;
    }

    modifier slaExists(uint256 slaId) {
        require(slas[slaId].exists, "DCIMSContract: SLA not found");
        _;
    }

    modifier slaActive(uint256 slaId) {
        require(!slas[slaId].terminated, "DCIMSContract: SLA is terminated");
        require(block.timestamp <= slas[slaId].endDate, "DCIMSContract: SLA has expired");
        _;
    }

    // =========================================================
    // Constructor
    // =========================================================

    constructor() {
        admin = msg.sender;
    }

    // =========================================================
    // Functions
    // =========================================================

    /**
     * @notice Register a new SLA commitment on-chain.
     * @param slaId       Oracle SLA primary key
     * @param nodeId      Oracle Node primary key (0 if rack-level)
     * @param uptimePct   Required uptime percentage (0-100)
     * @param penaltyWei  ETH penalty per breach event in wei
     * @param endDate     SLA expiry as unix timestamp
     */
    function registerSLA(
        uint256 slaId,
        uint256 nodeId,
        uint8   uptimePct,
        uint256 penaltyWei,
        uint64  endDate
    ) external onlyAdmin {
        require(!slas[slaId].exists,   "DCIMSContract: SLA already registered");
        require(uptimePct <= 100,       "DCIMSContract: uptimePct out of range");
        require(endDate > block.timestamp, "DCIMSContract: end date must be future");

        slas[slaId] = SLA({
            slaId:        slaId,
            nodeId:       nodeId,
            uptimePct:    uptimePct,
            penaltyWei:   penaltyWei,
            endDate:      endDate,
            breachCount:  0,
            exists:       true,
            terminated:   false
        });

        emit SLARegistered(slaId, nodeId, uptimePct, penaltyWei, endDate, block.timestamp);
    }

    /**
     * @notice Record an SLA breach event on-chain.
     *         Creates an immutable, timestamped audit record.
     * @param slaId          Oracle SLA ID
     * @param actualUptimePct Actual uptime % measured during breach window
     * @param durationMin    Breach duration in minutes
     */
    function recordBreach(
        uint256 slaId,
        uint8   actualUptimePct,
        uint32  durationMin
    ) external onlyAdmin slaExists(slaId) slaActive(slaId) {
        SLA storage sla = slas[slaId];

        require(
            actualUptimePct < sla.uptimePct,
            "DCIMSContract: no breach — actual uptime meets target"
        );

        sla.breachCount += 1;

        emit SLABreached(
            slaId,
            sla.nodeId,
            actualUptimePct,
            durationMin,
            block.timestamp,
            sla.breachCount
        );
    }

    /**
     * @notice Terminate an SLA (e.g., contract ended or client churned).
     * @param slaId Oracle SLA ID to terminate
     */
    function terminateSLA(uint256 slaId)
        external onlyAdmin slaExists(slaId)
    {
        slas[slaId].terminated = true;
        emit SLATerminated(slaId, block.timestamp);
    }

    /**
     * @notice Get the breach count for an SLA (public read).
     * @param slaId Oracle SLA ID
     * @return Number of recorded breaches
     */
    function getSLABreachCount(uint256 slaId)
        external view slaExists(slaId)
        returns (uint32)
    {
        return slas[slaId].breachCount;
    }

    /**
     * @notice Get full SLA details (public read).
     */
    function getSLA(uint256 slaId)
        external view slaExists(slaId)
        returns (
            uint256 nodeId,
            uint8   uptimePct,
            uint256 penaltyWei,
            uint64  endDate,
            uint32  breachCount,
            bool    terminated
        )
    {
        SLA storage sla = slas[slaId];
        return (
            sla.nodeId,
            sla.uptimePct,
            sla.penaltyWei,
            sla.endDate,
            sla.breachCount,
            sla.terminated
        );
    }
}
