// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IERC7984} from "@openzeppelin/confidential-contracts/interfaces/IERC7984.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title ConfidentialPayroll
 * @notice Homomorphic Enterprise Payroll & Selective Compliance Vault on BNB Smart Chain.
 * @dev Powered by Zama FHEVM (ZamaBscConfig) and OpenZeppelin ERC-7984 Confidential Tokens (cUSDC).
 *
 * Privacy Guarantees:
 * - Employee salaries are stored strictly as FHE ciphertexts (`euint64`).
 * - Vault reserves and batch payroll totals remain encrypted at rest and during execution.
 * - Solvency is verified homomorphically (`FHE.ge`) with branchless `FHE.select`, preventing
 *   revert-based side-channel leakage of treasury balances.
 * - Selective compliance auditing uses Zama's on-chain ACL (`FHE.allow`) to expose aggregate
 *   run totals to auditors without revealing individual employee salaries.
 */
contract ConfidentialPayroll is ZamaBscConfig, Ownable {
    struct Employee {
        address wallet;
        string roleTag;
        euint64 encryptedSalary;
        euint64 lastPayout;
        euint64 cumulativePaid;
        bool active;
        uint64 addedAt;
    }

    struct PayrollRun {
        uint256 runId;
        string periodLabel;
        uint256 activeEmployeeCount;
        uint64 executedAt;
        euint64 encryptedTotalDisbursed;
        ebool encryptedSolvencyPassed;
    }

    IERC7984 public immutable paymentToken;
    euint64 private _treasuryBalance;

    address[] private _employeeList;
    mapping(address => Employee) private _employees;
    mapping(address => bool) private _isEmployee;

    PayrollRun[] private _payrollRuns;
    mapping(uint256 => mapping(address => bool)) public runAuditors;
    mapping(address => mapping(address => bool)) public employeeAuditors;

    event TreasuryDeposited(address indexed depositor, uint64 timestamp);
    event EmployeeAdded(address indexed wallet, string roleTag, uint64 timestamp);
    event EmployeeSalaryUpdated(address indexed wallet, uint64 timestamp);
    event EmployeeStatusChanged(address indexed wallet, bool active);
    event PayrollExecuted(uint256 indexed runId, string periodLabel, uint256 employeeCount, uint64 timestamp);
    event RunAuditAccessGranted(uint256 indexed runId, address indexed auditor);
    event EmployeeAuditAccessGranted(address indexed employee, address indexed auditor);

    error InvalidAddress();
    error EmployeeAlreadyExists();
    error EmployeeNotFound();
    error NoActiveEmployees();
    error InvalidRunId();
    error Unauthorized();

    constructor(address _paymentToken) Ownable(msg.sender) {
        if (_paymentToken == address(0)) revert InvalidAddress();
        paymentToken = IERC7984(_paymentToken);
        _treasuryBalance = FHE.asEuint64(0);
        FHE.allowThis(_treasuryBalance);
        FHE.allow(_treasuryBalance, msg.sender);
    }

    /**
     * @notice Deposits encrypted ERC-7984 cUSDC into the confidential payroll treasury.
     * @dev Caller must first authorize this contract via `paymentToken.setOperator(address(this), until)`.
     */
    function depositTreasury(externalEuint64 encryptedAmount, bytes calldata inputProof) external onlyOwner {
        euint64 amount = FHE.fromExternal(encryptedAmount, inputProof);
        FHE.allowTransient(amount, address(paymentToken));

        euint64 transferred = paymentToken.confidentialTransferFrom(msg.sender, address(this), amount);
        _treasuryBalance = FHE.add(_treasuryBalance, transferred);

        FHE.allowThis(_treasuryBalance);
        FHE.allow(_treasuryBalance, owner());

        emit TreasuryDeposited(msg.sender, uint64(block.timestamp));
    }

    /**
     * @notice Registers a new employee with an FHE-encrypted salary rate (in 6-decimal cUSDC base units).
     */
    function addEmployee(
        address wallet,
        string calldata roleTag,
        externalEuint64 encryptedSalary,
        bytes calldata inputProof
    ) external onlyOwner {
        if (wallet == address(0)) revert InvalidAddress();
        if (_isEmployee[wallet]) revert EmployeeAlreadyExists();

        euint64 salary = FHE.fromExternal(encryptedSalary, inputProof);
        euint64 zero = FHE.asEuint64(0);

        FHE.allowThis(salary);
        FHE.allow(salary, owner());
        FHE.allow(salary, wallet);

        FHE.allowThis(zero);
        FHE.allow(zero, owner());
        FHE.allow(zero, wallet);

        _employees[wallet] = Employee({
            wallet: wallet,
            roleTag: roleTag,
            encryptedSalary: salary,
            lastPayout: zero,
            cumulativePaid: zero,
            active: true,
            addedAt: uint64(block.timestamp)
        });

        _isEmployee[wallet] = true;
        _employeeList.push(wallet);

        emit EmployeeAdded(wallet, roleTag, uint64(block.timestamp));
    }

    /**
     * @notice Updates an existing employee's encrypted salary without exposing the old or new amount.
     */
    function updateEmployeeSalary(
        address wallet,
        externalEuint64 encryptedSalary,
        bytes calldata inputProof
    ) external onlyOwner {
        if (!_isEmployee[wallet]) revert EmployeeNotFound();

        euint64 newSalary = FHE.fromExternal(encryptedSalary, inputProof);
        FHE.allowThis(newSalary);
        FHE.allow(newSalary, owner());
        FHE.allow(newSalary, wallet);

        _employees[wallet].encryptedSalary = newSalary;
        emit EmployeeSalaryUpdated(wallet, uint64(block.timestamp));
    }

    /**
     * @notice Activates or pauses an employee from future payroll cycles.
     */
    function setEmployeeActive(address wallet, bool active) external onlyOwner {
        if (!_isEmployee[wallet]) revert EmployeeNotFound();
        _employees[wallet].active = active;
        emit EmployeeStatusChanged(wallet, active);
    }

    /**
     * @notice Executes a fully homomorphic confidential payroll run across all active employees.
     * @dev Computes total obligation, checks vault solvency via `FHE.ge`, and uses branchless
     *      `FHE.select` so underfunded runs settle cleanly as encrypted zero without leaking balances.
     */
    function executePayrollRun(string calldata periodLabel) external onlyOwner returns (uint256 runId) {
        uint256 count = _employeeList.length;
        uint256 activeCount = 0;
        euint64 totalRequired = FHE.asEuint64(0);

        for (uint256 i = 0; i < count; i++) {
            Employee storage emp = _employees[_employeeList[i]];
            if (emp.active) {
                totalRequired = FHE.add(totalRequired, emp.encryptedSalary);
                activeCount++;
            }
        }

        if (activeCount == 0) revert NoActiveEmployees();

        euint64 zero = FHE.asEuint64(0);
        ebool hasFunds = FHE.ge(_treasuryBalance, totalRequired);
        euint64 totalDisbursed = FHE.select(hasFunds, totalRequired, zero);

        // Update encrypted treasury balance branchlessly
        _treasuryBalance = FHE.select(hasFunds, FHE.sub(_treasuryBalance, totalRequired), _treasuryBalance);
        FHE.allowThis(_treasuryBalance);
        FHE.allow(_treasuryBalance, owner());

        // Disburse confidential ERC-7984 payouts
        for (uint256 i = 0; i < count; i++) {
            Employee storage emp = _employees[_employeeList[i]];
            if (!emp.active) continue;

            euint64 payout = FHE.select(hasFunds, emp.encryptedSalary, zero);
            FHE.allowThis(payout);
            FHE.allow(payout, owner());
            FHE.allow(payout, emp.wallet);
            FHE.allowTransient(payout, address(paymentToken));

            paymentToken.confidentialTransfer(emp.wallet, payout);

            emp.lastPayout = payout;
            emp.cumulativePaid = FHE.add(emp.cumulativePaid, payout);
            FHE.allowThis(emp.cumulativePaid);
            FHE.allow(emp.cumulativePaid, owner());
            FHE.allow(emp.cumulativePaid, emp.wallet);
        }

        FHE.allowThis(totalDisbursed);
        FHE.allow(totalDisbursed, owner());

        FHE.allowThis(hasFunds);
        FHE.allow(hasFunds, owner());

        runId = _payrollRuns.length;
        _payrollRuns.push(
            PayrollRun({
                runId: runId,
                periodLabel: periodLabel,
                activeEmployeeCount: activeCount,
                executedAt: uint64(block.timestamp),
                encryptedTotalDisbursed: totalDisbursed,
                encryptedSolvencyPassed: hasFunds
            })
        );

        emit PayrollExecuted(runId, periodLabel, activeCount, uint64(block.timestamp));
    }

    /**
     * @notice Selective compliance disclosure: grants an external auditor Zama ACL decryption access
     *         to the aggregate spend and solvency proof of a payroll run—without revealing any individual salary.
     */
    function grantRunAuditAccess(uint256 runId, address auditor) external onlyOwner {
        if (runId >= _payrollRuns.length) revert InvalidRunId();
        if (auditor == address(0)) revert InvalidAddress();

        PayrollRun storage run = _payrollRuns[runId];
        FHE.allow(run.encryptedTotalDisbursed, auditor);
        FHE.allow(run.encryptedSolvencyPassed, auditor);
        runAuditors[runId][auditor] = true;

        emit RunAuditAccessGranted(runId, auditor);
    }

    /**
     * @notice Selective proof-of-income: lets an employee (or CFO) grant a lender or auditor
     *         permission to decrypt only that employee's salary and cumulative earnings.
     */
    function grantEmployeeAuditAccess(address employee, address auditor) external {
        if (!_isEmployee[employee]) revert EmployeeNotFound();
        if (auditor == address(0)) revert InvalidAddress();
        if (msg.sender != employee && msg.sender != owner()) revert Unauthorized();

        Employee storage emp = _employees[employee];
        FHE.allow(emp.encryptedSalary, auditor);
        FHE.allow(emp.cumulativePaid, auditor);
        employeeAuditors[employee][auditor] = true;

        emit EmployeeAuditAccessGranted(employee, auditor);
    }

    // -------------------------------------------------------------------------
    // Encrypted View Getters (Returns Ciphertext Handles Subject to Zama ACL)
    // -------------------------------------------------------------------------

    function getTreasuryBalance() external view returns (euint64) {
        return _treasuryBalance;
    }

    function getEmployeeCount() external view returns (uint256) {
        return _employeeList.length;
    }

    function getEmployeeAddresses() external view returns (address[] memory) {
        return _employeeList;
    }

    function getEmployeeInfo(address wallet)
        external
        view
        returns (
            string memory roleTag,
            euint64 encryptedSalary,
            euint64 lastPayout,
            euint64 cumulativePaid,
            bool active,
            uint64 addedAt
        )
    {
        if (!_isEmployee[wallet]) revert EmployeeNotFound();
        Employee storage emp = _employees[wallet];
        return (emp.roleTag, emp.encryptedSalary, emp.lastPayout, emp.cumulativePaid, emp.active, emp.addedAt);
    }

    function getPayrollRunCount() external view returns (uint256) {
        return _payrollRuns.length;
    }

    function getPayrollRun(uint256 runId)
        external
        view
        returns (
            string memory periodLabel,
            uint256 activeEmployeeCount,
            uint64 executedAt,
            euint64 encryptedTotalDisbursed,
            ebool encryptedSolvencyPassed
        )
    {
        if (runId >= _payrollRuns.length) revert InvalidRunId();
        PayrollRun storage run = _payrollRuns[runId];
        return (
            run.periodLabel,
            run.activeEmployeeCount,
            run.executedAt,
            run.encryptedTotalDisbursed,
            run.encryptedSolvencyPassed
        );
    }
}
