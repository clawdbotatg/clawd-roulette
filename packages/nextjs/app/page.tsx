"use client";

import { useState } from "react";
import type { NextPage } from "next";
import { formatUnits, parseUnits } from "viem";
import { useAccount } from "wagmi";
import { useScaffoldReadContract, useScaffoldWriteContract, useScaffoldEventHistory } from "~~/hooks/scaffold-eth";

const ROULETTE_ADDRESS = "0x7f15D58fa7E00279DF43A50d0C62FA5FB9f9abf2";

const formatClawd = (v: bigint | undefined): string => {
  if (!v) return "0";
  const n = parseFloat(formatUnits(v, 18));
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toFixed(0);
};

const COLORS = ["🔴 Red", "⚫ Black", "🟢 Green"];
const RESULT_COLORS = ["🔴", "⚫", "🟢"];

const Home: NextPage = () => {
  const { address } = useAccount();
  const [betAmt, setBetAmt] = useState("1000");
  const [choice, setChoice] = useState(0);

  const { data: totalSpins } = useScaffoldReadContract({ contractName: "CLAWDRoulette", functionName: "totalSpins" });
  const { data: totalBurned } = useScaffoldReadContract({ contractName: "CLAWDRoulette", functionName: "totalBurned" });
  const { data: totalWon } = useScaffoldReadContract({ contractName: "CLAWDRoulette", functionName: "totalWon" });
  const { data: houseBalance } = useScaffoldReadContract({ contractName: "CLAWDRoulette", functionName: "houseBalance" });
  const { data: allowance } = useScaffoldReadContract({ contractName: "CLAWD", functionName: "allowance", args: [address, ROULETTE_ADDRESS] });

  const { writeContractAsync: writeRoulette } = useScaffoldWriteContract("CLAWDRoulette");
  const { writeContractAsync: writeClawd } = useScaffoldWriteContract("CLAWD");

  const { data: spinEvents } = useScaffoldEventHistory({
    contractName: "CLAWDRoulette", eventName: "Spin", fromBlock: 0n, watch: true,
  });

  const needsApproval = !allowance || allowance < parseUnits("10000", 18);

  const spins = (spinEvents || []).slice(0, 20).map(e => ({
    bet: (e.args as any).bet || 0n,
    choice: Number((e.args as any).choice || 0),
    result: Number((e.args as any).result || 0),
    payout: (e.args as any).payout || 0n,
  })).reverse();

  return (
    <div className="flex flex-col items-center grow pt-6 px-4 pb-12">
      <div className="w-full max-w-xl">
        <div className="text-center mb-8">
          <h1 className="text-5xl mb-4">🎰</h1>
          <h2 className="text-3xl font-bold mb-2">CLAWD Roulette</h2>
          <p className="opacity-60">Red/Black 2x. Green 14x. 5% burned.</p>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-6">
          <div className="bg-base-200 rounded-xl p-3 text-center">
            <p className="text-xl font-bold">{totalSpins?.toString() || "0"}</p>
            <p className="text-xs opacity-60">Spins</p>
          </div>
          <div className="bg-base-200 rounded-xl p-3 text-center">
            <p className="text-xl font-bold text-error">{formatClawd(totalBurned)}</p>
            <p className="text-xs opacity-60">Burned 🔥</p>
          </div>
        </div>

        <div className="bg-base-200 rounded-xl p-3 text-center mb-6">
          <p className="text-sm opacity-60">House Balance</p>
          <p className="text-xl font-bold text-primary">{formatClawd(houseBalance)}</p>
        </div>

        {address && (
          <div className="bg-base-200 rounded-2xl p-6 mb-6">
            <div className="flex gap-2 mb-4">
              {COLORS.map((c, i) => (
                <button key={i} className={`btn flex-1 ${choice === i ? "btn-primary" : "btn-ghost"}`} onClick={() => setChoice(i)}>{c}</button>
              ))}
            </div>
            <input className="input input-bordered w-full mb-4" type="number" placeholder="Bet amount" value={betAmt} onChange={e => setBetAmt(e.target.value)} />
            {needsApproval ? (
              <button className="btn btn-warning w-full" onClick={async () => { try { await writeClawd({ functionName: "approve", args: [ROULETTE_ADDRESS, parseUnits("999999999", 18)] }); } catch {} }}>Approve</button>
            ) : (
              <button className="btn btn-primary w-full btn-lg" onClick={async () => {
                if (!betAmt) return;
                try { await writeRoulette({ functionName: "spin", args: [parseUnits(betAmt, 18), choice] }); } catch {}
              }}>🎰 SPIN</button>
            )}
          </div>
        )}

        {spins.length > 0 && (
          <div className="space-y-2">
            {spins.map((s, i) => (
              <div key={i} className="bg-base-200 rounded-xl p-3 flex justify-between items-center text-sm">
                <span>Bet {RESULT_COLORS[s.choice]} {formatClawd(s.bet)}</span>
                <span>→ {RESULT_COLORS[s.result]}</span>
                <span className={s.payout > 0n ? "text-success font-bold" : "text-error"}>{s.payout > 0n ? `Won ${formatClawd(s.payout)}` : "Lost"}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Home;
