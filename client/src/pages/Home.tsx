// Style reminder: Arc Current — asymmetric workbench, precise rails, paper receipt details, cobalt action color, orange testnet safety signal.
import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  Check,
  ChevronRight,
  CircleAlert,
  Copy,
  ExternalLink,
  Fingerprint,
  Fuel,
  Link2,
  Loader2,
  Network,
  Send,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";

declare global {
  interface Window {
    ethereum?: {
      request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
      on?: (event: string, handler: (...args: unknown[]) => void) => void;
      removeListener?: (event: string, handler: (...args: unknown[]) => void) => void;
    };
  }
}

const ARC_CHAIN_ID = "0x4cef52";
const ARC_RPC = "https://rpc.testnet.arc.io";
const ARC_EXPLORER = "https://testnet.arcscan.app";
const USDC_ADDRESS = "0x3600000000000000000000000000000000000000";
const ARC_LOGO = "/manus-storage/arc-receipt-mark_5fc1f9e7.png";
const HERO_IMAGE = "/manus-storage/arc-current-hero_3e744405.png";
const FLOW_TEXTURE = "/manus-storage/arc-flow-texture_34f01e43.png";
const ARC_API = "https://testnet.arcscan.app/api";

type HistoryItem = {
  hash: string;
  timeStamp?: string;
  from: string;
  to: string;
  value: string;
  tokenSymbol?: string;
  tokenDecimal?: string;
  isError?: string;
  txreceipt_status?: string;
  blockNumber?: string;
};

function shortAddress(value: string) {
  return `${value.slice(0, 6)}…${value.slice(-4)}`;
}

function toWordAddress(value: string) {
  return value.toLowerCase().replace("0x", "").padStart(64, "0");
}

function toWordAmount(value: string) {
  const [whole, fraction = ""] = value.trim().split(".");
  const normalized = `${fraction.slice(0, 6).padEnd(6, "0")}`;
  const amount = BigInt(`${whole || "0"}${normalized}`);
  return amount.toString(16).padStart(64, "0");
}

function formatHistoryAmount(item: HistoryItem) {
  const decimals = Number(item.tokenDecimal || 6);
  const value = Number(item.value || 0) / 10 ** decimals;
  return `${value.toLocaleString(undefined, { maximumFractionDigits: 6 })} ${item.tokenSymbol || "USDC"}`;
}

function formatHistoryTime(value?: string) {
  if (!value) return "Pending timestamp";
  return new Date(Number(value) * 1000).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

function AppLogo({ small = false }: { small?: boolean }) {
  return (
    <img
      src={ARC_LOGO}
      alt="Arc Testnet Receipt"
      className={small ? "h-8 w-8" : "h-11 w-11"}
    />
  );
}

export default function Home() {
  const [address, setAddress] = useState("");
  const [recipient, setRecipient] = useState("");
  const [amount, setAmount] = useState("1");
  const [txHash, setTxHash] = useState("");
  const [status, setStatus] = useState<"idle" | "connecting" | "sending" | "success" | "error">("idle");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");

  const connected = Boolean(address);
  const statusLabel = useMemo(() => {
    if (status === "connecting") return "Connecting wallet";
    if (status === "sending") return "Waiting for signature";
    if (status === "success") return "Receipt verified";
    if (status === "error") return "Action needs attention";
    return "Ready for a testnet proof";
  }, [status]);

  async function loadHistory(walletAddress: string) {
    try {
      setHistoryLoading(true);
      setHistoryError("");
      const response = await fetch(`${ARC_API}?module=account&action=tokentx&address=${walletAddress}&contractaddress=${USDC_ADDRESS}&page=1&offset=12&sort=desc`);
      if (!response.ok) throw new Error("Arcscan history request failed.");
      const payload = (await response.json()) as { status: string; result: HistoryItem[] | string };
      if (payload.status !== "1" && !Array.isArray(payload.result)) throw new Error(typeof payload.result === "string" ? payload.result : "No history response.");
      setHistory(Array.isArray(payload.result) ? payload.result : []);
    } catch (err) {
      setHistoryError(err instanceof Error ? err.message : "Could not load transaction history.");
    } finally {
      setHistoryLoading(false);
    }
  }

  useEffect(() => {
    if (address) void loadHistory(address);
    else setHistory([]);
  }, [address]);

  async function connectWallet() {
    if (!window.ethereum) {
      setError("No browser wallet detected. Install MetaMask or Rabby, then try again.");
      setStatus("error");
      toast.error("Browser wallet not detected");
      return;
    }
    try {
      setStatus("connecting");
      setError("");
      await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: ARC_CHAIN_ID }] });
    } catch (switchError) {
      try {
        await window.ethereum.request({
          method: "wallet_addEthereumChain",
          params: [{
            chainId: ARC_CHAIN_ID,
            chainName: "Arc Testnet",
            nativeCurrency: { name: "USDC", symbol: "USDC", decimals: 18 },
            rpcUrls: [ARC_RPC],
            blockExplorerUrls: [ARC_EXPLORER],
          }],
        });
      } catch {
        throw switchError;
      }
    }
    const accounts = (await window.ethereum.request({ method: "eth_requestAccounts" })) as string[];
    setAddress(accounts[0] || "");
    setStatus("idle");
    toast.success("Connected to Arc Testnet");
  }

  async function sendReceipt() {
    if (!window.ethereum) {
      setError("Connect a browser wallet first.");
      setStatus("error");
      return;
    }
    if (!/^0x[a-fA-F0-9]{40}$/.test(recipient)) {
      setError("Enter a valid 0x recipient address.");
      setStatus("error");
      return;
    }
    if (!amount || Number(amount) <= 0) {
      setError("Enter a testnet USDC amount greater than zero.");
      setStatus("error");
      return;
    }
    try {
      setStatus("sending");
      setError("");
      const data = `0xa9059cbb${toWordAddress(recipient)}${toWordAmount(amount)}`;
      const hash = (await window.ethereum.request({
        method: "eth_sendTransaction",
        params: [{ from: address, to: USDC_ADDRESS, data }],
      })) as string;
      setTxHash(hash);
      setStatus("success");
      toast.success("Transaction submitted to Arc Testnet");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Transaction was rejected or failed.";
      setError(message.length > 140 ? `${message.slice(0, 140)}…` : message);
      setStatus("error");
      toast.error("Transaction not completed");
    }
  }

  async function copyHash() {
    if (!txHash) return;
    await navigator.clipboard.writeText(txHash);
    setCopied(true);
    toast.success("Transaction hash copied");
    window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <main className="min-h-screen bg-[#f4f1ea] text-[#14213d]">
      <div className="pointer-events-none fixed inset-0 bg-[url('/manus-storage/arc-flow-texture_34f01e43.png')] bg-[length:420px_420px] opacity-[0.045]" />
      <header className="relative z-10 border-b border-[#14213d]/10 bg-[#f4f1ea]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between px-5 py-4 lg:px-12">
          <a href="#top" className="flex items-center gap-3" aria-label="Arc Testnet Receipt home">
            <AppLogo small />
            <div>
              <div className="font-display text-lg leading-none tracking-[-0.03em]">Arc Testnet Receipt</div>
              <div className="mt-1 font-mono text-[9px] uppercase tracking-[0.2em] text-[#14213d]/50">A proof-of-flow workbench</div>
            </div>
          </a>
          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 border-r border-[#14213d]/10 pr-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#14213d]/55 sm:flex">
              <span className="h-2 w-2 rounded-full bg-[#d56a31] shadow-[0_0_0_4px_rgba(213,106,49,0.12)]" />
              Testnet only
            </div>
            {connected ? (
              <button className="rounded-full border border-[#2457d6]/25 bg-[#2457d6]/8 px-4 py-2 font-mono text-xs text-[#2457d6] transition hover:bg-[#2457d6]/15" onClick={() => toast.message(address)}>
                {shortAddress(address)}
              </button>
            ) : (
              <button className="rounded-full bg-[#14213d] px-4 py-2.5 text-xs font-bold text-[#f4f1ea] transition hover:-translate-y-0.5 hover:bg-[#2457d6]" onClick={connectWallet}>
                Connect wallet
              </button>
            )}
          </div>
        </div>
      </header>

      <section id="top" className="relative mx-auto grid max-w-[1440px] grid-cols-1 gap-12 px-5 pb-16 pt-12 lg:grid-cols-[0.86fr_1.14fr] lg:gap-20 lg:px-12 lg:pb-24 lg:pt-20">
        <div className="relative z-10 flex flex-col justify-between">
          <div>
            <div className="mb-7 flex items-center gap-3 font-mono text-[10px] font-semibold uppercase tracking-[0.24em] text-[#2457d6]"><span className="h-px w-9 bg-[#2457d6]" /> Arc network / 01</div>
            <h1 className="max-w-[590px] font-display text-[clamp(3.4rem,6.4vw,6.65rem)] leading-[0.88] tracking-[-0.07em]">Send once.<br /><span className="text-[#2457d6]">Leave a receipt.</span></h1>
            <p className="mt-8 max-w-[490px] text-[17px] leading-8 text-[#14213d]/65">A small, transparent workbench for sending testnet USDC on Arc and turning a wallet action into a verifiable public record.</p>
          </div>
          <div className="mt-14 max-w-[500px] border-t border-[#14213d]/15 pt-5">
            <div className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.13em] text-[#14213d]/60"><ShieldCheck className="h-4 w-4 text-[#2457d6]" /> No private keys stored</div>
            <p className="mt-3 text-sm leading-6 text-[#14213d]/55">This app never asks for a seed phrase. Your wallet signs every action in its own extension.</p>
          </div>
        </div>
        <div className="relative min-h-[440px] overflow-hidden rounded-[2rem] border border-[#14213d]/12 bg-[#e4dfd5] shadow-[0_28px_80px_rgba(20,33,61,0.14)] lg:min-h-[570px]">
          <img src={HERO_IMAGE} alt="Abstract Arc transaction rail" className="absolute inset-0 h-full w-full object-cover opacity-90 mix-blend-multiply" />
          <div className="absolute inset-0 bg-gradient-to-br from-[#f4f1ea]/15 via-transparent to-[#14213d]/25" />
          <div className="absolute left-6 top-6 flex items-center gap-2 rounded-full border border-[#14213d]/15 bg-[#f4f1ea]/80 px-3 py-2 font-mono text-[10px] uppercase tracking-[0.16em] backdrop-blur-md"><span className="h-2 w-2 rounded-full bg-[#d56a31]" /> Testnet / 5042002</div>
          <div className="absolute bottom-6 left-6 right-6 flex items-end justify-between gap-5">
            <div className="max-w-[260px] rounded-2xl border border-white/30 bg-[#14213d]/80 p-4 text-[#f4f1ea] backdrop-blur-lg"><div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#b9c7f5]">Current signal</div><div className="mt-2 font-display text-2xl leading-none">Ready to prove</div><div className="mt-2 text-xs leading-5 text-white/65">Arc Testnet uses USDC for gas and test transactions.</div></div>
            <div className="hidden h-24 w-24 rounded-full border border-white/50 bg-[#2457d6]/85 p-3 text-center text-[9px] font-bold uppercase tracking-[0.16em] text-white shadow-xl sm:flex sm:flex-col sm:items-center sm:justify-center sm:rotate-[-10deg]"><span>Arc</span><span>Testnet</span><span>Verified</span></div>
          </div>
        </div>
      </section>

      <section className="relative z-10 border-y border-[#14213d]/10 bg-[#e9e5dc]">
        <div className="relative mx-auto grid max-w-[1440px] grid-cols-1 lg:grid-cols-[0.8fr_1.2fr]"><div className="pointer-events-none absolute left-[31%] right-[5%] top-[58%] hidden h-px bg-[#2457d6]/35 lg:block"><span className="absolute -left-1 -top-1 h-2 w-2 rounded-full bg-[#2457d6]" /><span className="absolute left-1/2 -top-1 h-2 w-2 rounded-full bg-[#2457d6]" /><span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-[#2457d6]" /></div>
          <div className="border-b border-[#14213d]/10 px-5 py-10 lg:border-b-0 lg:border-r lg:px-12 lg:py-14"><div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#14213d]/45">01 / How it works</div><h2 className="mt-4 max-w-[340px] font-display text-4xl leading-[0.95] tracking-[-0.05em]">A clean path from wallet to proof.</h2><p className="mt-5 max-w-[350px] text-sm leading-6 text-[#14213d]/60">One explicit action at each stage. Nothing hidden behind a backend.</p></div>
          <div className="grid grid-cols-1 divide-y divide-[#14213d]/10 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            {[{n:"01",icon:Wallet,title:"Connect",text:"Switch to Arc Testnet in your wallet."},{n:"02",icon:Send,title:"Send",text:"Sign a small USDC test transaction."},{n:"03",icon:Fingerprint,title:"Verify",text:"Open the receipt on Arcscan."}].map((step) => { const Icon = step.icon; return <div key={step.n} className="p-7 lg:p-9"><div className="flex items-center justify-between"><span className="font-mono text-xs text-[#2457d6]">{step.n}</span><Icon className="h-5 w-5 text-[#2457d6]" /></div><h3 className="mt-12 font-display text-2xl tracking-[-0.04em]">{step.title}</h3><p className="mt-3 text-sm leading-6 text-[#14213d]/60">{step.text}</p></div> })}
          </div>
        </div>
      </section>

      <section id="send" className="relative mx-auto grid max-w-[1440px] grid-cols-1 gap-10 px-5 py-16 lg:grid-cols-[0.72fr_1.28fr] lg:gap-20 lg:px-12 lg:py-24">
        <div><div className="flex items-center gap-3 font-mono text-[10px] font-semibold uppercase tracking-[0.24em] text-[#2457d6]"><span className="h-px w-9 bg-[#2457d6]" /> Workbench</div><h2 className="mt-6 max-w-[420px] font-display text-5xl leading-[0.92] tracking-[-0.06em]">Make a real testnet receipt.</h2><p className="mt-6 max-w-[390px] text-[15px] leading-7 text-[#14213d]/60">Use testnet USDC only. The network is for experimentation, and the token has no real-world value.</p><div className="mt-10 flex flex-wrap gap-3"><a href="https://faucet.circle.com/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full border border-[#14213d]/15 px-4 py-2.5 text-xs font-bold transition hover:border-[#2457d6] hover:text-[#2457d6]">Get testnet USDC <ExternalLink className="h-3.5 w-3.5" /></a><a href="https://docs.arc.io/arc/references/connect-to-arc" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full border border-[#14213d]/15 px-4 py-2.5 text-xs font-bold transition hover:border-[#2457d6] hover:text-[#2457d6]">Network details <ExternalLink className="h-3.5 w-3.5" /></a></div></div>
        <div className="relative rounded-[0.45rem] border-2 border-[#14213d]/15 bg-[#faf8f3] p-4 shadow-[0_20px_60px_rgba(20,33,61,0.1)] sm:p-7 before:absolute before:-top-2 before:left-8 before:h-4 before:w-24 before:rotate-[-2deg] before:bg-[#d56a31]/20 before:content-['']">
          <div className="flex items-start justify-between gap-5 border-b border-[#14213d]/10 pb-5"><div><div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#2457d6]">Transaction composer</div><h3 className="mt-2 font-display text-3xl tracking-[-0.04em]">Send testnet USDC</h3></div><div className="rounded-xl bg-[#f4f1ea] p-3"><Fuel className="h-5 w-5 text-[#d56a31]" /></div></div>
          <div className="mt-7 grid gap-5">
            <div><label className="mb-2 block font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#14213d]/50">Recipient address</label><input value={recipient} onChange={(e) => setRecipient(e.target.value)} placeholder="0x…" spellCheck={false} className="w-full rounded-xl border border-[#14213d]/15 bg-[#f4f1ea]/70 px-4 py-3.5 font-mono text-sm outline-none transition placeholder:text-[#14213d]/25 focus:border-[#2457d6] focus:ring-4 focus:ring-[#2457d6]/10" /></div>
            <div><label className="mb-2 block font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#14213d]/50">Amount / USDC</label><div className="relative"><input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" className="w-full rounded-xl border border-[#14213d]/15 bg-[#f4f1ea]/70 px-4 py-3.5 pr-20 font-mono text-sm outline-none transition focus:border-[#2457d6] focus:ring-4 focus:ring-[#2457d6]/10" /><span className="absolute right-4 top-1/2 -translate-y-1/2 font-mono text-xs font-semibold text-[#14213d]/50">USDC</span></div></div>
            {error && <div className="flex gap-3 rounded-xl border border-[#d56a31]/25 bg-[#d56a31]/8 p-4 text-sm leading-6 text-[#8b3b18]"><CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />{error}</div>}
            {!connected ? <button onClick={connectWallet} disabled={status === "connecting"} className="flex items-center justify-center gap-2 rounded-xl bg-[#14213d] px-5 py-4 text-sm font-bold text-[#f4f1ea] transition hover:-translate-y-0.5 hover:bg-[#2457d6] disabled:cursor-wait disabled:opacity-70">{status === "connecting" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wallet className="h-4 w-4" />} Connect wallet to continue</button> : <button onClick={sendReceipt} disabled={status === "sending"} className="flex items-center justify-center gap-2 rounded-xl bg-[#2457d6] px-5 py-4 text-sm font-bold text-white transition hover:-translate-y-0.5 hover:bg-[#1a43ab] disabled:cursor-wait disabled:opacity-70">{status === "sending" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} {status === "sending" ? "Waiting for wallet…" : "Send & create receipt"}</button>}
            <div className="flex items-center gap-2 text-xs text-[#14213d]/45"><Network className="h-3.5 w-3.5" /> Arc Testnet · Chain ID 5042002 <span className="ml-auto font-mono">USDC gas</span></div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] px-5 pb-16 lg:px-12 lg:pb-24"><div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <div className={`relative overflow-hidden rounded-[1.8rem] border p-7 sm:p-10 ${status === "success" ? "border-[#2457d6]/30 bg-[#e8eefc]" : "border-[#14213d]/10 bg-[#14213d] text-[#f4f1ea]"}`}>
          {status === "success" ? <><div className="absolute right-7 top-7 rounded-full bg-[#2457d6] p-2 text-white"><Check className="h-4 w-4" /></div><div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#2457d6]">Receipt / confirmed submission</div><h3 className="mt-6 max-w-[520px] font-display text-4xl leading-[0.95] tracking-[-0.05em]">Your proof is on its way.</h3><p className="mt-5 max-w-[560px] text-sm leading-6 text-[#14213d]/65">The wallet submitted this transaction to Arc Testnet. Wait for confirmation, then inspect the public record on Arcscan.</p><div className="mt-8 flex flex-wrap gap-3"><button onClick={copyHash} className="inline-flex items-center gap-2 rounded-full bg-[#14213d] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#2457d6]">{copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} {copied ? "Copied" : "Copy hash"}</button><a href={`${ARC_EXPLORER}/tx/${txHash}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full border border-[#14213d]/15 px-4 py-2.5 text-xs font-bold transition hover:border-[#2457d6] hover:text-[#2457d6]">Open Arcscan <ArrowUpRight className="h-3.5 w-3.5" /></a></div><div className="mt-8 border-t border-[#14213d]/10 pt-4 font-mono text-[11px] text-[#14213d]/55 break-all">{txHash}</div></> : <><div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-[#b9c7f5]"><Sparkles className="h-3.5 w-3.5" /> What you will prove</div><h3 className="mt-6 max-w-[500px] font-display text-4xl leading-[0.95] tracking-[-0.05em]">Test value, real proof.</h3><p className="mt-5 max-w-[520px] text-sm leading-6 text-white/60">A testnet transaction is not real money. It is a clean way to learn how wallet signing, network fees, and public verification fit together.</p><div className="mt-8 flex items-center gap-3 text-xs font-semibold text-white/70"><Link2 className="h-4 w-4 text-[#b9c7f5]" /> Public by design · signed by you</div></>}
        </div>
        <div className="relative overflow-hidden rounded-[1.8rem] border border-[#14213d]/10 bg-[#e4dfd5] p-7 sm:p-10"><img src={FLOW_TEXTURE} alt="Subtle transaction flow texture" className="absolute inset-0 h-full w-full object-cover opacity-25 mix-blend-multiply" /><div className="relative"><div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#14213d]/45">Network card</div><div className="mt-8 flex items-center gap-4"><div className="rounded-2xl bg-[#2457d6] p-3 text-white"><Network className="h-5 w-5" /></div><div><div className="font-display text-2xl tracking-[-0.04em]">Arc Testnet</div><div className="mt-1 font-mono text-[11px] text-[#14213d]/55">5042002 · USDC native gas</div></div></div><div className="mt-9 grid grid-cols-2 gap-3"><div className="rounded-xl border border-[#14213d]/10 bg-[#f4f1ea]/70 p-4"><div className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#14213d]/45">RPC</div><div className="mt-2 break-all font-mono text-xs text-[#14213d]/75">rpc.testnet.arc.io</div></div><div className="rounded-xl border border-[#14213d]/10 bg-[#f4f1ea]/70 p-4"><div className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#14213d]/45">Explorer</div><div className="mt-2 font-mono text-xs text-[#14213d]/75">Arcscan</div></div></div></div></div>
      </div></section>
      <section id="history" className="border-t border-[#14213d]/10 bg-[#e9e5dc]">
        <div className="mx-auto max-w-[1440px] px-5 py-16 lg:px-12 lg:py-24">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <div><div className="flex items-center gap-3 font-mono text-[10px] font-semibold uppercase tracking-[0.24em] text-[#2457d6]"><span className="h-px w-9 bg-[#2457d6]" /> History / public record</div><h2 className="mt-5 font-display text-5xl leading-[0.92] tracking-[-0.06em]">Your Arc trail.</h2><p className="mt-4 max-w-[520px] text-sm leading-6 text-[#14213d]/60">Recent USDC transfers for the connected wallet, read from Arcscan’s public API. Nothing is stored by this app.</p></div>
            {connected && <button onClick={() => void loadHistory(address)} className="inline-flex items-center gap-2 self-start rounded-full border border-[#14213d]/15 bg-[#f4f1ea]/65 px-4 py-2.5 text-xs font-bold transition hover:border-[#2457d6] hover:text-[#2457d6] sm:self-auto"><Loader2 className={`h-3.5 w-3.5 ${historyLoading ? "animate-spin" : ""}`} /> Refresh history</button>}
          </div>
          <div className="mt-10 overflow-hidden rounded-[0.45rem] border-2 border-[#14213d]/12 bg-[#f4f1ea]/70">
            {!connected ? <div className="flex flex-col items-center justify-center px-6 py-16 text-center"><div className="rounded-2xl bg-[#dbe5ff] p-3 text-[#2457d6]"><Wallet className="h-5 w-5" /></div><h3 className="mt-5 font-display text-2xl tracking-[-0.04em]">Connect to see your trail.</h3><p className="mt-2 max-w-[360px] text-sm leading-6 text-[#14213d]/55">Your address is the only input needed to read public Arcscan history.</p><button onClick={connectWallet} className="mt-6 rounded-full bg-[#14213d] px-5 py-3 text-xs font-bold text-white transition hover:bg-[#2457d6]">Connect wallet</button></div> : historyLoading && !history.length ? <div className="flex items-center justify-center gap-3 px-6 py-16 text-sm text-[#14213d]/55"><Loader2 className="h-4 w-4 animate-spin text-[#2457d6]" /> Reading Arcscan history…</div> : historyError ? <div className="flex items-start gap-3 px-6 py-10 text-sm leading-6 text-[#8b3b18]"><CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />{historyError}<button onClick={() => void loadHistory(address)} className="ml-auto shrink-0 font-bold underline">Retry</button></div> : history.length === 0 ? <div className="px-6 py-16 text-center"><div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#14213d]/45">No indexed transfers yet</div><p className="mt-3 text-sm text-[#14213d]/55">Send a testnet receipt above, then refresh this panel after confirmation.</p></div> : <div className="divide-y divide-[#14213d]/10">{history.map((item) => { const isIncoming = item.to?.toLowerCase() === address.toLowerCase(); const isSuccess = item.isError !== "1" && item.txreceipt_status !== "0"; return <div key={`${item.hash}-${item.from}-${item.to}`} className="grid gap-4 px-5 py-5 sm:grid-cols-[1.1fr_0.8fr_1.2fr_auto] sm:items-center sm:px-7"><div className="flex items-center gap-3"><div className={`rounded-xl p-2.5 ${isSuccess ? "bg-[#dbe5ff] text-[#2457d6]" : "bg-[#fde5d9] text-[#b84920]"}`}>{isSuccess ? <Check className="h-4 w-4" /> : <CircleAlert className="h-4 w-4" />}</div><div><div className="font-mono text-sm font-semibold">{formatHistoryAmount(item)}</div><div className="mt-1 text-xs text-[#14213d]/50">{isIncoming ? "Received" : "Sent"} · {isSuccess ? "Success" : "Failed"}</div></div></div><div><div className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#14213d]/40">Counterparty</div><div className="mt-1 font-mono text-xs text-[#14213d]/70">{shortAddress(isIncoming ? item.from : item.to)}</div></div><div><div className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#14213d]/40">Recorded</div><div className="mt-1 text-xs text-[#14213d]/60">{formatHistoryTime(item.timeStamp)}</div></div><a href={`${ARC_EXPLORER}/tx/${item.hash}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2457d6] transition hover:text-[#14213d]">Arcscan <ArrowUpRight className="h-3.5 w-3.5" /></a></div> })}</div>}
          </div>
        </div>
      </section>
      <footer className="border-t border-[#14213d]/10"><div className="mx-auto flex max-w-[1440px] flex-col gap-4 px-5 py-7 text-xs text-[#14213d]/45 sm:flex-row sm:items-center sm:justify-between lg:px-12"><div className="flex items-center gap-2"><AppLogo small /><span>Built for learning on Arc Testnet.</span></div><div className="flex gap-5"><a className="transition hover:text-[#2457d6]" href="https://docs.arc.io/build" target="_blank" rel="noreferrer">Docs <ChevronRight className="inline h-3 w-3" /></a><a className="transition hover:text-[#2457d6]" href={ARC_EXPLORER} target="_blank" rel="noreferrer">Arcscan <ChevronRight className="inline h-3 w-3" /></a><a className="transition hover:text-[#2457d6]" href="https://github.com/circlefin" target="_blank" rel="noreferrer">Circle GitHub <ChevronRight className="inline h-3 w-3" /></a></div></div></footer>
    </main>
  );
}
