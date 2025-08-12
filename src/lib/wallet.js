// Utilidad minimalista para manejar wallet sin librerías externas.
/**
 * @typedef {string|null} Address
 * @typedef {string} Hex
 * @typedef {number|null} ChainId
 */

/**
 * @typedef {Object} Listeners
 * @property {Array<(addr: Address) => void>} accountsChanged
 * @property {Array<(chainId: ChainId) => void>} chainChanged
 * @property {Array<() => void>} disconnect
 */

const ETH = typeof window !== 'undefined' ? window.ethereum : null

export class Wallet {
  address = null
  chainId = null
  listeners = {
    accountsChanged: [],
    chainChanged: [],
    disconnect: [],
  }

  isAvailable() {
    return !!ETH
  }

  getAddress() {
    return this.address
  }

  getChainId() {
    return this.chainId
  }

  async init() {
    if (!this.isAvailable()) return
    // Leer estado inicial (si el usuario ya estaba conectado)
    try {
      const [addr] = await ETH.request({ method: 'eth_accounts' })
      this.address = addr ?? null
    } catch {}
    try {
      const hex = await ETH.request({ method: 'eth_chainId' })
      this.chainId = hex ? parseInt(hex, 16) : null
    } catch {}
    // Suscribirse a cambios
    ETH.on?.('accountsChanged', (accs) => {
      this.address = accs?.[0] ?? null
      this.emit('accountsChanged', this.address)
      if (!this.address) this.emit('disconnect')
    })
    ETH.on?.('chainChanged', (hexId) => {
      this.chainId = hexId ? parseInt(hexId, 16) : null
      this.emit('chainChanged', this.chainId)
    })
    ETH.on?.('disconnect', () => {
      this.address = null
      this.emit('disconnect')
    })
  }

  async connect() {
    if (!this.isAvailable()) throw new Error('No wallet detected')
    const accs = await ETH.request({ method: 'eth_requestAccounts' })
    this.address = accs?.[0] ?? null
    this.emit('accountsChanged', this.address)
    const hex = await ETH.request({ method: 'eth_chainId' })
    this.chainId = hex ? parseInt(hex, 16) : null
    this.emit('chainChanged', this.chainId)
    return this.address
  }

  // Nota: MetaMask no tiene un método estándar para "desconectar" DApps,
  // así que limpiamos estado local (y opcionalmente pedimos que olvide permisos).
  async disconnect() {
    this.address = null
    this.emit('accountsChanged', this.address)
    this.emit('disconnect')
    // Opcional: pedir a MetaMask que olvide el sitio
  }

  on(event, cb) {
    this.listeners[event].push(cb)
    return () => this.off(event, cb)
  }

  off(event, cb) {
    this.listeners[event] = this.listeners[event].filter((f) => f !== cb)
  }

  emit(event, ...args) {
    this.listeners[event].forEach((fn) => fn(...args))
  }

  async switchChain(targetChainId) {
    if (!this.isAvailable()) throw new Error('No wallet detected')
    const hex = '0x' + targetChainId.toString(16)
    try {
      await ETH.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: hex }],
      })
    } catch (e) {
      // Si la red no está agregada en la wallet
      if (e?.code === 4902) {
        throw new Error('Chain not added in wallet')
      }
      throw e
    }
  }

  /**
   * Envía una transacción cruda (útil para test: enviar 0 ETH a ti mismo).
   * Si pasas `data`, puedes llamar a un contrato (ABI-encoded externamente).
   */
  async sendTransaction(opts) {
    if (!this.address) throw new Error('Connect wallet first')
    const tx = {
      from: this.address,
      to: opts.to,
      value: opts.valueWei ?? '0x0',
      data: opts.data,
    }
    const hash = await ETH.request({
      method: 'eth_sendTransaction',
      params: [tx],
    })
    return hash
  }

  /**
   * Polling sencillo del recibo hasta que confirme o falle.
   */
  async waitForReceipt(hash, { intervalMs = 1500, maxMs = 120000 } = {}) {
    const start = Date.now()
    while (true) {
      const receipt = await ETH.request({
        method: 'eth_getTransactionReceipt',
        params: [hash],
      })
      if (receipt) return receipt // status 0x1 success, 0x0 failed en EVM
      if (Date.now() - start > maxMs) throw new Error('Timeout waiting for receipt')
      await new Promise((r) => setTimeout(r, intervalMs))
    }
  }
}

export const wallet = new Wallet()
