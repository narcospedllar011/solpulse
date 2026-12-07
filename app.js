(function (globalScope) {
  "use strict";

  const TOKEN_PROGRAM_ID = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
  const TOKEN_2022_PROGRAM_ID = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";
  const ASSOCIATED_TOKEN_PROGRAM_ID = "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL";
  const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
  const USDT_MINT = "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB";
  const WSOL_MINT = "So11111111111111111111111111111111111111112";
  const SAMPLE_TREASURY_WALLET = "5tzFkiKscXHK5ZXCGbXZxdw7gTjjD1mBwuoFbhUvuAi9";

  const PRESETS = {
    JUP: {
      symbol: "JUP",
      name: "Jupiter",
      mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
      cgId: "jupiter-exchange-solana",
    },
    SOL: {
      symbol: "SOL",
      name: "Wrapped SOL",
      mint: WSOL_MINT,
      cgId: "solana",
    },
    RAY: {
      symbol: "RAY",
      name: "Raydium",
      mint: "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R",
      cgId: "raydium",
    },
    JITOSOL: {
      symbol: "JitoSOL",
      name: "Jito Staked SOL",
      mint: "J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn",
      cgId: "jito-staked-sol",
    },
    BONK: {
      symbol: "BONK",
      name: "Bonk",
      mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
      cgId: "bonk",
    },
  };

  const DEX_PROGRAMS = {
    LBUZKhRxPF3XUpBCjp4YzTKgLccjZhTSDM9YuVaPwxo: {
      label: "Meteora DLMM",
      defaultFeeBps: 15,
      concentrated: true,
      layout: { mintA: 88, mintB: 120, vaultA: 152, vaultB: 184 },
    },
    whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc: {
      label: "Orca Whirlpool",
      defaultFeeBps: 16,
      concentrated: true,
      layout: { mintA: 101, vaultA: 133, mintB: 181, vaultB: 213 },
    },
    CAMMCzo5YL8w4VFF8KVHrK22GGUsp5VTaW7grrKgrWqK: {
      label: "Raydium CLMM",
      defaultFeeBps: 25,
      concentrated: true,
      layout: { mintA: 73, mintB: 105, vaultA: 137, vaultB: 169 },
    },
    "675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8": {
      label: "Raydium AMM v4",
      defaultFeeBps: 25,
      concentrated: false,
      layout: { vaultA: 336, vaultB: 368, mintA: 400, mintB: 432 },
    },
    CPMMoo8L3F4NbTegBCKVNunggL7H1ZpdTHKxQB5qKP1C: {
      label: "Raydium CPMM",
      defaultFeeBps: 25,
      concentrated: false,
      layout: { vaultA: 72, vaultB: 104, mintA: 168, mintB: 200 },
    },
    pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA: {
      label: "PumpSwap AMM",
      defaultFeeBps: 25,
      concentrated: false,
      layout: { mintA: 43, mintB: 75, vaultA: 139, vaultB: 171 },
    },
  };

  /* ---------------- Base58 & Ed25519 PDA Derivation ---------------- */
  const B58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
  const B58_MAP = new Map(Array.from(B58_ALPHABET).map((c, i) => [c, BigInt(i)]));

  function b58decode(str) {
    if (typeof str !== "string" || str.length === 0) {
      throw new Error("Empty base58 string");
    }
    let num = 0n;
    for (const ch of str) {
      const val = B58_MAP.get(ch);
      if (val === undefined) throw new Error("Invalid base58 character: " + ch);
      num = num * 58n + val;
    }
    const bytes = [];
    while (num > 0n) {
      bytes.push(Number(num & 0xffn));
      num >>= 8n;
    }
    bytes.reverse();
    let pad = 0;
    for (const ch of str) {
      if (ch === "1") pad += 1;
      else break;
    }
    const out = new Uint8Array(pad + bytes.length);
    out.set(bytes, pad);
    return out;
  }

  function b58encode(bytes) {
    let num = 0n;
    for (let i = 0; i < bytes.length; i += 1) {
      num = (num << 8n) + BigInt(bytes[i]);
    }
    const chars = [];
    while (num > 0n) {
      const rem = Number(num % 58n);
      num /= 58n;
      chars.push(B58_ALPHABET[rem]);
    }
    chars.reverse();
    let pad = 0;
    for (let i = 0; i < bytes.length; i += 1) {
      if (bytes[i] === 0) pad += 1;
      else break;
    }
    return "1".repeat(pad) + chars.join("");
  }

  function isValidSolanaPubkey(str) {
    try {
      const raw = b58decode(String(str || "").trim());
      return raw.length === 32;
    } catch (_) {
      return false;
    }
  }

  const ED_P = (1n << 255n) - 19n;
  const ED_D = 37095705934669439343138083508754565189542113879843219016388785533085940283555n;

  function modPow(base, exp, mod) {
    let result = 1n;
    let b = ((base % mod) + mod) % mod;
    let e = exp;
    while (e > 0n) {
      if (e & 1n) result = (result * b) % mod;
      b = (b * b) % mod;
      e >>= 1n;
    }
    return result;
  }

  function isOnEd25519Curve(bytes32) {
    if (!bytes32 || bytes32.length !== 32) return false;
    let y = 0n;
    for (let i = 0; i < 32; i += 1) {
      y |= BigInt(bytes32[i]) << BigInt(8 * i);
    }
    const sign = Number((y >> 255n) & 1n);
    y &= (1n << 255n) - 1n;
    if (y >= ED_P) return false;

    const y2 = (y * y) % ED_P;
    const u = (y2 - 1n + ED_P) % ED_P;
    const v = (ED_D * y2 + 1n) % ED_P;
    if (v === 0n) return false;

    const vInv = modPow(v, ED_P - 2n, ED_P);
    const x2 = (u * vInv) % ED_P;
    if (x2 === 0n) {
      return sign === 0;
    }
    const legendre = modPow(x2, (ED_P - 1n) / 2n, ED_P);
    return legendre === 1n;
  }

  async function sha256Bytes(data) {
    const subtle =
      (globalScope.crypto && globalScope.crypto.subtle) ||
      (typeof require === "function" ? require("crypto").webcrypto.subtle : null);
    const buf = await subtle.digest("SHA-256", data);
    return new Uint8Array(buf);
  }

  async function findProgramAddress(seeds, programIdB58) {
    const progBytes = b58decode(programIdB58);
    const marker = new TextEncoder().encode("ProgramDerivedAddress");
    let totalSeedLen = 0;
    for (const s of seeds) totalSeedLen += s.length;

    for (let bump = 255; bump >= 0; bump -= 1) {
      const buf = new Uint8Array(totalSeedLen + 1 + 32 + marker.length);
      let off = 0;
      for (const s of seeds) {
        buf.set(s, off);
        off += s.length;
      }
      buf[off] = bump;
      off += 1;
      buf.set(progBytes, off);
      off += 32;
      buf.set(marker, off);

      const digest = await sha256Bytes(buf);
      if (!isOnEd25519Curve(digest)) {
        return { address: b58encode(digest), bump };
      }
    }
    throw new Error("Unable to derive off-curve PDA");
  }

  async function deriveAssociatedTokenAddress(walletB58, mintB58, tokenProgramB58) {
    const prog = tokenProgramB58 || TOKEN_PROGRAM_ID;
    const seeds = [b58decode(walletB58), b58decode(prog), b58decode(mintB58)];
    const res = await findProgramAddress(seeds, ASSOCIATED_TOKEN_PROGRAM_ID);
    return res.address;
  }

  /* ---------------- Binary Solana Pool Vault Decoder ---------------- */
  function base64ToBytes(b64) {
    if (typeof atob === "function") {
      const bin = atob(b64);
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
      return out;
    }
    return new Uint8Array(Buffer.from(b64, "base64"));
  }

  function findSubarrayOffset(haystack, needle) {
    outer: for (let i = 0; i <= haystack.length - needle.length; i += 1) {
      for (let j = 0; j < needle.length; j += 1) {
        if (haystack[i + j] !== needle[j]) continue outer;
      }
      return i;
    }
    return -1;
  }

  function extractPoolVaultCandidates(ownerProgram, rawBytes, baseMintB58, quoteMintB58) {
    const candidates = [];
    const pushUnique = (pk) => {
      if (
        pk &&
        pk !== baseMintB58 &&
        pk !== quoteMintB58 &&
        pk !== "11111111111111111111111111111111" &&
        !candidates.includes(pk)
      ) {
        candidates.push(pk);
      }
    };

    const spec = DEX_PROGRAMS[ownerProgram];
    if (spec && spec.layout) {
      const { vaultA, vaultB } = spec.layout;
      if (rawBytes.length >= vaultA + 32) {
        pushUnique(b58encode(rawBytes.slice(vaultA, vaultA + 32)));
      }
      if (rawBytes.length >= vaultB + 32) {
        pushUnique(b58encode(rawBytes.slice(vaultB, vaultB + 32)));
      }
    }

    const mintPubkeys = [baseMintB58, quoteMintB58].filter(Boolean);
    for (const m of mintPubkeys) {
      try {
        const mb = b58decode(m);
        const idx = findSubarrayOffset(rawBytes, mb);
        if (idx >= 0) {
          for (const delta of [32, 64, 96, -32, -64]) {
            const pos = idx + delta;
            if (pos >= 8 && pos + 32 <= rawBytes.length) {
              pushUnique(b58encode(rawBytes.slice(pos, pos + 32)));
            }
          }
        }
      } catch (_) {
        // ignore invalid mint slice
      }
    }
    return candidates.slice(0, 8);
  }

  /* ---------------- Pool Sorting & Formatting (#88 Safe) ---------------- */
  function sortPoolsByActivity(pools) {
    if (!Array.isArray(pools)) return [];
    return [...pools].sort((a, b) => {
      const volA = Number(a?.attributes?.volume_usd?.h24 || 0);
      const volB = Number(b?.attributes?.volume_usd?.h24 || 0);
      if (volB !== volA) return volB - volA;
      const resA = Number(a?.attributes?.reserve_in_usd || 0);
      const resB = Number(b?.attributes?.reserve_in_usd || 0);
      return resB - resA;
    });
  }

  function formatPoolAge(createdAtIso) {
    if (!createdAtIso) return "Established";
    const createdMs = Date.parse(createdAtIso);
    if (!Number.isFinite(createdMs)) return "Established";
    const diffMs = Math.max(0, Date.now() - createdMs);
    const days = Math.floor(diffMs / 86400000);
    if (days === 0) {
      const hours = Math.max(1, Math.floor(diffMs / 3600000));
      return hours === 1 ? "1 hour" : hours + " hours";
    }
    if (days === 1) return "1 day";
    return days.toLocaleString("en-US") + " days";
  }

  function parseFeeBpsFromPool(poolObj, ownerProgram) {
    const name = String(poolObj?.attributes?.name || "");
    const match = name.match(/(\d+(?:\.\d+)?)\s*%/);
    if (match) {
      const pct = Number(match[1]);
      if (Number.isFinite(pct) && pct > 0 && pct <= 5) {
        return Math.round(pct * 100);
      }
    }
    if (ownerProgram && DEX_PROGRAMS[ownerProgram]) {
      return DEX_PROGRAMS[ownerProgram].defaultFeeBps;
    }
    const dexId = String(poolObj?.relationships?.dex?.data?.id || "").toLowerCase();
    if (dexId.includes("meteora")) return 15;
    if (dexId.includes("orca")) return 16;
    return 25;
  }

  /* ---------------- Slippage, Regime & Quantitative Backtester ---------------- */
  function computeSwapFriction({
    notionalUsd,
    poolLiquidityUsd,
    dexFeeBps,
    concentrated,
    prioMicroLamports,
    solPriceUsd,
  }) {
    const safeNotional = Math.max(1, Number(notionalUsd) || 1000);
    const totalTvl = Math.max(200, Number(poolLiquidityUsd) || 50000);
    const oneSidePhysicalUsd = totalTvl * 0.5;
    const virtualDepthUsd = concentrated ? oneSidePhysicalUsd * 3.2 : oneSidePhysicalUsd;
    const capPenalty =
      safeNotional > oneSidePhysicalUsd * 0.65
        ? ((safeNotional - oneSidePhysicalUsd * 0.65) / oneSidePhysicalUsd) * 2200
        : 0;
    const rawImpactBps = (safeNotional / (virtualDepthUsd + safeNotional)) * 10000 + capPenalty;
    const priceImpactBps = Math.min(4500, Math.max(0.2, rawImpactBps));
    const lpFeeBps = Math.max(1, Number(dexFeeBps) || 25);
    const totalOneWayBps = lpFeeBps + priceImpactBps;

    const cuLimit = 180000;
    const prioLamports = Math.ceil(((Number(prioMicroLamports) || 0) * cuLimit) / 1e6);
    const totalLamports = 5000 + prioLamports;
    const solGasUsd = (totalLamports / 1e9) * (Number(solPriceUsd) || 150);

    return {
      lpFeeBps,
      priceImpactBps,
      totalOneWayBps,
      roundTripBps: totalOneWayBps * 2,
      oneWayCostUsd: safeNotional * (totalOneWayBps / 10000) + solGasUsd,
      solGasUsd,
      totalLamports,
    };
  }

  function emaSeries(values, period) {
    const out = new Array(values.length).fill(0);
    if (!values.length) return out;
    const k = 2 / (period + 1);
    out[0] = values[0];
    for (let i = 1; i < values.length; i += 1) {
      out[i] = values[i] * k + out[i - 1] * (1 - k);
    }
    return out;
  }

  function classifyRegimes(candles, barsPerYear) {
    const n = candles.length;
    const regimes = new Array(n).fill("Mean-Reverting Range");
    const realizedVols = new Array(n).fill(0);
    const efficiencies = new Array(n).fill(0);
    const windowLen = Math.min(14, Math.max(5, Math.floor(n / 6)));

    const rets = [0];
    for (let i = 1; i < n; i += 1) {
      const prev = Math.max(1e-12, candles[i - 1].close);
      rets.push(Math.log(Math.max(1e-12, candles[i].close) / prev));
    }

    const volSamples = [];
    for (let i = 0; i < n; i += 1) {
      if (i < windowLen) {
        realizedVols[i] = 0.55;
        efficiencies[i] = 0.35;
        continue;
      }
      let sum = 0;
      for (let j = i - windowLen + 1; j <= i; j += 1) sum += rets[j];
      const mean = sum / windowLen;
      let sq = 0;
      for (let j = i - windowLen + 1; j <= i; j += 1) {
        const d = rets[j] - mean;
        sq += d * d;
      }
      const stdev = Math.sqrt(sq / Math.max(1, windowLen - 1));
      const annVol = stdev * Math.sqrt(barsPerYear);
      realizedVols[i] = annVol;
      volSamples.push(annVol);

      const netMove = Math.abs(candles[i].close - candles[i - windowLen].close);
      let pathMove = 0;
      for (let j = i - windowLen + 1; j <= i; j += 1) {
        pathMove += Math.abs(candles[j].close - candles[j - 1].close);
      }
      efficiencies[i] = pathMove > 0 ? netMove / pathMove : 0;
    }

    const sortedVols = [...volSamples].sort((a, b) => a - b);
    const medianVol = sortedVols.length
      ? sortedVols[Math.floor(sortedVols.length * 0.58)]
      : 0.65;

    const counts = {
      "Calm Trend": 0,
      "Volatile Breakout": 0,
      "Mean-Reverting Range": 0,
      "High-Vol Chop": 0,
    };

    for (let i = 0; i < n; i += 1) {
      const highVol = realizedVols[i] > medianVol;
      const trending = efficiencies[i] >= 0.32;
      let label = "Mean-Reverting Range";
      if (!highVol && trending) label = "Calm Trend";
      else if (highVol && trending) label = "Volatile Breakout";
      else if (!highVol && !trending) label = "Mean-Reverting Range";
      else label = "High-Vol Chop";
      regimes[i] = label;
      counts[label] += 1;
    }

    return { regimes, realizedVols, efficiencies, counts, medianVol };
  }

  function runStrategyBacktest({
    candles,
    strategy,
    initialCapital,
    regimeFilter,
    poolLiquidityUsd,
    dexFeeBps,
    concentrated,
    prioMicroLamports,
    solPriceUsd,
  }) {
    if (!Array.isArray(candles) || candles.length < 18) {
      throw new Error("Need at least 18 OHLCV candles to run backtest");
    }

    const cap0 = Math.max(50, Number(initialCapital) || 10000);
    const n = candles.length;
    const diffs = [];
    for (let i = 1; i < n; i += 1) {
      const dt = candles[i].ts - candles[i - 1].ts;
      if (dt > 0) diffs.push(dt);
    }
    diffs.sort((a, b) => a - b);
    const medianBarMs = diffs.length ? diffs[Math.floor(diffs.length / 2)] : 4 * 3600 * 1000;
    const barsPerYear = Math.max(365, (365 * 86400 * 1000) / medianBarMs);

    const closes = candles.map((c) => c.close);
    const emaFast = emaSeries(closes, 12);
    const emaSlow = emaSeries(closes, 26);
    const { regimes, realizedVols, efficiencies, counts } = classifyRegimes(candles, barsPerYear);

    const warmup = Math.min(20, Math.max(8, Math.floor(n * 0.15)));
    let inPos = false;
    let unitsNet = 0;
    let unitsGross = 0;
    let cashNet = cap0;
    let cashGross = cap0;
    let activeEntry = null;
    let totalDragUsd = 0;
    let barsInMarket = 0;

    const netEquity = new Array(n).fill(cap0);
    const grossEquity = new Array(n).fill(cap0);
    const buyHoldEquity = new Array(n).fill(cap0);
    const drawdownPct = new Array(n).fill(0);
    const trades = [];

    const firstPrice = Math.max(1e-12, candles[warmup].open || candles[warmup].close);
    let peakNet = cap0;
    let maxDrawdownPct = 0;

    function desiredSignalAtBar(idx) {
      const reg = regimes[idx];
      if (regimeFilter && reg === "High-Vol Chop") {
        return false;
      }

      const sliceStart = Math.max(0, idx - 19);
      const win = closes.slice(sliceStart, idx + 1);
      const mean = win.reduce((s, v) => s + v, 0) / win.length;
      const variance = win.reduce((s, v) => s + (v - mean) * (v - mean), 0) / Math.max(1, win.length - 1);
      const sd = Math.sqrt(variance);
      const lowerBand = mean - 1.85 * sd;
      const upperBand = mean + 1.85 * sd;

      const prevWin = candles.slice(Math.max(0, idx - 19), idx);
      const hiChannel = prevWin.length ? Math.max(...prevWin.map((c) => c.high)) : closes[idx];
      const loChannel = prevWin.length ? Math.min(...prevWin.map((c) => c.low)) : closes[idx];

      if (strategy === "ema_cross") {
        return emaFast[idx] > emaSlow[idx];
      }
      if (strategy === "bollinger_rev") {
        if (!inPos) return closes[idx] <= lowerBand;
        return closes[idx] < mean * 1.012 && closes[idx] < upperBand;
      }
      if (strategy === "donchian_breakout") {
        if (!inPos) return closes[idx] >= hiChannel * 0.998;
        return closes[idx] > (hiChannel + loChannel) * 0.5;
      }
      // regime_hybrid default
      if (reg === "High-Vol Chop") return false;
      if (reg === "Calm Trend" || reg === "Volatile Breakout") {
        return emaFast[idx] >= emaSlow[idx] * 0.998;
      }
      // Mean-Reverting Range
      if (!inPos) return closes[idx] <= mean - 1.35 * sd;
      return closes[idx] < mean + 0.45 * sd;
    }

    for (let i = 0; i < n; i += 1) {
      if (i >= warmup) {
        buyHoldEquity[i] = cap0 * (candles[i].close / firstPrice);
      }

      if (inPos) {
        barsInMarket += 1;
        netEquity[i] = cashNet + unitsNet * candles[i].close;
        grossEquity[i] = cashGross + unitsGross * candles[i].close;
      } else {
        netEquity[i] = cashNet;
        grossEquity[i] = cashGross;
      }

      if (netEquity[i] > peakNet) peakNet = netEquity[i];
      const dd = peakNet > 0 ? ((netEquity[i] - peakNet) / peakNet) * 100 : 0;
      drawdownPct[i] = dd;
      if (dd < maxDrawdownPct) maxDrawdownPct = dd;

      // Evaluate signal on bar i close, execute on bar i + 1 open (zero lookahead!)
      if (i >= warmup && i < n - 1) {
        const wantLong = desiredSignalAtBar(i);
        const nextBar = candles[i + 1];
        const refOpen = Math.max(1e-12, nextBar.open || candles[i].close);

        if (!inPos && wantLong && cashNet > 10) {
          const fric = computeSwapFriction({
            notionalUsd: cashNet,
            poolLiquidityUsd,
            dexFeeBps,
            concentrated,
            prioMicroLamports,
            solPriceUsd,
          });
          const investableNet = Math.max(0, cashNet - fric.solGasUsd);
          const effEntryPrice = refOpen * (1 + fric.totalOneWayBps / 10000);
          unitsNet = investableNet / effEntryPrice;
          unitsGross = cashGross / refOpen;
          const entryDrag = cashNet * (fric.totalOneWayBps / 10000) + fric.solGasUsd;
          totalDragUsd += entryDrag;

          activeEntry = {
            entryTs: nextBar.ts,
            entryRegime: regimes[i],
            grossEntryPrice: refOpen,
            netEntryPrice: effEntryPrice,
            notionalAtEntry: cashNet,
            entryBps: fric.totalOneWayBps,
            entryDragUsd: entryDrag,
          };
          cashNet = 0;
          cashGross = 0;
          inPos = true;
        } else if (inPos && (!wantLong || i === n - 2)) {
          const grossProceeds = unitsGross * refOpen;
          const markNotional = unitsNet * refOpen;
          const fric = computeSwapFriction({
            notionalUsd: markNotional,
            poolLiquidityUsd,
            dexFeeBps,
            concentrated,
            prioMicroLamports,
            solPriceUsd,
          });
          const effExitPrice = refOpen * Math.max(0.05, 1 - fric.totalOneWayBps / 10000);
          const netProceeds = Math.max(0, unitsNet * effExitPrice - fric.solGasUsd);
          const exitDrag = markNotional * (fric.totalOneWayBps / 10000) + fric.solGasUsd;
          totalDragUsd += exitDrag;

          const pnlUsd = netProceeds - activeEntry.notionalAtEntry;
          const pnlPct = (pnlUsd / activeEntry.notionalAtEntry) * 100;
          trades.push({
            entryTime: new Date(activeEntry.entryTs).toISOString(),
            exitTime: new Date(nextBar.ts).toISOString(),
            regime: activeEntry.entryRegime,
            grossEntry: activeEntry.grossEntryPrice,
            netEntry: activeEntry.netEntryPrice,
            grossExit: refOpen,
            netExit: effExitPrice,
            roundTripBps: Number((activeEntry.entryBps + fric.totalOneWayBps).toFixed(2)),
            frictionUsd: Number((activeEntry.entryDragUsd + exitDrag).toFixed(2)),
            netPnlUsd: Number(pnlUsd.toFixed(2)),
            netReturnPct: Number(pnlPct.toFixed(2)),
          });

          cashNet = netProceeds;
          cashGross = grossProceeds;
          unitsNet = 0;
          unitsGross = 0;
          activeEntry = null;
          inPos = false;
        }
      }
    }

    const finalNet = netEquity[n - 1];
    const finalGross = grossEquity[n - 1];
    const finalHold = buyHoldEquity[n - 1];

    const barRets = [];
    for (let i = warmup + 1; i < n; i += 1) {
      const prev = Math.max(1e-9, netEquity[i - 1]);
      barRets.push((netEquity[i] - prev) / prev);
    }
    const meanRet = barRets.length ? barRets.reduce((s, x) => s + x, 0) / barRets.length : 0;
    const varRet = barRets.length > 1
      ? barRets.reduce((s, x) => s + (x - meanRet) * (x - meanRet), 0) / (barRets.length - 1)
      : 0;
    const stdRet = Math.sqrt(varRet);
    const downsideSq = barRets.length > 1
      ? barRets.reduce((s, x) => s + (x < 0 ? x * x : 0), 0) / (barRets.length - 1)
      : 0;
    const downsideStd = Math.sqrt(downsideSq);

    const sharpe = stdRet > 1e-11 ? (meanRet / stdRet) * Math.sqrt(barsPerYear) : 0;
    const sortino = downsideStd > 1e-11 ? (meanRet / downsideStd) * Math.sqrt(barsPerYear) : 0;
    const wins = trades.filter((t) => t.netPnlUsd > 0).length;
    const winRatePct = trades.length ? (wins / trades.length) * 100 : 0;

    const refFriction = computeSwapFriction({
      notionalUsd: cap0,
      poolLiquidityUsd,
      dexFeeBps,
      concentrated,
      prioMicroLamports,
      solPriceUsd,
    });

    return {
      initialCapital: cap0,
      finalNetEquity: finalNet,
      finalGrossEquity: finalGross,
      finalBuyHoldEquity: finalHold,
      netReturnPct: ((finalNet - cap0) / cap0) * 100,
      grossReturnPct: ((finalGross - cap0) / cap0) * 100,
      buyHoldReturnPct: ((finalHold - cap0) / cap0) * 100,
      sharpe,
      sortino,
      maxDrawdownPct,
      exposurePct: ((barsInMarket / Math.max(1, n - warmup)) * 100),
      totalDragUsd,
      oneWayFrictionBps: refFriction.totalOneWayBps,
      lpFeeBps: refFriction.lpFeeBps,
      priceImpactBps: refFriction.priceImpactBps,
      solGasUsd: refFriction.solGasUsd,
      winRatePct,
      tradeCount: trades.length,
      trades,
      series: {
        ts: candles.map((c) => c.ts),
        netEquity,
        grossEquity,
        buyHoldEquity,
        drawdownPct,
        regimes,
      },
      currentRegime: regimes[n - 1],
      currentAnnVolPct: realizedVols[n - 1] * 100,
      currentEfficiency: efficiencies[n - 1],
      regimeCounts: counts,
      barsCount: n,
      barsPerYear: Math.round(barsPerYear),
    };
  }

  /* ---------------- Live CoinGecko, GeckoTerminal & Solana RPC Clients ---------------- */
  const memCache = new Map();

  function getCached(key, ttlMs) {
    const now = Date.now();
    const hit = memCache.get(key);
    if (hit && now - hit.t < ttlMs) return hit.v;
    try {
      if (globalScope.sessionStorage) {
        const raw = globalScope.sessionStorage.getItem("sp_cache:" + key);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (now - parsed.t < ttlMs) {
            memCache.set(key, parsed);
            return parsed.v;
          }
        }
      }
    } catch (_) {
      // sessionStorage optional
    }
    return null;
  }

  function setCached(key, value) {
    const entry = { t: Date.now(), v: value };
    memCache.set(key, entry);
    try {
      if (globalScope.sessionStorage) {
        globalScope.sessionStorage.setItem("sp_cache:" + key, JSON.stringify(entry));
      }
    } catch (_) {
      // quota ignore
    }
  }

  async function fetchJsonWithRetry(url, options, ttlMs) {
    if (ttlMs > 0) {
      const cached = getCached(url, ttlMs);
      if (cached) return cached;
    }
    let lastErr = null;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const res = await fetch(url, options);
        if (res.status === 429 && attempt === 0) {
          await new Promise((r) => setTimeout(r, 900));
          continue;
        }
        if (!res.ok) {
          throw new Error("HTTP " + res.status + " from " + new URL(url).hostname);
        }
        const json = await res.json();
        if (ttlMs > 0) setCached(url, json);
        return json;
      } catch (err) {
        lastErr = err;
        if (attempt === 0) await new Promise((r) => setTimeout(r, 500));
      }
    }
    throw lastErr || new Error("Network request failed");
  }

  function buildCgHeaders(apiKey, isGeckoTerminal) {
    const headers = {
      Accept: isGeckoTerminal ? "application/json;version=20230302" : "application/json",
    };
    if (apiKey && !isGeckoTerminal) {
      if (apiKey.startsWith("CG-")) {
        headers["x-cg-demo-api-key"] = apiKey;
      } else {
        headers["x-cg-pro-api-key"] = apiKey;
      }
    }
    return headers;
  }

  function cgRestBase(apiKey) {
    if (apiKey && !apiKey.startsWith("CG-")) {
      return "https://pro-api.coingecko.com/api/v3";
    }
    return "https://api.coingecko.com/api/v3";
  }

  async function solanaRpcCall(rpcUrl, method, params) {
    const endpoint = rpcUrl || "https://solana-rpc.publicnode.com";
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    });
    if (!res.ok) {
      throw new Error("Solana RPC HTTP " + res.status);
    }
    const json = await res.json();
    if (json.error) {
      throw new Error(json.error.message || "Solana RPC error");
    }
    return json.result;
  }

  async function fetchSolPriceUsd(apiKey) {
    try {
      const url = cgRestBase(apiKey) + "/simple/price?ids=solana&vs_currencies=usd";
      const j = await fetchJsonWithRetry(url, { headers: buildCgHeaders(apiKey, false) }, 300000);
      const p = Number(j?.solana?.usd);
      if (Number.isFinite(p) && p > 0) return p;
    } catch (_) {
      // fallback to pool quote price later
    }
    return 145;
  }

  function getTargetPriceOnPool(poolObj, targetMint, fallbackUsd) {
    const attr = poolObj?.attributes || {};
    const relBase = extractMintFromRelId(poolObj?.relationships?.base_token?.data?.id);
    const relQuote = extractMintFromRelId(poolObj?.relationships?.quote_token?.data?.id);
    if (relQuote === targetMint) {
      const qp = Number(attr.quote_token_price_usd);
      if (Number.isFinite(qp) && qp > 0) return qp;
    }
    if (relBase === targetMint) {
      const bp = Number(attr.base_token_price_usd);
      if (Number.isFinite(bp) && bp > 0) return bp;
    }
    const bp = Number(attr.base_token_price_usd);
    return Number.isFinite(bp) && bp > 0 ? bp : Number(fallbackUsd) || 1;
  }

  async function fetchSolanaPoolsAndToken(mintB58, apiKey) {
    const gtPoolsUrl =
      "https://api.geckoterminal.com/api/v2/networks/solana/tokens/" +
      encodeURIComponent(mintB58) +
      "/pools?page=1";
    const gtTokenUrl =
      "https://api.geckoterminal.com/api/v2/networks/solana/tokens/" +
      encodeURIComponent(mintB58) +
      "?include=top_pools";

    let tokenAttrs = null;
    let rawPools = [];

    try {
      const poolsRes = await fetchJsonWithRetry(
        gtPoolsUrl,
        { headers: buildCgHeaders(apiKey, true) },
        240000
      );
      rawPools = Array.isArray(poolsRes?.data) ? poolsRes.data : [];
    } catch (_) {
      // fallback to token?include=top_pools if /pools?page=1 fails
    }

    const isKnownPreset = Object.values(PRESETS).some((p) => p.mint === mintB58);
    if (!rawPools.length || !isKnownPreset) {
      try {
        const tokRes = await fetchJsonWithRetry(
          gtTokenUrl,
          { headers: buildCgHeaders(apiKey, true) },
          240000
        );
        tokenAttrs = tokRes?.data?.attributes || null;
        if (!rawPools.length && Array.isArray(tokRes?.included)) {
          rawPools = tokRes.included.filter((x) => x.type === "pool");
        }
      } catch (_) {
        // optional metadata for custom SPL token
      }
    }

    const sortedPools = sortPoolsByActivity(rawPools);
    return { tokenAttrs, pools: sortedPools };
  }

  async function fetchOhlcvCandles({ poolAddress, cgId, days, apiKey }) {
    const d = Number(days) || 30;
    // 1. Prefer CoinGecko /coins/{id}/ohlc when cgId is available (fast, CORS=*, zero 429 collisions with pool fetch),
    // or GeckoTerminal Pool OHLCV when testing arbitrary long-tail SPL tokens without a CoinGecko coin ID!
    if (poolAddress && !cgId) {
      const tf = d <= 30 ? "hour?aggregate=4&limit=" + Math.min(180, d * 6) : "day?aggregate=1&limit=" + d;
      const gtOhlcvUrl =
        "https://api.geckoterminal.com/api/v2/networks/solana/pools/" +
        encodeURIComponent(poolAddress) +
        "/ohlcv/" +
        tf +
        "&currency=usd";
      const res = await fetchJsonWithRetry(
        gtOhlcvUrl,
        { headers: buildCgHeaders(apiKey, true) },
        240000
      );
      const list = res?.data?.attributes?.ohlcv_list || [];
      const candles = list
        .map((row) => ({
          ts: Number(row[0]) * 1000,
          open: Number(row[1]),
          high: Number(row[2]),
          low: Number(row[3]),
          close: Number(row[4]),
          volume: Number(row[5] || 0),
        }))
        .filter((c) => Number.isFinite(c.close) && c.close > 0)
        .sort((a, b) => a.ts - b.ts);
      if (candles.length >= 18) {
        return { candles, source: "CoinGecko Onchain / GeckoTerminal Pool OHLCV" };
      }
    }

    if (cgId) {
      try {
        const cgUrl =
          cgRestBase(apiKey) +
          "/coins/" +
          encodeURIComponent(cgId) +
          "/ohlc?vs_currency=usd&days=" +
          encodeURIComponent(String(d));
        const rows = await fetchJsonWithRetry(
          cgUrl,
          { headers: buildCgHeaders(apiKey, false) },
          240000
        );
        if (Array.isArray(rows) && rows.length >= 18) {
          const candles = rows
            .map((r) => ({
              ts: Number(r[0]),
              open: Number(r[1]),
              high: Number(r[2]),
              low: Number(r[3]),
              close: Number(r[4]),
              volume: 0,
            }))
            .filter((c) => Number.isFinite(c.close) && c.close > 0)
            .sort((a, b) => a.ts - b.ts);
          return { candles, source: "CoinGecko /coins/" + cgId + "/ohlc (" + candles.length + " bars)" };
        }
      } catch (_) {
        // Fall through to GeckoTerminal pool OHLCV
      }
    }

    if (poolAddress) {
      const tf = d <= 30 ? "hour?aggregate=4&limit=" + Math.min(180, d * 6) : "day?aggregate=1&limit=" + d;
      const gtOhlcvUrl =
        "https://api.geckoterminal.com/api/v2/networks/solana/pools/" +
        encodeURIComponent(poolAddress) +
        "/ohlcv/" +
        tf +
        "&currency=usd";
      const res = await fetchJsonWithRetry(
        gtOhlcvUrl,
        { headers: buildCgHeaders(apiKey, true) },
        240000
      );
      const list = res?.data?.attributes?.ohlcv_list || [];
      const candles = list
        .map((row) => ({
          ts: Number(row[0]) * 1000,
          open: Number(row[1]),
          high: Number(row[2]),
          low: Number(row[3]),
          close: Number(row[4]),
          volume: Number(row[5] || 0),
        }))
        .filter((c) => Number.isFinite(c.close) && c.close > 0)
        .sort((a, b) => a.ts - b.ts);
      if (candles.length >= 18) {
        return { candles, source: "CoinGecko Onchain Pool OHLCV (" + candles.length + " bars)" };
      }
    }

    throw new Error("Insufficient historical OHLCV candles returned for selected asset");
  }

  function extractMintFromRelId(relId) {
    const s = String(relId || "");
    return s.startsWith("solana_") ? s.slice("solana_".length) : s;
  }

  async function verifyOnChainPoolAndMint({
    rpcUrl,
    targetMint,
    poolObj,
    spotPriceUsd,
    solPriceUsd,
  }) {
    const t0 = performance.now();
    const poolAddress = poolObj?.attributes?.address || "";
    const relBase = extractMintFromRelId(poolObj?.relationships?.base_token?.data?.id);
    const relQuote = extractMintFromRelId(poolObj?.relationships?.quote_token?.data?.id);
    const otherMint = relBase === targetMint ? relQuote : relBase || USDC_MINT;

    const queryPubkeys = [targetMint, otherMint, poolAddress].filter(isValidSolanaPubkey);
    const [slot, multiRes, prioRes] = await Promise.all([
      solanaRpcCall(rpcUrl, "getSlot", []),
      solanaRpcCall(rpcUrl, "getMultipleAccounts", [queryPubkeys, { encoding: "jsonParsed" }]),
      poolAddress && isValidSolanaPubkey(poolAddress)
        ? solanaRpcCall(rpcUrl, "getRecentPrioritizationFees", [[poolAddress]]).catch(() => [])
        : Promise.resolve([]),
    ]);

    const latencyMs = Math.round(performance.now() - t0);
    const accts = multiRes?.value || [];
    const mintAcct = accts[0];
    const poolAcct = accts[2] || null;

    const mintParsed = mintAcct?.data?.parsed?.info || {};
    const decimals = Number(mintParsed.decimals ?? 6);
    const rawSupply = String(mintParsed.supply || "0");
    const uiSupply = Number(rawSupply) / Math.pow(10, decimals);
    const mintAuth = mintParsed.mintAuthority || null;
    const freezeAuth = mintParsed.freezeAuthority || null;

    const ownerProgram = poolAcct?.owner || "Unknown";
    const programMeta = DEX_PROGRAMS[ownerProgram] || {
      label: ownerProgram.slice(0, 8) + "… DEX Program",
      defaultFeeBps: 25,
      concentrated: false,
    };

    let baseVault = null;
    let quoteVault = null;
    if (poolAcct && Array.isArray(poolAcct.data) && poolAcct.data[0]) {
      const rawBytes = base64ToBytes(poolAcct.data[0]);
      const candidates = extractPoolVaultCandidates(
        ownerProgram,
        rawBytes,
        targetMint,
        otherMint
      );
      if (candidates.length > 0) {
        const vaultRes = await solanaRpcCall(rpcUrl, "getMultipleAccounts", [
          candidates,
          { encoding: "jsonParsed" },
        ]);
        const vList = vaultRes?.value || [];
        for (let i = 0; i < vList.length; i += 1) {
          const v = vList[i];
          const info = v?.data?.parsed?.info;
          if (!info || !info.tokenAmount) continue;
          const m = info.mint;
          const uiAmt = Number(info.tokenAmount.uiAmount ?? info.tokenAmount.uiAmountString ?? 0);
          if (m === targetMint && (!baseVault || uiAmt > baseVault.uiAmount)) {
            baseVault = { pubkey: candidates[i], mint: m, uiAmount: uiAmt };
          } else if (m === otherMint && (!quoteVault || uiAmt > quoteVault.uiAmount)) {
            quoteVault = { pubkey: candidates[i], mint: m, uiAmount: uiAmt };
          }
        }
      }
    }

    let otherPriceUsd = 1;
    if (otherMint === WSOL_MINT) otherPriceUsd = solPriceUsd;
    else if (otherMint === USDC_MINT || otherMint === USDT_MINT) otherPriceUsd = 1;
    else {
      const qPrice = Number(
        relBase === targetMint
          ? poolObj?.attributes?.quote_token_price_usd
          : poolObj?.attributes?.base_token_price_usd
      );
      if (Number.isFinite(qPrice) && qPrice > 0) otherPriceUsd = qPrice;
    }

    const reportedReserveUsd = Number(poolObj?.attributes?.reserve_in_usd || 0);
    let verifiedVaultTvlUsd = 0;
    if (baseVault || quoteVault) {
      verifiedVaultTvlUsd =
        (baseVault ? baseVault.uiAmount * spotPriceUsd : 0) +
        (quoteVault ? quoteVault.uiAmount * otherPriceUsd : 0);
    }
    const effectiveTvlUsd = verifiedVaultTvlUsd > 100 ? verifiedVaultTvlUsd : reportedReserveUsd;

    const fees = Array.isArray(prioRes)
      ? prioRes.map((x) => Number(x.prioritizationFee || 0)).sort((a, b) => a - b)
      : [];
    const p75MicroLamports = fees.length ? fees[Math.floor(fees.length * 0.75)] : 1000;

    return {
      slot,
      latencyMs,
      poolAddress,
      ownerProgram,
      programLabel: programMeta.label,
      concentrated: Boolean(programMeta.concentrated),
      dexFeeBps: parseFeeBpsFromPool(poolObj, ownerProgram),
      decimals,
      uiSupply,
      mintAuthority: mintAuth,
      freezeAuthority: freezeAuth,
      tokenProgramId: mintAcct?.owner || TOKEN_PROGRAM_ID,
      baseVault,
      quoteVault,
      otherMint,
      otherPriceUsd,
      verifiedVaultTvlUsd,
      reportedReserveUsd,
      effectiveTvlUsd,
      p75MicroLamports,
    };
  }

  async function inspectSolanaWallet({
    rpcUrl,
    walletB58,
    targetMint,
    targetTokenProgram,
    spotPriceUsd,
    solPriceUsd,
    annVolPct,
    poolFrictionParams,
  }) {
    if (!isValidSolanaPubkey(walletB58)) {
      throw new Error("Invalid Solana wallet address. Check base58 characters and 32-byte length.");
    }
    const usdcAta = await deriveAssociatedTokenAddress(walletB58, USDC_MINT, TOKEN_PROGRAM_ID);
    const targetAta = await deriveAssociatedTokenAddress(
      walletB58,
      targetMint,
      targetTokenProgram || TOKEN_PROGRAM_ID
    );

    const res = await solanaRpcCall(rpcUrl, "getMultipleAccounts", [
      [walletB58, usdcAta, targetAta],
      { encoding: "jsonParsed" },
    ]);
    const vals = res?.value || [];
    const solLamports = Number(vals[0]?.lamports || 0);
    const solUi = solLamports / 1e9;
    const usdcUi = Number(vals[1]?.data?.parsed?.info?.tokenAmount?.uiAmount || 0);
    const targetUi =
      targetMint === WSOL_MINT
        ? solUi
        : Number(vals[2]?.data?.parsed?.info?.tokenAmount?.uiAmount || 0);

    const liquidPortfolioUsd =
      solUi * solPriceUsd +
      usdcUi +
      (targetMint === WSOL_MINT ? 0 : targetUi * spotPriceUsd);

    const dailyVolFrac = Math.max(0.015, (Number(annVolPct || 60) / 100) / Math.sqrt(365));
    const stopDistanceFrac = Math.max(0.025, dailyVolFrac * 2);
    const riskBudgetUsd = Math.max(25, liquidPortfolioUsd * 0.02);
    const rawRecUsd = riskBudgetUsd / stopDistanceFrac;
    const poolDepthCapUsd = Math.max(500, Number(poolFrictionParams?.poolLiquidityUsd || 250000) * 0.08);
    const recommendedUsd = Math.max(
      100,
      Math.round(Math.min(250000, poolDepthCapUsd, Math.max(liquidPortfolioUsd * 0.25, 250), rawRecUsd))
    );

    const simFric = computeSwapFriction({
      ...poolFrictionParams,
      notionalUsd: recommendedUsd,
    });
    const simBuyFillUsd = spotPriceUsd * (1 + simFric.totalOneWayBps / 10000);

    return {
      wallet: walletB58,
      usdcAta,
      targetAta,
      solUi,
      usdcUi,
      targetUi,
      liquidPortfolioUsd,
      recommendedUsd,
      simBuyFillUsd,
      simOneWayBps: simFric.totalOneWayBps,
    };
  }

  /* ---------------- Formatting & Crisp Inline SVG Charts ---------------- */
  function fmtUsd(val, compact) {
    const n = Number(val) || 0;
    if (compact) {
      if (Math.abs(n) >= 1e9) return "$" + (n / 1e9).toFixed(2) + "B";
      if (Math.abs(n) >= 1e6) return "$" + (n / 1e6).toFixed(2) + "M";
      if (Math.abs(n) >= 1e3) return "$" + (n / 1e3).toFixed(1) + "K";
    }
    if (Math.abs(n) > 0 && Math.abs(n) < 0.01) return "$" + n.toFixed(6);
    if (Math.abs(n) > 0 && Math.abs(n) < 1) return "$" + n.toFixed(4);
    return (
      (n < 0 ? "-$" : "$") +
      Math.abs(n).toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    );
  }

  function fmtSignedPct(val) {
    const n = Number(val) || 0;
    return (n >= 0 ? "+" : "") + n.toFixed(2) + "%";
  }

  function shortPk(pk) {
    const s = String(pk || "");
    if (s.length <= 12) return s;
    return s.slice(0, 6) + "…" + s.slice(-4);
  }

  function renderEquitySvg(svgEl, bt) {
    if (!svgEl || !bt?.series) return;
    const W = 820;
    const H = 340;
    const padL = 66;
    const padR = 18;
    const topY = 16;
    const eqH = 198;
    const ddTop = 246;
    const ddH = 66;
    const plotW = W - padL - padR;

    const { ts, netEquity, grossEquity, buyHoldEquity, drawdownPct } = bt.series;
    const n = netEquity.length;
    const allEq = [...netEquity, ...grossEquity, ...buyHoldEquity];
    let minEq = Math.min(...allEq);
    let maxEq = Math.max(...allEq);
    if (maxEq - minEq < 1) {
      maxEq += 50;
      minEq = Math.max(0, minEq - 50);
    }
    const eqPad = (maxEq - minEq) * 0.08;
    minEq -= eqPad;
    maxEq += eqPad;

    const minDd = Math.min(-2, ...drawdownPct) * 1.1;

    const xAt = (i) => padL + (i / Math.max(1, n - 1)) * plotW;
    const yEq = (v) => topY + eqH - ((v - minEq) / (maxEq - minEq)) * eqH;
    const yDd = (v) => ddTop + (Math.abs(v) / Math.abs(minDd)) * ddH;

    const poly = (arr, yFn) =>
      arr.map((v, i) => xAt(i).toFixed(1) + "," + yFn(v).toFixed(1)).join(" ");

    const gridTicks = [0, 0.33, 0.67, 1].map((f) => {
      const val = minEq + f * (maxEq - minEq);
      const y = yEq(val).toFixed(1);
      return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="var(--color-rule)" stroke-width="1"/>
              <text x="${padL - 8}" y="${Number(y) + 4}" text-anchor="end" fill="var(--color-muted)" font-size="11" font-family="var(--font-outlier)">${fmtUsd(val, Math.abs(val) >= 10000)}</text>`;
    });

    const dateIdx = [0, Math.floor((n - 1) / 2), n - 1];
    const dateLabels = dateIdx.map((idx, k) => {
      const d = new Date(ts[idx]).toISOString().slice(5, 16).replace("T", " ");
      const anchor = k === 0 ? "start" : k === 2 ? "end" : "middle";
      return `<text x="${xAt(idx).toFixed(1)}" y="${H - 6}" text-anchor="${anchor}" fill="var(--color-muted)" font-size="11" font-family="var(--font-outlier)">${d} UTC</text>`;
    });

    const ddAreaPoints =
      `${xAt(0).toFixed(1)},${ddTop} ` +
      poly(drawdownPct, yDd) +
      ` ${xAt(n - 1).toFixed(1)},${ddTop}`;

    svgEl.innerHTML = `
      ${gridTicks.join("")}
      <polyline fill="none" stroke="var(--color-muted)" stroke-width="1.5" points="${poly(buyHoldEquity, yEq)}"/>
      <polyline fill="none" stroke="var(--color-glyph-3)" stroke-width="1.8" points="${poly(grossEquity, yEq)}"/>
      <polyline fill="none" stroke="var(--color-accent)" stroke-width="2.4" points="${poly(netEquity, yEq)}"/>
      <circle cx="${xAt(n - 1).toFixed(1)}" cy="${yEq(netEquity[n - 1]).toFixed(1)}" r="3.5" fill="var(--color-accent)"/>

      <line x1="${padL}" y1="${ddTop}" x2="${W - padR}" y2="${ddTop}" stroke="var(--color-rule-2)" stroke-width="1"/>
      <line x1="${padL}" y1="${ddTop + ddH}" x2="${W - padR}" y2="${ddTop + ddH}" stroke="var(--color-rule)" stroke-width="1"/>
      <text x="${padL - 8}" y="${ddTop + 4}" text-anchor="end" fill="var(--color-muted)" font-size="11" font-family="var(--font-outlier)">0.0%</text>
      <text x="${padL - 8}" y="${ddTop + ddH + 3}" text-anchor="end" fill="var(--color-muted)" font-size="11" font-family="var(--font-outlier)">${minDd.toFixed(1)}%</text>
      <polygon fill="var(--color-error-wash)" points="${ddAreaPoints}"/>
      <polyline fill="none" stroke="var(--color-error)" stroke-width="1.6" points="${poly(drawdownPct, yDd)}"/>
      ${dateLabels.join("")}
    `;
  }

  function renderSlippageSvg(svgEl, frictionCtx) {
    if (!svgEl) return;
    const sizes = [1000, 10000, 50000, 100000, 250000];
    const rows = sizes.map((sz) => ({
      size: sz,
      ...computeSwapFriction({ ...frictionCtx, notionalUsd: sz }),
    }));
    const maxBps = Math.max(50, ...rows.map((r) => r.totalOneWayBps));

    const W = 820;
    const labelW = 92;
    const rightTextW = 160;
    const barMaxW = W - labelW - rightTextW - 16;

    const barsHtml = rows
      .map((r, idx) => {
        const y = 10 + idx * 28;
        const wTotal = Math.max(4, (r.totalOneWayBps / maxBps) * barMaxW);
        const wFee = Math.min(wTotal, Math.max(2, (r.lpFeeBps / maxBps) * barMaxW));
        const isCurrent = Math.abs(r.size - frictionCtx.currentCapital) < 1;
        const barFill = isCurrent ? "var(--color-accent)" : "var(--color-glyph-3)";
        return `
          <text x="${labelW - 10}" y="${y + 14}" text-anchor="end" fill="var(--color-ink)" font-size="12" font-family="var(--font-outlier)">${fmtUsd(r.size, true)}</text>
          <rect x="${labelW}" y="${y + 2}" width="${wTotal.toFixed(1)}" height="16" rx="2" fill="${barFill}"/>
          <rect x="${labelW}" y="${y + 2}" width="${wFee.toFixed(1)}" height="16" rx="2" fill="var(--color-ink-2)"/>
          <text x="${(labelW + wTotal + 8).toFixed(1)}" y="${y + 14}" fill="var(--color-ink-2)" font-size="11.5" font-family="var(--font-outlier)">${r.totalOneWayBps.toFixed(1)} bps (${fmtUsd(r.oneWayCostUsd, false)})</text>
        `;
      })
      .join("");

    svgEl.innerHTML = barsHtml;
  }

  /* ---------------- Browser Application Controller ---------------- */
  const appState = {
    apiKey: "",
    rpcUrl: "https://solana-rpc.publicnode.com",
    mint: PRESETS.JUP.mint,
    cgId: PRESETS.JUP.cgId,
    symbol: PRESETS.JUP.symbol,
    strategy: "regime_hybrid",
    capital: 10000,
    days: 30,
    regimeFilter: true,
    pools: [],
    selectedPoolIndex: 0,
    solPriceUsd: 145,
    lastOnChain: null,
    lastBacktest: null,
    lastWallet: null,
    lastCandleSource: "",
  };

  function readUrlParams() {
    if (!globalScope.location) return;
    const p = new URLSearchParams(globalScope.location.search);
    const asset = (p.get("asset") || "").toUpperCase();
    if (PRESETS[asset]) {
      appState.mint = PRESETS[asset].mint;
      appState.cgId = PRESETS[asset].cgId;
      appState.symbol = PRESETS[asset].symbol;
    } else if (p.get("mint") && isValidSolanaPubkey(p.get("mint"))) {
      appState.mint = p.get("mint").trim();
      appState.cgId = "";
      appState.symbol = "SPL";
    }
    if (p.get("strategy")) appState.strategy = p.get("strategy");
    if (p.get("capital")) appState.capital = Math.max(50, Number(p.get("capital")) || 10000);
    if (p.get("days")) appState.days = Number(p.get("days")) || 30;
    if (p.get("regimeFilter") !== null) {
      appState.regimeFilter = p.get("regimeFilter") !== "0" && p.get("regimeFilter") !== "false";
    }
    if (p.get("poolIdx") !== null) {
      appState.selectedPoolIndex = Math.max(0, Number(p.get("poolIdx")) || 0);
    }
    return p.get("wallet") || "";
  }

  function syncUrlParams(walletAddr) {
    if (!globalScope.history?.replaceState) return;
    const p = new URLSearchParams();
    const matchedPreset = Object.entries(PRESETS).find(([, v]) => v.mint === appState.mint);
    if (matchedPreset) p.set("asset", matchedPreset[0]);
    else p.set("mint", appState.mint);
    p.set("strategy", appState.strategy);
    p.set("capital", String(appState.capital));
    p.set("days", String(appState.days));
    p.set("regimeFilter", appState.regimeFilter ? "1" : "0");
    if (appState.selectedPoolIndex > 0) p.set("poolIdx", String(appState.selectedPoolIndex));
    if (walletAddr) p.set("wallet", walletAddr);
    globalScope.history.replaceState(null, "", "?" + p.toString());
  }

  function buildAuditReceipt() {
    const pool = appState.pools[appState.selectedPoolIndex];
    const oc = appState.lastOnChain;
    const bt = appState.lastBacktest;
    return {
      tool: "SolPulse Regime & Liquidity Backtester",
      generatedAtUtc: new Date().toISOString(),
      asset: {
        symbol: appState.symbol,
        mint: appState.mint,
        coingeckoId: appState.cgId || null,
        candleSource: appState.lastCandleSource,
      },
      solanaOnChainVerification: oc
        ? {
            rpcEndpoint: appState.rpcUrl,
            mainnetSlot: oc.slot,
            rpcLatencyMs: oc.latencyMs,
            poolAddress: oc.poolAddress,
            dexProgramId: oc.ownerProgram,
            dexVenue: oc.programLabel,
            decodedBaseVault: oc.baseVault,
            decodedQuoteVault: oc.quoteVault,
            verifiedVaultTvlUsd: Number(oc.effectiveTvlUsd.toFixed(2)),
            mintDecimals: oc.decimals,
            mintUiSupply: Number(oc.uiSupply.toFixed(2)),
            mintAuthority: oc.mintAuthority,
            freezeAuthority: oc.freezeAuthority,
            p75PriorityFeeMicroLamports: oc.p75MicroLamports,
          }
        : null,
      strategyConfig: {
        ruleset: appState.strategy,
        orderCapitalUsd: appState.capital,
        lookbackDays: appState.days,
        blockHighVolChop: appState.regimeFilter,
        selectedPoolName: pool?.attributes?.name || null,
      },
      metrics: bt
        ? {
            netReturnPct: Number(bt.netReturnPct.toFixed(2)),
            grossPreFrictionReturnPct: Number(bt.grossReturnPct.toFixed(2)),
            buyAndHoldReturnPct: Number(bt.buyHoldReturnPct.toFixed(2)),
            finalNetEquityUsd: Number(bt.finalNetEquity.toFixed(2)),
            annualizedSharpe: Number(bt.sharpe.toFixed(2)),
            annualizedSortino: Number(bt.sortino.toFixed(2)),
            maxDrawdownPct: Number(bt.maxDrawdownPct.toFixed(2)),
            totalExecutionDragUsd: Number(bt.totalDragUsd.toFixed(2)),
            oneWaySwapFrictionBps: Number(bt.oneWayFrictionBps.toFixed(2)),
            currentRegime: bt.currentRegime,
            tradeCount: bt.tradeCount,
          }
        : null,
      walletPositionSizer: appState.lastWallet || null,
      trades: bt ? bt.trades : [],
    };
  }

  function initBrowserUi() {
    const doc = globalScope.document;
    if (!doc) return;
    const $ = (id) => doc.getElementById(id);
    if (!$("workbench-root")) return;

    const initialWallet = readUrlParams();

    // Sync controls to initial state
    $("mint-input").value = appState.mint;
    $("strategy-select").value = appState.strategy;
    $("capital-input").value = String(appState.capital);
    $("horizon-select").value = String(appState.days);
    $("regime-filter-toggle").checked = appState.regimeFilter;

    function updatePresetButtons() {
      doc.querySelectorAll("#preset-tray [data-preset]").forEach((btn) => {
        const key = btn.getAttribute("data-preset");
        const active = PRESETS[key] && PRESETS[key].mint === appState.mint;
        btn.setAttribute("aria-pressed", active ? "true" : "false");
      });
    }
    updatePresetButtons();

    // API drawer toggle
    $("toggle-api-btn").addEventListener("click", () => {
      const drawer = $("api-drawer");
      const open = drawer.hasAttribute("hidden");
      if (open) drawer.removeAttribute("hidden");
      else drawer.setAttribute("hidden", "");
      $("toggle-api-btn").setAttribute("aria-expanded", open ? "true" : "false");
    });

    $("save-api-btn").addEventListener("click", () => {
      appState.apiKey = $("cg-api-key").value.trim();
      const nextRpc = $("solana-rpc-url").value.trim();
      if (nextRpc) appState.rpcUrl = nextRpc;
      $("api-save-status").textContent = appState.apiKey
        ? "Key active in session memory."
        : "Using zero-key public endpoints.";
      executeFullRun();
    });

    // Preset asset tray
    doc.querySelectorAll("#preset-tray [data-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-preset");
        const preset = PRESETS[key];
        if (!preset) return;
        appState.mint = preset.mint;
        appState.cgId = preset.cgId;
        appState.symbol = preset.symbol;
        appState.selectedPoolIndex = 0;
        $("mint-input").value = preset.mint;
        $("mint-input").removeAttribute("aria-invalid");
        $("mint-help").removeAttribute("data-error");
        $("mint-help").textContent = preset.name + " (" + preset.symbol + ") selected.";
        updatePresetButtons();
        executeFullRun();
      });
    });

    async function executeFullRun() {
      const tStart = performance.now();
      const mintCandidate = $("mint-input").value.trim();
      if (!isValidSolanaPubkey(mintCandidate)) {
        $("mint-input").setAttribute("aria-invalid", "true");
        $("mint-help").setAttribute("data-error", "true");
        $("mint-help").textContent =
          "Enter a valid 32-byte base58 Solana SPL mint address.";
        $("mint-input").focus();
        return;
      }
      $("mint-input").removeAttribute("aria-invalid");
      $("mint-help").removeAttribute("data-error");

      appState.mint = mintCandidate;
      const matched = Object.values(PRESETS).find((p) => p.mint === mintCandidate);
      appState.cgId = matched ? matched.cgId : "";
      appState.symbol = matched ? matched.symbol : "SPL";
      appState.strategy = $("strategy-select").value;
      appState.capital = Math.max(50, Number($("capital-input").value) || 10000);
      appState.days = Number($("horizon-select").value) || 30;
      appState.regimeFilter = $("regime-filter-toggle").checked;
      updatePresetButtons();

      const root = $("workbench-root");
      const runBtn = $("run-btn");
      root.classList.add("is-busy");
      runBtn.disabled = true;
      runBtn.setAttribute("aria-busy", "true");
      $("error-banner").setAttribute("hidden", "");
      $("run-timing-label").textContent = "Fetching live feeds…";

      try {
        const [solPrice, poolData] = await Promise.all([
          fetchSolPriceUsd(appState.apiKey),
          fetchSolanaPoolsAndToken(appState.mint, appState.apiKey),
        ]);
        appState.solPriceUsd = solPrice;
        appState.pools = poolData.pools;

        if (poolData.tokenAttrs) {
          if (poolData.tokenAttrs.symbol) appState.symbol = poolData.tokenAttrs.symbol;
          if (!appState.cgId && poolData.tokenAttrs.coingecko_coin_id) {
            appState.cgId = poolData.tokenAttrs.coingecko_coin_id;
          }
        }

        if (!appState.pools.length) {
          throw new Error("No active Solana DEX pools found on CoinGecko Onchain for this mint.");
        }

        if (appState.selectedPoolIndex >= appState.pools.length) {
          appState.selectedPoolIndex = 0;
        }
        const activePool = appState.pools[appState.selectedPoolIndex];
        const spotUsd =
          Number(poolData.tokenAttrs?.price_usd) ||
          getTargetPriceOnPool(activePool, appState.mint, solPrice);

        const [candleBundle, onChain] = await Promise.all([
          fetchOhlcvCandles({
            poolAddress: activePool?.attributes?.address,
            cgId: appState.cgId,
            days: appState.days,
            apiKey: appState.apiKey,
          }),
          verifyOnChainPoolAndMint({
            rpcUrl: appState.rpcUrl,
            targetMint: appState.mint,
            poolObj: activePool,
            spotPriceUsd: spotUsd,
            solPriceUsd: solPrice,
          }),
        ]);

        appState.lastCandleSource = candleBundle.source;
        appState.lastOnChain = onChain;

        const bt = runStrategyBacktest({
          candles: candleBundle.candles,
          strategy: appState.strategy,
          initialCapital: appState.capital,
          regimeFilter: appState.regimeFilter,
          poolLiquidityUsd: onChain.effectiveTvlUsd,
          dexFeeBps: onChain.dexFeeBps,
          concentrated: onChain.concentrated,
          prioMicroLamports: onChain.p75MicroLamports,
          solPriceUsd: solPrice,
        });
        appState.lastBacktest = bt;

        renderAllPanels(spotUsd, Math.round(performance.now() - tStart));
        syncUrlParams($("wallet-input").value.trim());
      } catch (err) {
        $("error-banner").removeAttribute("hidden");
        $("error-title").textContent = "Live simulation encountered an error.";
        $("error-detail").textContent = String(err?.message || err);
        $("rpc-status").setAttribute("data-state", "error");
        $("rpc-slot-label").textContent = "Feed check needed";
      } finally {
        root.classList.remove("is-busy");
        runBtn.disabled = false;
        runBtn.removeAttribute("aria-busy");
      }
    }

    function renderAllPanels(spotUsd, elapsedMs) {
      const bt = appState.lastBacktest;
      const oc = appState.lastOnChain;
      const activePool = appState.pools[appState.selectedPoolIndex];

      // Topbar RPC status
      $("rpc-status").setAttribute("data-state", "ok");
      $("rpc-slot-label").innerHTML =
        `Solana Slot <code>${oc.slot.toLocaleString("en-US")}</code> (${oc.latencyMs} ms)`;

      $("candle-source-label").textContent = appState.lastCandleSource;
      $("run-timing-label").textContent = `Verified in ${elapsedMs} ms`;

      // 6 Headline Metrics
      $("m-net-return").textContent = fmtSignedPct(bt.netReturnPct);
      $("m-net-equity").textContent = `${fmtUsd(bt.finalNetEquity, false)} final equity`;
      $("m-gross-return").textContent = fmtSignedPct(bt.grossReturnPct);
      $("m-buy-hold").textContent = `vs. ${fmtSignedPct(bt.buyHoldReturnPct)} buy and hold`;
      $("m-sharpe").textContent = bt.sharpe.toFixed(2);
      $("m-sortino").textContent = `Sortino ${bt.sortino.toFixed(2)} (${bt.winRatePct.toFixed(0)}% win)`;
      $("m-max-dd").textContent = bt.maxDrawdownPct.toFixed(2) + "%";
      $("m-exposure").textContent = `${bt.exposurePct.toFixed(0)}% bars in market (${bt.tradeCount} trades)`;
      $("m-friction-usd").textContent = fmtUsd(bt.totalDragUsd, false);
      $("m-friction-bps").textContent = `${bt.oneWayFrictionBps.toFixed(1)} bps/swap (${bt.lpFeeBps} fee + ${bt.priceImpactBps.toFixed(1)} impact)`;
      $("m-regime").textContent = bt.currentRegime;
      $("m-vol-eff").textContent = `${bt.currentAnnVolPct.toFixed(0)}% ann. vol, ER ${bt.currentEfficiency.toFixed(2)}`;

      // Charts
      $("chart-meta-label").textContent =
        `${appState.symbol} spot ${fmtUsd(spotUsd, false)} across ${bt.barsCount} candles (${appState.lastCandleSource})`;
      renderEquitySvg($("equity-svg"), bt);

      // Regime distribution bar
      const totalBars = Math.max(1, bt.barsCount);
      const cTrend = bt.regimeCounts["Calm Trend"] || 0;
      const cBreak = bt.regimeCounts["Volatile Breakout"] || 0;
      const cRange = bt.regimeCounts["Mean-Reverting Range"] || 0;
      const cChop = bt.regimeCounts["High-Vol Chop"] || 0;
      $("regime-stack").innerHTML = `
        <div class="regime-seg--trend" style="flex:${Math.max(1, cTrend)}"></div>
        <div class="regime-seg--breakout" style="flex:${Math.max(1, cBreak)}"></div>
        <div class="regime-seg--range" style="flex:${Math.max(1, cRange)}"></div>
        <div class="regime-seg--chop" style="flex:${Math.max(1, cChop)}"></div>
      `;
      $("regime-labels").innerHTML = `
        <span>Calm Trend: ${((cTrend / totalBars) * 100).toFixed(0)}%</span>
        <span>Volatile Breakout: ${((cBreak / totalBars) * 100).toFixed(0)}%</span>
        <span>Mean-Reverting Range: ${((cRange / totalBars) * 100).toFixed(0)}%</span>
        <span>High-Vol Chop: ${((cChop / totalBars) * 100).toFixed(0)}%</span>
      `;

      renderSlippageSvg($("slippage-svg"), {
        poolLiquidityUsd: oc.effectiveTvlUsd,
        dexFeeBps: oc.dexFeeBps,
        concentrated: oc.concentrated,
        prioMicroLamports: oc.p75MicroLamports,
        solPriceUsd: appState.solPriceUsd,
        currentCapital: appState.capital,
      });

      // On-Chain Solana Pool & Mint Ledger
      $("vault-verify-badge").textContent =
        oc.verifiedVaultTvlUsd > 100 ? "Binary vaults verified on-chain" : "SPL mint verified via RPC";
      $("oc-venue").textContent = `${activePool?.attributes?.name || appState.symbol} (${oc.programLabel})`;
      $("oc-pool-addr").textContent = shortPk(oc.poolAddress);
      $("oc-pool-addr").title = oc.poolAddress;
      $("oc-program").textContent = shortPk(oc.ownerProgram);
      $("oc-program").title = oc.ownerProgram;
      $("oc-vault-base").textContent = oc.baseVault
        ? `${oc.baseVault.uiAmount.toLocaleString("en-US", { maximumFractionDigits: 2 })} ${appState.symbol} (${shortPk(oc.baseVault.pubkey)})`
        : "Concentrated / external vault";
      $("oc-vault-quote").textContent = oc.quoteVault
        ? `${oc.quoteVault.uiAmount.toLocaleString("en-US", { maximumFractionDigits: 2 })} quote (${shortPk(oc.quoteVault.pubkey)})`
        : "Reported pool reserve";
      $("oc-vault-tvl").textContent = fmtUsd(oc.effectiveTvlUsd, true);
      $("oc-mint-supply").textContent =
        appState.mint === WSOL_MINT
          ? `Native Wrapped SOL (${oc.decimals} dec)`
          : `${oc.uiSupply.toLocaleString("en-US", { maximumFractionDigits: 0 })} (${oc.decimals} dec)`;
      $("oc-authorities").textContent =
        `Mint: ${oc.mintAuthority ? "Active" : "Renounced"}, Freeze: ${oc.freezeAuthority ? "Active" : "None"}`;
      $("oc-prio-fee").textContent = `${oc.p75MicroLamports.toLocaleString("en-US")} microLamports (${fmtUsd(bt.solGasUsd, false)})`;
      $("oc-oneway-impact").textContent = `${bt.oneWayFrictionBps.toFixed(2)} bps on ${fmtUsd(appState.capital, true)}`;

      // Venues Table (sorted by 24h volume descending!)
      const venuesRows = appState.pools.slice(0, 6).map((p, idx) => {
        const attr = p.attributes || {};
        const dexName = String(p.relationships?.dex?.data?.id || "solana-dex");
        const vol24 = Number(attr.volume_usd?.h24 || 0);
        const resUsd = Number(attr.reserve_in_usd || 0);
        const tx24 = attr.transactions?.h24 || {};
        const buys = Number(tx24.buys || 0);
        const sells = Number(tx24.sells || 0);
        const pPrice = getTargetPriceOnPool(p, appState.mint, spotUsd);
        const estFee = parseFeeBpsFromPool(p, idx === appState.selectedPoolIndex ? oc.ownerProgram : null);
        const estFric = computeSwapFriction({
          notionalUsd: appState.capital,
          poolLiquidityUsd: resUsd,
          dexFeeBps: estFee,
          concentrated: dexName.includes("meteora") || dexName.includes("orca") || dexName.includes("clmm"),
          prioMicroLamports: oc.p75MicroLamports,
          solPriceUsd: appState.solPriceUsd,
        });
        const selClass = idx === appState.selectedPoolIndex ? "is-selected" : "";
        return `
          <tr data-selectable="true" data-pool-idx="${idx}" tabindex="0" class="${selClass}" aria-selected="${idx === appState.selectedPoolIndex}">
            <td><strong>${attr.name || appState.symbol}</strong> <span class="panel-head__meta">${dexName}</span></td>
            <td class="mono" title="${attr.address || ""}">${shortPk(attr.address)}</td>
            <td class="num">${fmtUsd(pPrice, false)}</td>
            <td class="num">${fmtUsd(vol24, true)}</td>
            <td class="num">${fmtUsd(resUsd, true)}</td>
            <td class="num">${buys.toLocaleString("en-US")} / ${sells.toLocaleString("en-US")}</td>
            <td class="num">${estFric.totalOneWayBps.toFixed(1)} bps</td>
            <td class="num">${formatPoolAge(attr.pool_created_at)}</td>
          </tr>
        `;
      });
      $("venues-tbody").innerHTML = venuesRows.join("");

      doc.querySelectorAll("#venues-tbody tr[data-pool-idx]").forEach((row) => {
        const pick = () => {
          appState.selectedPoolIndex = Number(row.getAttribute("data-pool-idx")) || 0;
          executeFullRun();
        };
        row.addEventListener("click", pick);
        row.addEventListener("keydown", (ev) => {
          if (ev.key === "Enter" || ev.key === " ") {
            ev.preventDefault();
            pick();
          }
        });
      });

      // Trades Table
      if (!bt.trades.length) {
        $("trades-tbody").innerHTML = `
          <tr>
            <td colspan="5">Zero completed trades in this window (Stress Regime Gate held 100% USDC cash or entry threshold was not crossed). Toggle strategy or horizon to compare.</td>
          </tr>
        `;
      } else {
        $("trades-tbody").innerHTML = bt.trades
          .slice(-10)
          .reverse()
          .map(
            (t) => `
            <tr>
              <td class="mono">${t.entryTime.slice(5, 16).replace("T", " ")} to ${t.exitTime.slice(5, 16).replace("T", " ")}</td>
              <td>${t.regime}</td>
              <td class="num mono">${fmtUsd(t.netEntry, false)} / ${fmtUsd(t.netExit, false)}</td>
              <td class="num mono">${t.roundTripBps.toFixed(1)} bps (${fmtUsd(t.frictionUsd, false)})</td>
              <td class="num mono">${fmtUsd(t.netPnlUsd, false)} (${fmtSignedPct(t.netReturnPct)})</td>
            </tr>
          `
          )
          .join("");
      }

      $("receipt-json").textContent = JSON.stringify(buildAuditReceipt(), null, 2);
    }

    // Form submit & interactive triggers
    $("backtest-form").addEventListener("submit", (e) => {
      e.preventDefault();
      executeFullRun();
    });
    $("strategy-select").addEventListener("change", executeFullRun);
    $("horizon-select").addEventListener("change", executeFullRun);
    $("regime-filter-toggle").addEventListener("change", executeFullRun);
    $("retry-btn").addEventListener("click", executeFullRun);

    // Wallet Sizer & Paper Swap
    async function runWalletInspection(addr) {
      const wInput = $("wallet-input");
      const wHelp = $("wallet-help");
      const clean = String(addr || wInput.value || "").trim();
      if (!isValidSolanaPubkey(clean)) {
        wInput.setAttribute("aria-invalid", "true");
        wHelp.setAttribute("data-error", "true");
        wHelp.textContent = "Invalid Solana address. Enter a 32-byte base58 Mainnet wallet.";
        wInput.focus();
        return;
      }
      wInput.value = clean;
      wInput.removeAttribute("aria-invalid");
      wHelp.removeAttribute("data-error");
      wHelp.textContent = "Deriving SPL Associated Token Accounts and querying Mainnet…";
      $("inspect-wallet-btn").disabled = true;

      try {
        const oc = appState.lastOnChain;
        const bt = appState.lastBacktest;
        const spotUsd = getTargetPriceOnPool(
          appState.pools[appState.selectedPoolIndex],
          appState.mint,
          appState.solPriceUsd
        );

        const wRes = await inspectSolanaWallet({
          rpcUrl: appState.rpcUrl,
          walletB58: clean,
          targetMint: appState.mint,
          targetTokenProgram: oc?.tokenProgramId || TOKEN_PROGRAM_ID,
          spotPriceUsd: spotUsd,
          solPriceUsd: appState.solPriceUsd,
          annVolPct: bt?.currentAnnVolPct || 65,
          poolFrictionParams: {
            poolLiquidityUsd: oc?.effectiveTvlUsd || 250000,
            dexFeeBps: oc?.dexFeeBps || 25,
            concentrated: Boolean(oc?.concentrated),
            prioMicroLamports: oc?.p75MicroLamports || 1000,
            solPriceUsd: appState.solPriceUsd,
          },
        });
        appState.lastWallet = wRes;

        $("w-sol").textContent = `${wRes.solUi.toLocaleString("en-US", { maximumFractionDigits: 4 })} SOL (${fmtUsd(wRes.solUi * appState.solPriceUsd, false)})`;
        $("w-usdc").textContent = `${wRes.usdcUi.toLocaleString("en-US", { maximumFractionDigits: 2 })} USDC (${shortPk(wRes.usdcAta)})`;
        $("w-token").textContent = `${wRes.targetUi.toLocaleString("en-US", { maximumFractionDigits: 4 })} ${appState.symbol} (${shortPk(wRes.targetAta)})`;
        $("w-rec-size").textContent = `${fmtUsd(wRes.recommendedUsd, false)} (from ${fmtUsd(wRes.liquidPortfolioUsd, true)} liquid)`;
        $("w-sim-fill").textContent = `${fmtUsd(wRes.simBuyFillUsd, false)} (${wRes.simOneWayBps.toFixed(1)} bps slip+fee)`;

        const applyBtn = $("apply-size-btn");
        applyBtn.disabled = false;
        wHelp.textContent = "Verified live Mainnet balances via derived Associated Token Accounts.";
        $("receipt-json").textContent = JSON.stringify(buildAuditReceipt(), null, 2);
        syncUrlParams(clean);
      } catch (err) {
        wHelp.setAttribute("data-error", "true");
        wHelp.textContent = String(err?.message || err);
      } finally {
        $("inspect-wallet-btn").disabled = false;
      }
    }

    $("wallet-form").addEventListener("submit", (e) => {
      e.preventDefault();
      runWalletInspection($("wallet-input").value);
    });

    $("sample-whale-btn").addEventListener("click", () => {
      runWalletInspection(SAMPLE_TREASURY_WALLET);
    });

    $("apply-size-btn").addEventListener("click", () => {
      if (!appState.lastWallet) return;
      $("capital-input").value = String(appState.lastWallet.recommendedUsd);
      executeFullRun();
    });

    $("connect-wallet-btn").addEventListener("click", async () => {
      const provider = globalScope.solana || globalScope.phantom?.solana || globalScope.solflare;
      if (!provider || typeof provider.connect !== "function") {
        $("wallet-help").textContent =
          "No injected Solana wallet extension detected in this browser. Paste any Mainnet address or load the treasury sample.";
        return;
      }
      try {
        const resp = await provider.connect();
        const pk = resp?.publicKey?.toString() || provider.publicKey?.toString();
        if (pk) runWalletInspection(pk);
      } catch (err) {
        $("wallet-help").setAttribute("data-error", "true");
        $("wallet-help").textContent = "Wallet connection cancelled.";
      }
    });

    // Export & Copy Receipt controls
    $("copy-json-btn").addEventListener("click", async () => {
      const txt = JSON.stringify(buildAuditReceipt(), null, 2);
      try {
        await globalScope.navigator.clipboard.writeText(txt);
        $("trade-log-meta").textContent = "JSON simulation receipt copied to clipboard.";
      } catch (_) {
        $("trade-log-meta").textContent = "Select text in the inspector panel to copy.";
      }
    });

    $("export-json-btn").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(buildAuditReceipt(), null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = doc.createElement("a");
      a.href = url;
      a.download = `solpulse-${appState.symbol.toLowerCase()}-${appState.strategy}-audit.json`;
      a.click();
      URL.revokeObjectURL(url);
    });

    $("export-csv-btn").addEventListener("click", () => {
      const trades = appState.lastBacktest?.trades || [];
      const header =
        "entry_utc,exit_utc,regime,gross_entry_usd,net_entry_usd,gross_exit_usd,net_exit_usd,roundtrip_bps,friction_usd,net_pnl_usd,net_return_pct";
      const lines = trades.map((t) =>
        [
          t.entryTime,
          t.exitTime,
          `"${t.regime}"`,
          t.grossEntry,
          t.netEntry,
          t.grossExit,
          t.netExit,
          t.roundTripBps,
          t.frictionUsd,
          t.netPnlUsd,
          t.netReturnPct,
        ].join(",")
      );
      const blob = new Blob([[header, ...lines].join("\n")], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = doc.createElement("a");
      a.href = url;
      a.download = `solpulse-${appState.symbol.toLowerCase()}-trades.csv`;
      a.click();
      URL.revokeObjectURL(url);
    });

    executeFullRun().then(() => {
      if (initialWallet) {
        runWalletInspection(initialWallet);
      }
    });
  }

  if (globalScope.document) {
    if (globalScope.document.readyState === "loading") {
      globalScope.document.addEventListener("DOMContentLoaded", initBrowserUi);
    } else {
      initBrowserUi();
    }
  }

  const SolPulseEngine = {
    PRESETS,
    DEX_PROGRAMS,
    TOKEN_PROGRAM_ID,
    USDC_MINT,
    WSOL_MINT,
    b58decode,
    b58encode,
    isValidSolanaPubkey,
    isOnEd25519Curve,
    deriveAssociatedTokenAddress,
    extractPoolVaultCandidates,
    sortPoolsByActivity,
    formatPoolAge,
    parseFeeBpsFromPool,
    getTargetPriceOnPool,
    computeSwapFriction,
    classifyRegimes,
    runStrategyBacktest,
  };

  globalScope.SolPulseEngine = SolPulseEngine;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = SolPulseEngine;
  }
})(typeof window !== "undefined" ? window : globalThis);
