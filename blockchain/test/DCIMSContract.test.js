const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("DCIMSContract", function () {
  let contract;
  let admin;
  let nonAdmin;

  // Common test values
  const SLA_ID = 1n;
  const NODE_ID = 1n;
  const UPTIME_PCT = 99; // 99%
  const PENALTY_WEI = ethers.parseEther("0.5");
  const FUTURE_DATE = BigInt(Math.floor(Date.now() / 1000) + 365 * 24 * 3600); // 1 year

  beforeEach(async function () {
    [admin, nonAdmin] = await ethers.getSigners();
    const DCIMSContract = await ethers.getContractFactory("DCIMSContract");
    contract = await DCIMSContract.deploy();
    await contract.waitForDeployment();
  });

  // ============================================================
  describe("Deployment", function () {
    it("should set the correct admin address", async function () {
      expect(await contract.admin()).to.equal(admin.address);
    });
  });

  // ============================================================
  describe("registerSLA", function () {
    it("should register a new SLA and emit SLARegistered event", async function () {
      const tx = await contract.registerSLA(
        SLA_ID, NODE_ID, UPTIME_PCT, PENALTY_WEI, FUTURE_DATE
      );

      await expect(tx)
        .to.emit(contract, "SLARegistered")
        .withArgs(SLA_ID, NODE_ID, UPTIME_PCT, PENALTY_WEI, FUTURE_DATE, anyValue);
    });

    it("should store SLA data correctly on-chain", async function () {
      await contract.registerSLA(SLA_ID, NODE_ID, UPTIME_PCT, PENALTY_WEI, FUTURE_DATE);

      const [nodeId, uptimePct, penaltyWei, endDate, breachCount, terminated] =
        await contract.getSLA(SLA_ID);

      expect(nodeId).to.equal(NODE_ID);
      expect(uptimePct).to.equal(UPTIME_PCT);
      expect(penaltyWei).to.equal(PENALTY_WEI);
      expect(endDate).to.equal(FUTURE_DATE);
      expect(breachCount).to.equal(0);
      expect(terminated).to.equal(false);
    });

    it("should revert if non-admin tries to register SLA", async function () {
      await expect(
        contract.connect(nonAdmin).registerSLA(
          SLA_ID, NODE_ID, UPTIME_PCT, PENALTY_WEI, FUTURE_DATE
        )
      ).to.be.revertedWith("DCIMSContract: caller is not admin");
    });

    it("should revert if SLA already registered", async function () {
      await contract.registerSLA(SLA_ID, NODE_ID, UPTIME_PCT, PENALTY_WEI, FUTURE_DATE);
      await expect(
        contract.registerSLA(SLA_ID, NODE_ID, UPTIME_PCT, PENALTY_WEI, FUTURE_DATE)
      ).to.be.revertedWith("DCIMSContract: SLA already registered");
    });

    it("should revert if uptimePct > 100", async function () {
      await expect(
        contract.registerSLA(SLA_ID, NODE_ID, 101, PENALTY_WEI, FUTURE_DATE)
      ).to.be.revertedWith("DCIMSContract: uptimePct out of range");
    });

    it("should revert if endDate is in the past", async function () {
      const pastDate = BigInt(Math.floor(Date.now() / 1000) - 3600);
      await expect(
        contract.registerSLA(SLA_ID, NODE_ID, UPTIME_PCT, PENALTY_WEI, pastDate)
      ).to.be.revertedWith("DCIMSContract: end date must be future");
    });
  });

  // ============================================================
  describe("recordBreach", function () {
    beforeEach(async function () {
      await contract.registerSLA(SLA_ID, NODE_ID, UPTIME_PCT, PENALTY_WEI, FUTURE_DATE);
    });

    it("should record a breach and emit SLABreached event", async function () {
      const actualUptime = 97; // Below 99% target
      const durationMin = 45;

      const tx = await contract.recordBreach(SLA_ID, actualUptime, durationMin);

      await expect(tx)
        .to.emit(contract, "SLABreached")
        .withArgs(SLA_ID, NODE_ID, actualUptime, durationMin, anyValue, 1);
    });

    it("should increment breachCount after each breach", async function () {
      await contract.recordBreach(SLA_ID, 97, 30);
      await contract.recordBreach(SLA_ID, 95, 60);

      expect(await contract.getSLABreachCount(SLA_ID)).to.equal(2);
    });

    it("should revert if actualUptimePct >= target (no breach)", async function () {
      await expect(
        contract.recordBreach(SLA_ID, 99, 0) // Exactly at target = no breach
      ).to.be.revertedWith("DCIMSContract: no breach — actual uptime meets target");
    });

    it("should revert if SLA does not exist", async function () {
      await expect(
        contract.recordBreach(999n, 97, 30)
      ).to.be.revertedWith("DCIMSContract: SLA not found");
    });

    it("should revert if non-admin calls recordBreach", async function () {
      await expect(
        contract.connect(nonAdmin).recordBreach(SLA_ID, 97, 30)
      ).to.be.revertedWith("DCIMSContract: caller is not admin");
    });

    it("AC-08: should revert on breach after SLA termination", async function () {
      await contract.terminateSLA(SLA_ID);
      await expect(
        contract.recordBreach(SLA_ID, 97, 30)
      ).to.be.revertedWith("DCIMSContract: SLA is terminated");
    });
  });

  // ============================================================
  describe("terminateSLA", function () {
    beforeEach(async function () {
      await contract.registerSLA(SLA_ID, NODE_ID, UPTIME_PCT, PENALTY_WEI, FUTURE_DATE);
    });

    it("should terminate SLA and emit SLATerminated event", async function () {
      const tx = await contract.terminateSLA(SLA_ID);
      await expect(tx)
        .to.emit(contract, "SLATerminated")
        .withArgs(SLA_ID, anyValue);
    });

    it("should mark SLA as terminated", async function () {
      await contract.terminateSLA(SLA_ID);
      const [, , , , , terminated] = await contract.getSLA(SLA_ID);
      expect(terminated).to.equal(true);
    });

    it("should revert if non-admin terminates SLA", async function () {
      await expect(
        contract.connect(nonAdmin).terminateSLA(SLA_ID)
      ).to.be.revertedWith("DCIMSContract: caller is not admin");
    });
  });

  // ============================================================
  describe("getSLABreachCount", function () {
    it("should return 0 for SLA with no breaches", async function () {
      await contract.registerSLA(SLA_ID, NODE_ID, UPTIME_PCT, PENALTY_WEI, FUTURE_DATE);
      expect(await contract.getSLABreachCount(SLA_ID)).to.equal(0);
    });

    it("should revert for non-existent SLA", async function () {
      await expect(
        contract.getSLABreachCount(999n)
      ).to.be.revertedWith("DCIMSContract: SLA not found");
    });
  });
});

// Chai helper for ignoring specific argument values in event checks
function anyValue() { return true; }
