import { createSlice, createAsyncThunk } from '@reduxjs/toolkit'
import { wallet } from '../../lib/wallet'

const initialState = {
  available: false,
  address: null,
  chainId: null,
  status: 'disconnected', // 'connecting' | 'connected'
  txState: 'idle',        // 'idle' | 'prompt' | 'pending' | 'success' | 'error'
  txHash: null,
  txError: null,
}

export const initWallet = createAsyncThunk('wallet/init', async (_, { dispatch }) => {
  await wallet.init()
  dispatch(setAvailable(wallet.isAvailable()))
  dispatch(setAddress(wallet.getAddress()))
  dispatch(setChainId(wallet.getChainId()))
  wallet.on('accountsChanged', addr => dispatch(setAddress(addr)))
  wallet.on('chainChanged', cid => dispatch(setChainId(cid)))
  wallet.on('disconnect', () => {
    dispatch(setAddress(null))
    dispatch(setChainId(null))
    dispatch(setStatus('disconnected'))
  })
})

export const connectWallet = createAsyncThunk('wallet/connect', async () => {
  const addr = await wallet.connect()
  return addr
})

export const disconnectWallet = createAsyncThunk('wallet/disconnect', async () => {
  await wallet.disconnect()
})

export const switchChain = createAsyncThunk('wallet/switchChain', async (targetChainId) => {
  await wallet.switchChain(targetChainId)
})

export const sendDemoTx = createAsyncThunk('wallet/sendDemoTx', async (_, { getState, dispatch }) => {
  const state = getState().wallet
  const addr = state.address
  if (!addr) throw new Error('Connect wallet first')

  dispatch(setTx({ state: 'prompt' }))
  const hash = await wallet.sendTransaction({ to: addr, valueWei: '0x0' })
  dispatch(setTx({ state: 'pending', hash }))
  const receipt = await wallet.waitForReceipt(hash)
  const ok = receipt?.status === '0x1' || receipt?.status === 1
  if (ok) dispatch(setTx({ state: 'success', hash }))
  else dispatch(setTx({ state: 'error', hash, error: 'Transaction reverted' }))
})

const walletSlice = createSlice({
  name: 'wallet',
  initialState,
  reducers: {
    setAvailable: (s, a) => { s.available = a.payload },
    setAddress: (s, a) => { s.address = a.payload; s.status = a.payload ? 'connected' : 'disconnected' },
    setChainId: (s, a) => { s.chainId = a.payload },
    setStatus: (s, a) => { s.status = a.payload },
    setTx: (s, a) => {
      s.txState = a.payload.state
      if ('hash' in a.payload) s.txHash = a.payload.hash
      if ('error' in a.payload) s.txError = a.payload.error
    },
    resetTx: (s) => { s.txState = 'idle'; s.txHash = null; s.txError = null },
  },
  extraReducers: (b) => {
    b.addCase(connectWallet.pending, (s) => { s.status = 'connecting' })
    b.addCase(connectWallet.fulfilled, (s, a) => { s.address = a.payload; s.status = 'connected' })
    b.addCase(connectWallet.rejected, (s) => { s.status = 'disconnected' })
    b.addCase(disconnectWallet.fulfilled, (s) => { s.address = null; s.status = 'disconnected' })
  },
})

export const { setAvailable, setAddress, setChainId, setStatus, setTx, resetTx } = walletSlice.actions
export default walletSlice