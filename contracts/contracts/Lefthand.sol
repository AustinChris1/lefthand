// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint64, euint128, externalEuint64, externalEuint128} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaMultiChainConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IERC7984} from "@openzeppelin/confidential-contracts/interfaces/IERC7984.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title Lefthand: confidential aid with encrypted amounts, encrypted cross-agency dedup and verifiable public totals
/// @notice ACL: payouts to recipient/agency/auditor, duplicate flags to agency/auditor, identifier hashes to nobody.
contract Lefthand is ZamaMultiChainConfig, ReentrancyGuard {
    /// @notice Encrypted comparisons per transaction, sized to stay under the 20M HCU per-transaction limit.
    uint32 public constant MAX_CHECKS_PER_TX = 48;

    /// @notice Settled households required between public reports, so totals cannot be differenced per household.
    uint32 public constant MIN_REPORT_COHORT = 5;

    enum Status {
        None,
        Checking,
        Settled
    }

    struct Round {
        string name;
        bool open;
    }

    struct Program {
        string name;
        address agency;
        IERC7984 token;
        uint256 roundId;
        uint64 capPerHousehold;
        address auditor;
        uint32 enrolled;
        uint32 settled;
        uint32 settledAtLastReport;
        euint64 funded;
        euint64 disbursed;
        euint64 householdsPaid;
        euint64 duplicatesBlocked;
        euint64 overCapRejected;
        euint64 underfundedRejected;
    }

    struct Household {
        uint256 programId;
        address recipient;
        uint32 roundIndex;
        uint32 checked;
        Status status;
        euint64 entitlement;
        ebool duplicate;
        euint64 payout;
    }

    struct Report {
        uint64 funded;
        uint64 disbursed;
        uint64 householdsPaid;
        uint64 duplicatesBlocked;
        uint64 overCapRejected;
        uint64 underfundedRejected;
        uint32 settledHouseholds;
        uint64 verifiedAt;
    }

    address public coordinator;
    mapping(address agency => string name) public agencyName;
    mapping(address agency => bool registered) public isAgency;
    bool public selfServeAgencies;

    Round[] private _rounds;
    Program[] private _programs;
    Household[] private _households;

    mapping(uint256 roundId => euint128[] idHashes) private _roundIdHashes;
    mapping(uint256 programId => bytes32[] handles) private _pendingReportHandles;
    mapping(uint256 programId => uint32 settled) private _pendingReportSettled;
    mapping(uint256 programId => Report report) private _verifiedReports;

    event AgencyRegistered(address indexed agency, string name);
    event SelfServeAgenciesSet(bool enabled);
    event RoundCreated(uint256 indexed roundId, string name);
    event RoundClosed(uint256 indexed roundId);
    event ProgramCreated(
        uint256 indexed programId,
        address indexed agency,
        uint256 indexed roundId,
        address token,
        uint64 capPerHousehold,
        address auditor,
        string name
    );
    event Funded(uint256 indexed programId, address indexed donor);
    event Enrolled(uint256 indexed programId, uint256 indexed householdId, address indexed recipient, uint32 roundIndex);
    event DedupProgress(uint256 indexed householdId, uint32 checked, uint32 total);
    event Settled(uint256 indexed householdId, uint256 indexed programId);
    event ReportPublished(uint256 indexed programId, bytes32[] handles, uint32 settledHouseholds);
    event ReportVerified(uint256 indexed programId, Report report);

    error NotCoordinator();
    error NotAgency();
    error NotProgramAgency();
    error UnknownRound();
    error UnknownProgram();
    error UnknownHousehold();
    error RoundNotOpen();
    error ZeroAddress();
    error NotChecking();
    error InvalidCheckCount(uint32 requested);
    error ReportCohortTooSmall(uint32 newlySettled, uint32 required);
    error NoPendingReport();
    error SelfServeDisabled();

    modifier onlyCoordinator() {
        require(msg.sender == coordinator, NotCoordinator());
        _;
    }

    constructor() {
        coordinator = msg.sender;
    }


    /// @notice Only registered agencies can enroll, which limits who can probe the duplicate registry.
    function registerAgency(address agency, string calldata name) external onlyCoordinator {
        require(agency != address(0), ZeroAddress());
        isAgency[agency] = true;
        agencyName[agency] = name;
        emit AgencyRegistered(agency, name);
    }

    /// @notice Testnet demo switch so judges can act as an agency; keep it off on mainnet.
    function setSelfServeAgencies(bool enabled) external onlyCoordinator {
        selfServeAgencies = enabled;
        emit SelfServeAgenciesSet(enabled);
    }

    function joinAsAgency(string calldata name) external {
        require(selfServeAgencies, SelfServeDisabled());
        isAgency[msg.sender] = true;
        agencyName[msg.sender] = name;
        emit AgencyRegistered(msg.sender, name);
    }

    /// @notice Creates a deduplication round, e.g. "Mindanao earthquake, multipurpose cash, January 2027".
    function createRound(string calldata name) external onlyCoordinator returns (uint256 roundId) {
        roundId = _rounds.length;
        _rounds.push(Round({name: name, open: true}));
        emit RoundCreated(roundId, name);
    }

    function closeRound(uint256 roundId) external onlyCoordinator {
        require(roundId < _rounds.length, UnknownRound());
        _rounds[roundId].open = false;
        emit RoundClosed(roundId);
    }


    /// @notice An agency creates a program with public rules: token, round and per-household cap.
    function createProgram(
        string calldata name,
        IERC7984 token,
        uint256 roundId,
        uint64 capPerHousehold,
        address auditor
    ) external returns (uint256 programId) {
        require(isAgency[msg.sender], NotAgency());
        require(address(token) != address(0), ZeroAddress());
        require(roundId < _rounds.length, UnknownRound());
        require(_rounds[roundId].open, RoundNotOpen());

        programId = _programs.length;
        Program storage p = _programs.push();
        p.name = name;
        p.agency = msg.sender;
        p.token = token;
        p.roundId = roundId;
        p.capPerHousehold = capPerHousehold;
        p.auditor = auditor;
        p.funded = FHE.asEuint64(0);
        p.disbursed = FHE.asEuint64(0);
        p.householdsPaid = FHE.asEuint64(0);
        p.duplicatesBlocked = FHE.asEuint64(0);
        p.overCapRejected = FHE.asEuint64(0);
        p.underfundedRejected = FHE.asEuint64(0);
        _shareTotals(p);

        emit ProgramCreated(programId, msg.sender, roundId, address(token), capPerHousehold, auditor, name);
    }

    /// @notice Donor must first call token.setOperator(this, until); the input is encrypted for this contract.
    function fund(
        uint256 programId,
        externalEuint64 encryptedAmount,
        bytes calldata inputProof
    ) external nonReentrant {
        Program storage p = _program(programId);
        euint64 amount = FHE.fromExternal(encryptedAmount, inputProof);
        FHE.allowTransient(amount, address(p.token));
        euint64 received = p.token.confidentialTransferFrom(msg.sender, address(this), amount);

        p.funded = FHE.add(p.funded, received);
        _shareTotals(p);
        emit Funded(programId, msg.sender);
    }


    /// @notice Enrolls a household; use a fresh recipient address and the canonical 128-bit id hash from the README.
    function enroll(
        uint256 programId,
        address recipient,
        externalEuint64 encryptedEntitlement,
        externalEuint128 encryptedIdHash,
        bytes calldata inputProof
    ) external nonReentrant returns (uint256 householdId) {
        Program storage p = _program(programId);
        require(msg.sender == p.agency, NotProgramAgency());
        require(recipient != address(0), ZeroAddress());
        require(_rounds[p.roundId].open, RoundNotOpen());

        euint64 entitlement = FHE.fromExternal(encryptedEntitlement, inputProof);
        euint128 idHash = FHE.fromExternal(encryptedIdHash, inputProof);
        FHE.allowThis(entitlement);
        FHE.allow(entitlement, p.agency);
        if (p.auditor != address(0)) FHE.allow(entitlement, p.auditor);
        FHE.allowThis(idHash);

        euint128[] storage ids = _roundIdHashes[p.roundId];
        uint32 roundIndex = uint32(ids.length);
        ids.push(idHash);

        householdId = _households.length;
        Household storage h = _households.push();
        h.programId = programId;
        h.recipient = recipient;
        h.roundIndex = roundIndex;
        h.status = Status.Checking;
        h.entitlement = entitlement;
        h.duplicate = FHE.asEbool(false);
        FHE.allowThis(h.duplicate);
        p.enrolled += 1;

        emit Enrolled(programId, householdId, recipient, roundIndex);
        _advance(householdId, MAX_CHECKS_PER_TX);
    }

    /// @notice Anyone can advance a pending duplicate check; the household settles when it completes.
    function continueCheck(uint256 householdId, uint32 maxChecks) external nonReentrant {
        require(householdId < _households.length, UnknownHousehold());
        require(_households[householdId].status == Status.Checking, NotChecking());
        require(maxChecks > 0 && maxChecks <= MAX_CHECKS_PER_TX, InvalidCheckCount(maxChecks));
        _advance(householdId, maxChecks);
    }

    function _advance(uint256 householdId, uint32 maxChecks) private {
        Household storage h = _households[householdId];
        Program storage p = _programs[h.programId];
        euint128[] storage ids = _roundIdHashes[p.roundId];

        uint32 end = h.checked + maxChecks;
        if (end > h.roundIndex) end = h.roundIndex;

        if (end > h.checked) {
            euint128 mine = ids[h.roundIndex];
            ebool dup = h.duplicate;
            for (uint32 i = h.checked; i < end; i++) {
                dup = FHE.or(dup, FHE.eq(mine, ids[i]));
            }
            h.duplicate = dup;
            FHE.allowThis(dup);
            h.checked = end;
            emit DedupProgress(householdId, end, h.roundIndex);
        }

        if (h.checked == h.roundIndex) _settle(householdId);
    }

    /// @dev Rejections send an encrypted zero, so observers cannot tell a payment from a rejection.
    function _settle(uint256 householdId) private {
        Household storage h = _households[householdId];
        Program storage p = _programs[h.programId];

        ebool overCap = FHE.gt(h.entitlement, p.capPerHousehold);
        ebool notDuplicate = FHE.not(h.duplicate);
        ebool eligible = FHE.and(notDuplicate, FHE.not(overCap));
        ebool affordable = FHE.le(h.entitlement, FHE.sub(p.funded, p.disbursed));
        ebool pay = FHE.and(eligible, affordable);

        euint64 payout = FHE.select(pay, h.entitlement, FHE.asEuint64(0));
        FHE.allowTransient(payout, address(p.token));
        euint64 sent = p.token.confidentialTransfer(h.recipient, payout);

        h.payout = sent;
        h.status = Status.Settled;
        FHE.allowThis(sent);
        FHE.allow(sent, h.recipient);
        FHE.allow(sent, p.agency);
        FHE.allow(h.duplicate, p.agency);
        if (p.auditor != address(0)) {
            FHE.allow(sent, p.auditor);
            FHE.allow(h.duplicate, p.auditor);
        }

        p.disbursed = FHE.add(p.disbursed, sent);
        p.householdsPaid = FHE.add(p.householdsPaid, FHE.asEuint64(pay));
        p.duplicatesBlocked = FHE.add(p.duplicatesBlocked, FHE.asEuint64(h.duplicate));
        p.overCapRejected = FHE.add(p.overCapRejected, FHE.asEuint64(FHE.and(notDuplicate, overCap)));
        p.underfundedRejected = FHE.add(
            p.underfundedRejected,
            FHE.asEuint64(FHE.and(eligible, FHE.not(affordable)))
        );
        p.settled += 1;
        _shareTotals(p);

        emit Settled(householdId, h.programId);
    }


    /// @notice Anyone can make program totals publicly decryptable once a new cohort has settled.
    function publishReport(uint256 programId) external {
        Program storage p = _program(programId);
        uint32 newlySettled = p.settled - p.settledAtLastReport;
        require(newlySettled >= MIN_REPORT_COHORT, ReportCohortTooSmall(newlySettled, MIN_REPORT_COHORT));

        euint64[6] memory totals = [
            p.funded,
            p.disbursed,
            p.householdsPaid,
            p.duplicatesBlocked,
            p.overCapRejected,
            p.underfundedRejected
        ];
        bytes32[] memory handles = new bytes32[](6);
        for (uint256 i = 0; i < 6; i++) {
            FHE.makePubliclyDecryptable(totals[i]);
            handles[i] = FHE.toBytes32(totals[i]);
        }
        p.settledAtLastReport = p.settled;
        _pendingReportHandles[programId] = handles;
        _pendingReportSettled[programId] = p.settled;
        emit ReportPublished(programId, handles, p.settled);
    }

    /// @notice Stores published totals on-chain only if the KMS decryption signatures verify.
    function verifyReport(uint256 programId, bytes calldata abiEncodedCleartexts, bytes calldata decryptionProof) external {
        _program(programId);
        bytes32[] memory handles = _pendingReportHandles[programId];
        require(handles.length == 6, NoPendingReport());
        FHE.checkSignatures(handles, abiEncodedCleartexts, decryptionProof);

        Report memory r;
        (
            r.funded,
            r.disbursed,
            r.householdsPaid,
            r.duplicatesBlocked,
            r.overCapRejected,
            r.underfundedRejected
        ) = abi.decode(abiEncodedCleartexts, (uint64, uint64, uint64, uint64, uint64, uint64));
        r.settledHouseholds = _pendingReportSettled[programId];
        r.verifiedAt = uint64(block.timestamp);
        _verifiedReports[programId] = r;
        delete _pendingReportHandles[programId];
        emit ReportVerified(programId, r);
    }


    function roundCount() external view returns (uint256) {
        return _rounds.length;
    }

    function programCount() external view returns (uint256) {
        return _programs.length;
    }

    function householdCount() external view returns (uint256) {
        return _households.length;
    }

    function getRound(uint256 roundId) external view returns (string memory name, bool open, uint256 identifiers) {
        require(roundId < _rounds.length, UnknownRound());
        Round storage r = _rounds[roundId];
        return (r.name, r.open, _roundIdHashes[roundId].length);
    }

    /// @notice Public program rules and counters.
    function getProgram(
        uint256 programId
    )
        external
        view
        returns (
            string memory name,
            address agency,
            address token,
            uint256 roundId,
            uint64 capPerHousehold,
            address auditor,
            uint32 enrolled,
            uint32 settled,
            uint32 settledAtLastReport
        )
    {
        Program storage p = _program(programId);
        return (
            p.name,
            p.agency,
            address(p.token),
            p.roundId,
            p.capPerHousehold,
            p.auditor,
            p.enrolled,
            p.settled,
            p.settledAtLastReport
        );
    }

    /// @notice Encrypted program totals (handles). Decryptable by the agency and auditor, or by anyone once published.
    function getProgramTotals(
        uint256 programId
    )
        external
        view
        returns (
            euint64 funded,
            euint64 disbursed,
            euint64 householdsPaid,
            euint64 duplicatesBlocked,
            euint64 overCapRejected,
            euint64 underfundedRejected
        )
    {
        Program storage p = _program(programId);
        return (p.funded, p.disbursed, p.householdsPaid, p.duplicatesBlocked, p.overCapRejected, p.underfundedRejected);
    }

    function getHousehold(
        uint256 householdId
    )
        external
        view
        returns (
            uint256 programId,
            address recipient,
            uint32 roundIndex,
            uint32 checked,
            Status status,
            euint64 entitlement,
            ebool duplicate,
            euint64 payout
        )
    {
        require(householdId < _households.length, UnknownHousehold());
        Household storage h = _households[householdId];
        return (h.programId, h.recipient, h.roundIndex, h.checked, h.status, h.entitlement, h.duplicate, h.payout);
    }

    function getPendingReport(uint256 programId) external view returns (bytes32[] memory handles, uint32 settledHouseholds) {
        return (_pendingReportHandles[programId], _pendingReportSettled[programId]);
    }

    function getVerifiedReport(uint256 programId) external view returns (Report memory) {
        return _verifiedReports[programId];
    }


    function _program(uint256 programId) private view returns (Program storage) {
        require(programId < _programs.length, UnknownProgram());
        return _programs[programId];
    }

    function _shareTotals(Program storage p) private {
        euint64[6] memory totals = [
            p.funded,
            p.disbursed,
            p.householdsPaid,
            p.duplicatesBlocked,
            p.overCapRejected,
            p.underfundedRejected
        ];
        for (uint256 i = 0; i < 6; i++) {
            FHE.allowThis(totals[i]);
            FHE.allow(totals[i], p.agency);
            if (p.auditor != address(0)) FHE.allow(totals[i], p.auditor);
        }
    }
}
