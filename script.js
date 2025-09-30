// --- THÔNG TIN CẤU HÌNH ---
const contractAddress = "0xb73290F7513207C0a0EbCDd0cb027454664F6d90";
const contractABI = [
  {
    "inputs": [
      { "internalType": "string", "name": "_content", "type": "string" }
    ],
    "name": "themButKy",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "layTatCaButKyHopLe",
    "outputs": [
      {
        "components": [
          { "internalType": "uint256", "name": "id", "type": "uint256" },
          { "internalType": "uint256", "name": "timestamp", "type": "uint256" },
          { "internalType": "string", "name": "content", "type": "string" },
          { "internalType": "bool", "name": "daXoa", "type": "bool" }
        ],
        "internalType": "struct LuuButNangCao.ButKy[]",
        "name": "",
        "type": "tuple[]"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  }
];

const zenchainTestnetConfig = {
  chainId: '0x20D8', // 8408
  chainName: 'ZenChain Testnet',
  nativeCurrency: { name: 'ZTC', symbol: 'ZTC', decimals: 18 },
  rpcUrls: ['https://zenchain-testnet.api.onfinality.io/public'],
  blockExplorerUrls: ['https://zentrace.io'],
};

// --- LẤY CÁC PHẦN TỬ DOM ---
const connectButton = document.getElementById('connectButton');
const signButton = document.getElementById('signButton');
const appDiv = document.getElementById('app');
const entriesContainer = document.getElementById('entriesContainer');
const walletStatusDiv = document.getElementById('walletStatus');
const statusTextSpan = document.getElementById('statusText');
const walletAddressSpan = document.getElementById('walletAddress');
const loadingSpiner = document.getElementById('loadingSpiner');

// --- BIẾN TOÀN CỤC ---
let provider;
let signer;
let contract;

// --- CÁC HÀM XỬ LÝ ---

// Kết nối ví
const connectWallet = async () => {
  if (typeof window.ethereum === 'undefined') {
    alert('Vui lòng cài đặt MetaMask để sử dụng dApp này!');
    return;
  }

  try {
    connectButton.innerText = "Đang kết nối...";
    connectButton.disabled = true;

    provider = new ethers.providers.Web3Provider(window.ethereum);

    await provider.send("eth_requestAccounts", []);
    await switchToZenChainTestnet();

    signer = provider.getSigner();
    const address = await signer.getAddress();

    contract = new ethers.Contract(contractAddress, contractABI, signer);

    updateUIConnected(address);
    loadEntries();

    listenForChanges();
  } catch (error) {
    console.error("Lỗi chi tiết khi kết nối ví:", error);
    alert("Kết nối ví thất bại. Vui lòng thử lại.");
    resetUI();
  }
};

// Chuyển mạng
async function switchToZenChainTestnet() {
  try {
    await window.ethereum.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: zenchainTestnetConfig.chainId }],
    });
  } catch (switchError) {
    if (switchError.code === 4902) {
      try {
        await window.ethereum.request({
          method: 'wallet_addEthereumChain',
          params: [zenchainTestnetConfig],
        });
      } catch (addError) {
        console.error("Không thể thêm mạng ZenChain Testnet:", addError);
        throw new Error("Không thể thêm mạng ZenChain.");
      }
    } else {
      throw new Error("Người dùng đã từ chối chuyển mạng.");
    }
  }
}

// Tải bút ký từ contract
async function loadEntries() {
  loadingSpiner.classList.remove('hidden');
  entriesContainer.innerHTML = '';

  try {
    const entries = await contract.layTatCaButKyHopLe();
    if (entries.length === 0) {
      entriesContainer.innerHTML = `<p class="placeholder">Chưa có bút ký nào. Hãy viết một cái gì đó!</p>`;
    } else {
      const sortedEntries = [...entries].reverse();
      sortedEntries.forEach(entry => {
        const entryCard = document.createElement('div');
        entryCard.className = 'entry-card';
        const date = new Date(entry.timestamp * 1000).toLocaleString('vi-VN');
        entryCard.innerHTML = `
          <div class="date">#${entry.id} - ${date}</div>
          <p class="content">${entry.content.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</p>
        `;
        entriesContainer.appendChild(entryCard);
      });
    }
  } catch (error) {
    console.error("Lỗi khi tải bút ký:", error);
    entriesContainer.innerHTML = `<p class="placeholder error">Không thể tải bút ký. Hãy chắc chắn bạn đã deploy contract đúng địa chỉ.</p>`;
  } finally {
    loadingSpiner.classList.add('hidden');
  }
}

// Lưu bút ký
async function saveEntry() {
  const content = document.getElementById('entryContent').value;
  if (content.trim() === '') {
    alert("Nội dung bút ký không được để trống!");
    return;
  }

  signButton.disabled = true;
  signButton.innerHTML = `<div class="spinner"></div> Đang lưu...`;

  try {
    const tx = await contract.themButKy(content);
    await tx.wait();
    alert("Lưu bút ký thành công!");
    document.getElementById('entryContent').value = '';
    loadEntries();
  } catch (error) {
    console.error("Lỗi khi lưu bút ký:", error);
    alert("Đã xảy ra lỗi khi lưu. Giao dịch có thể đã bị từ chối.");
  } finally {
    signButton.disabled = false;
    signButton.innerHTML = `<span class="icon">✒️</span> Ký và Lưu Bút Ký`;
  }
}

// UI
function updateUIConnected(address) {
  connectButton.classList.add('hidden');
  walletStatusDiv.classList.remove('hidden');
  statusTextSpan.innerText = '✅ Đã kết nối';
  walletAddressSpan.innerText = `${address.substring(0, 6)}...${address.substring(address.length - 4)}`;
  appDiv.classList.remove('hidden');
}

function resetUI() {
  connectButton.classList.remove('hidden');
  walletStatusDiv.classList.add('hidden');
  appDiv.classList.add('hidden');
  connectButton.innerText = "Kết nối Ví";
  connectButton.disabled = false;
}

function listenForChanges() {
  window.ethereum.on('accountsChanged', () => window.location.reload());
  window.ethereum.on('chainChanged', () => window.location.reload());
}

// Khởi chạy
connectButton.addEventListener('click', connectWallet);
signButton.addEventListener('click', saveEntry);
