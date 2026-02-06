// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title CLAWDRoulette
 * @notice Simple roulette. Bet on color (red=0, black=1, green=2).
 *         Red/Black: 2x payout. Green: 14x payout. 5% house edge (burned).
 *         Uses blockhash for randomness (good enough for fun).
 */
contract CLAWDRoulette is Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    IERC20 public immutable clawd;
    address public constant DEAD = 0x000000000000000000000000000000000000dEaD;

    uint256 public constant BURN_BPS = 500; // 5%
    uint256 public totalBurned;
    uint256 public totalSpins;
    uint256 public totalWon;

    event Spin(address indexed player, uint256 bet, uint8 choice, uint8 result, uint256 payout);

    constructor(address _clawd, address _owner) Ownable(_owner) {
        clawd = IERC20(_clawd);
    }

    // Fund the house
    function fund(uint256 amount) external {
        clawd.safeTransferFrom(msg.sender, address(this), amount);
    }

    function spin(uint256 betAmount, uint8 choice) external nonReentrant {
        require(betAmount >= 100 * 1e18, "Min 100 CLAWD");
        require(choice <= 2, "0=red 1=black 2=green");

        clawd.safeTransferFrom(msg.sender, address(this), betAmount);

        // Burn house edge
        uint256 burnAmt = (betAmount * BURN_BPS) / 10000;
        clawd.safeTransfer(DEAD, burnAmt);
        totalBurned += burnAmt;

        // Pseudo-random result: 0-36 (0=green, 1-18=red, 19-36=black)
        uint256 rand = uint256(keccak256(abi.encodePacked(
            blockhash(block.number - 1), msg.sender, totalSpins
        ))) % 37;

        uint8 resultColor;
        if (rand == 0) resultColor = 2; // green
        else if (rand <= 18) resultColor = 0; // red
        else resultColor = 1; // black

        uint256 payout = 0;
        if (choice == resultColor) {
            if (choice == 2) {
                payout = betAmount * 14; // green pays 14x
            } else {
                payout = betAmount * 2; // red/black pays 2x
            }
            require(clawd.balanceOf(address(this)) >= payout, "House underfunded");
            clawd.safeTransfer(msg.sender, payout);
            totalWon += payout;
        }

        totalSpins++;
        emit Spin(msg.sender, betAmount, choice, resultColor, payout);
    }

    function houseBalance() external view returns (uint256) {
        return clawd.balanceOf(address(this));
    }
}
