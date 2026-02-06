// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;
import "forge-std/Test.sol";
import "../contracts/CLAWDRoulette.sol";
import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

contract MockCLAWD is ERC20 {
    constructor() ERC20("CLAWD","CLAWD") { _mint(msg.sender, 100e27); }
}

contract CLAWDRouletteTest is Test {
    CLAWDRoulette public roulette;
    MockCLAWD public clawd;
    address owner = address(0xBEEF);
    address alice = address(0xA11CE);
    address constant DEAD = 0x000000000000000000000000000000000000dEaD;
    uint256 constant BET = 1000 * 1e18;

    function setUp() public {
        clawd = new MockCLAWD();
        roulette = new CLAWDRoulette(address(clawd), owner);
        clawd.transfer(alice, 10e24);
        clawd.transfer(address(roulette), 100e24); // fund house
        vm.prank(alice); clawd.approve(address(roulette), type(uint256).max);
        vm.roll(100); // need a prior blockhash
    }

    function test_Spin() public {
        uint256 deadBefore = clawd.balanceOf(DEAD);
        vm.prank(alice); roulette.spin(BET, 0); // bet red
        assertEq(roulette.totalSpins(), 1);
        // 5% burned regardless
        assertEq(clawd.balanceOf(DEAD), deadBefore + BET * 500 / 10000);
    }

    function test_Fund() public {
        uint256 before = clawd.balanceOf(address(roulette));
        clawd.transfer(owner, 1e24);
        vm.prank(owner); clawd.approve(address(roulette), type(uint256).max);
        vm.prank(owner); roulette.fund(1e24);
        assertEq(clawd.balanceOf(address(roulette)), before + 1e24);
    }

    function test_HouseBalance() public {
        assertTrue(roulette.houseBalance() > 0);
    }

    function test_RevertMinBet() public {
        vm.prank(alice);
        vm.expectRevert(bytes("Min 100 CLAWD"));
        roulette.spin(10 * 1e18, 0);
    }

    function test_RevertInvalidChoice() public {
        vm.prank(alice);
        vm.expectRevert(bytes("0=red 1=black 2=green"));
        roulette.spin(BET, 3);
    }

    function test_BurnAccumulates() public {
        vm.prank(alice); roulette.spin(BET, 0);
        vm.roll(101);
        vm.prank(alice); roulette.spin(BET, 1);
        assertEq(roulette.totalBurned(), BET * 500 / 10000 * 2);
    }
}
