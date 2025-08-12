import { useEffect, useState } from "react";
import { wallet } from "../lib/wallet";
import { FaUserAstronaut } from "react-icons/fa6";
import toast from "react-hot-toast";
import { useDispatch, useSelector } from "react-redux";

const CHAINS = {
  ETHEREUM: {
    id: 1,
    name: "Ethereum",
  },
  POLYGON: {
    id: 137,
    name: "Polygon",
  },
};

export default function WalletPanel() {
  const [chainName, setChainName] = useState("Ethereum");
  const [openMenu, setOpenMenu] = useState(false);
  const [txState, setTxState] = useState(null);
  const [txHash, setTxHash] = useState(null);
  const [txError, setTxError] = useState(null);
  const dispatch = useDispatch();

  const { available, address, chainId, status, resetTx } = useSelector((s) => s.wallet);

  console.log("WalletPanel", { available, address, chainId, status });

  useEffect(() => {
    wallet.init().then(() => {
      dispatch({
        type: "SET_WALLET",
        payload: {
          available: wallet.isAvailable(),
          address: wallet.getAddress(),
          chainId: wallet.getChainId(),
        },
      });
      const off1 = wallet.on("accountsChanged", (address) => {
        dispatch({ type: "SET_WALLET", payload: { address } });
      });
      const off2 = wallet.on("chainChanged", (chainId) => {
        dispatch({ type: "SET_WALLET", payload: { chainId } });
      });
      const off3 = wallet.on("disconnect", () => {
        dispatch({
          type: "SET_WALLET",
          payload: { address: null, chainId: null },
        });
      });
      return () => {
        off1();
        off2();
        off3();
      };
    }, []);

    
  }, []);

  const getExplorerLink = (hash) => {
    if (!hash) return "#";
    if (chainId === 1) return `https://etherscan.io/tx/${hash}`;
    if (chainId === 137) return `https://polygonscan.com/tx/${hash}`;
    return `https://etherscan.io/tx/${hash}`;
  };

  async function onConnect() {
    try {
      await wallet.connect();
      toast.success("Connected");
    } catch (e) {
      toast.error(e.message ?? "Failed to connect");
    }
  }

  async function onDisconnect() {
    await wallet.disconnect();
    toast.success("Disconnected");
  }

  async function goEthereum() {
    try {
      if (chainId === CHAINS.ETHEREUM.id) {
        toast.success("Already on Ethereum");
        return;
      }
      await wallet.switchChain(CHAINS.ETHEREUM.id);
      setChainName("Ethereum");
      toast.success(`Switched to Ethereum`);
    } catch (e) {
      toast.error(e.message ?? "Cannot switch chain");
    }
  }

  async function goPolygon() {
    try {
      if (chainId === CHAINS.POLYGON.id) {
        toast.success("Already on Polygon");
        return;
      }
      await wallet.switchChain(CHAINS.POLYGON.id);
      setChainName("Polygon");
      toast.success(`Switched to Polygon`);
    } catch (e) {
      toast.error(e.message ?? "Cannot switch chain");
    }
  }

  // Transaction demo: sends 0 ETH to your own address (just to show the flow)
  async function demoTx() {
    if (!address) return;
    setTxError(null);
    setTxHash(null);
    setTxState("prompt"); // user will see the wallet popup

    try {
      // Important: until the user confirms, we don't have the hash.
      // When the wallet accepts, eth_sendTransaction responds with the hash.
      const hash = await wallet.sendTransaction({
        to: address,
        valueWei: "0x0",
      });
      setTxHash(hash);
      setTxState("pending");

      // Wait for the receipt
      const receipt = await wallet.waitForReceipt(hash);
      if (receipt?.status === "0x1" || receipt?.status === 1) {
        setTxState("success");
        toast.success(`Transaction successful! Hash: ${hash}`);
      } else {
        setTxState("error");

        setTxError("Transaction reverted");
        toast.error(`Transaction reverted`);
      }
    } catch (e) {
      setTxState("error");
      setTxError(e?.message ?? "User rejected or failed");
      toast.error(e?.message ?? "User rejected or failed");
    }
  }

  function OpenMenu(e) {
    e.preventDefault();
    e.stopPropagation();

    setOpenMenu(!openMenu);
  }

  return (
    <div style={{ display: "grid", gap: 12 }}>
      {!available && <div>Install MetaMask to continue.</div>}

      {!address ? (
        <button
          disabled={!available}
          onClick={onConnect}
          className="btn btn-outline-dark m-2"
        >
          Connect Wallet
        </button>
      ) : (
        <div className="actions-container" data-open-container>
          <button className="btn" onClick={(e) => OpenMenu(e)}>
            <span style={{ opacity: 0.8 }}>
              {address.slice(0, 6)}…{address.slice(-4)}
            </span>
            <FaUserAstronaut />
          </button>
          <div className="actions-container-btns" data-open={openMenu}>
            <span>Red: {chainName}</span>
            <button className="btn btn-outline-dark" onClick={onDisconnect}>
              Disconnect
            </button>
            <button className="btn btn-outline-dark " onClick={goEthereum}>
              Ethereum
            </button>
            <button className="btn btn-outline-dark " onClick={goPolygon}>
              Polygon
            </button>
            <div style={{ marginTop: 8 }}>
              <button
                onClick={demoTx}
                disabled={
                  !address || txState === "prompt" || txState === "pending"
                }
                className="btn btn-outline-dark "
              >
                {!address ? (
                  "Connect wallet"
                ) : txState === "prompt" ? (
                  <>
                    <div className="spinner" aria-live="polite" />
                  </>
                ) : txState === "pending" ? (
                  <>
                    <div className="spinner" aria-live="polite" />
                  </>
                ) : txState === "success" ? (
                  "Minted! (demo)"
                ) : (
                  "Demo Tx"
                )}
              </button>

              {txState === "success" && txHash && (
                <div>
                  <a
                    className="link"
                    target="_blank"
                    rel="noreferrer"
                    href={getExplorerLink(txHash)}
                  >
                    View on Explorer
                  </a>
                  <button
                    style={{ marginLeft: 8 }}
                    onClick={() => dispatch(resetTx())}
                  >
                    Reset
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
