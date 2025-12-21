import { ConnectButton } from '@rainbow-me/rainbowkit';
import '@rainbow-me/rainbowkit/styles.css';
import React, { useEffect, useState } from "react";
import { getContractReadOnly, getContractWithSigner } from "./components/useContract";
import "./App.css";
import { useAccount } from 'wagmi';
import { useFhevm, useEncrypt, useDecrypt } from '../fhevm-sdk/src';

interface MusicRoyaltyData {
  id: string;
  name: string;
  encryptedValueHandle?: string;
  publicValue1: number;
  publicValue2: number;
  description: string;
  creator: string;
  timestamp: number;
  isVerified: boolean;
  decryptedValue: number;
  coverColor: string;
}

interface RoyaltyStats {
  totalTracks: number;
  totalRevenue: number;
  verifiedTracks: number;
  averageRoyalty: number;
}

const App: React.FC = () => {
  const { address, isConnected } = useAccount();
  const [loading, setLoading] = useState(true);
  const [tracks, setTracks] = useState<MusicRoyaltyData[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creatingTrack, setCreatingTrack] = useState(false);
  const [transactionStatus, setTransactionStatus] = useState<{ visible: boolean; status: "pending" | "success" | "error"; message: string; }>({ 
    visible: false, 
    status: "pending" as const, 
    message: "" 
  });
  const [newTrackData, setNewTrackData] = useState({ name: "", royalty: "", streams: "", description: "" });
  const [selectedTrack, setSelectedTrack] = useState<MusicRoyaltyData | null>(null);
  const [contractAddress, setContractAddress] = useState("");
  const [fhevmInitializing, setFhevmInitializing] = useState(false);
  const [showConnectPrompt, setShowConnectPrompt] = useState(false);
  const [royaltyStats, setRoyaltyStats] = useState<RoyaltyStats>({ totalTracks: 0, totalRevenue: 0, verifiedTracks: 0, averageRoyalty: 0 });
  const [chartData, setChartData] = useState<number[]>([0, 0, 0, 0, 0]);

  const { status, initialize, isInitialized } = useFhevm();
  const { encrypt, isEncrypting} = useEncrypt();
  const { verifyDecryption, isDecrypting: fheIsDecrypting } = useDecrypt();

  const coverColors = ["#8A2BE2", "#9370DB", "#9932CC", "#BA55D3", "#DA70D6", "#EE82EE", "#DDA0DD", "#E6E6FA"];

  useEffect(() => {
    const initFhevmAfterConnection = async () => {
      if (!isConnected) {
        return;
      }
      
      if (isInitialized) {
        return;
      }
      
      if (fhevmInitializing) {
        return;
      }
      
      try {
        setFhevmInitializing(true);
        await initialize();
      } catch (error) {
        console.error('Failed to initialize FHEVM:', error);
        setTransactionStatus({ 
          visible: true, 
          status: "error", 
          message: "FHEVM initialization failed." 
        });
        setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      } finally {
        setFhevmInitializing(false);
      }
    };

    initFhevmAfterConnection();
  }, [isConnected, isInitialized, initialize, fhevmInitializing]);

  useEffect(() => {
    const loadDataAndContract = async () => {
      try {
        await loadTracks();
        if (isConnected) {
          const contract = await getContractReadOnly();
          if (contract) setContractAddress(await contract.getAddress());
        }
      } catch (error) {
        console.error('Failed to load data:', error);
      } finally {
        setLoading(false);
      }
    };

    loadDataAndContract();
  }, [isConnected]);

  const loadTracks = async () => {
    setIsRefreshing(true);
    try {
      const contract = await getContractReadOnly();
      if (!contract) {
        console.warn('No contract available');
        setTracks([]);
        return;
      }
      
      const businessIds = await contract.getAllBusinessIds();
      const tracksList: MusicRoyaltyData[] = [];
      
      for (const businessId of businessIds) {
        try {
          const businessData = await contract.getBusinessData(businessId);
          tracksList.push({
            id: businessId,
            name: businessData.name,
            publicValue1: Number(businessData.publicValue1) || 0,
            publicValue2: Number(businessData.publicValue2) || 0,
            description: businessData.description,
            creator: businessData.creator,
            timestamp: Number(businessData.timestamp),
            isVerified: businessData.isVerified,
            decryptedValue: Number(businessData.decryptedValue) || 0,
            coverColor: coverColors[Math.floor(Math.random() * coverColors.length)]
          });
        } catch (e) {
          console.error('Error loading business data:', e);
        }
      }
      
      setTracks(tracksList);
      calculateStats(tracksList);
    } catch (e) {
      console.error('Failed to load data from blockchain:', e);
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Failed to load data from blockchain" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      setTracks([]);
    } finally { 
      setIsRefreshing(false); 
    }
  };

  const calculateStats = (tracksList: MusicRoyaltyData[]) => {
    const totalTracks = tracksList.length;
    const verifiedTracks = tracksList.filter(t => t.isVerified).length;
    let totalRevenue = 0;
    
    tracksList.forEach(track => {
      if (track.isVerified) {
        totalRevenue += track.decryptedValue;
      }
    });
    
    const averageRoyalty = totalTracks > 0 ? totalRevenue / totalTracks : 0;
    
    setRoyaltyStats({
      totalTracks,
      totalRevenue,
      verifiedTracks,
      averageRoyalty
    });
    
    const chartValues = [0, 0, 0, 0, 0];
    tracksList.forEach(track => {
      if (track.publicValue1 > 0) {
        const index = Math.min(4, Math.floor(track.publicValue1 / 2));
        chartValues[index]++;
      }
    });
    setChartData(chartValues);
  };

  const handleCreateClick = () => {
    if (!isConnected) {
      setShowConnectPrompt(true);
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Connect wallet to create" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    
    if (!isInitialized || fhevmInitializing) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Wait for FHEVM initialization" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    
    setShowCreateModal(true);
  };

  const createTrack = async () => {
    if (!isConnected || !address) { 
      setTransactionStatus({ visible: true, status: "error", message: "Connect wallet first" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return; 
    }
    
    if (!isInitialized) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "FHEVM not initialized." 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    
    setCreatingTrack(true);
    setTransactionStatus({ visible: true, status: "pending", message: "Creating with Zama FHE..." });
    
    try {
      const contract = await getContractWithSigner();
      if (!contract) throw new Error("Failed to get contract with signer");
      
      const royaltyValue = parseInt(newTrackData.royalty) || 0;
      const businessId = `track-${Date.now()}`;
      
      const encryptedResult = await encrypt(contractAddress, address, royaltyValue);
      
      const tx = await contract.createBusinessData(
        businessId,
        newTrackData.name,
        encryptedResult.encryptedData,
        encryptedResult.proof,
        parseInt(newTrackData.streams) || 0,
        0,
        newTrackData.description
      );
      
      setTransactionStatus({ visible: true, status: "pending", message: "Waiting for transaction..." });
      await tx.wait();
      
      setTransactionStatus({ visible: true, status: "success", message: "Track created!" });
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 2000);
      
      await loadTracks();
      setShowCreateModal(false);
      setNewTrackData({ name: "", royalty: "", streams: "", description: "" });
    } catch (e: any) {
      const errorMessage = e.message?.includes("user rejected transaction") 
        ? "Transaction rejected" 
        : "Submission failed: " + (e.message || "Unknown error");
      setTransactionStatus({ visible: true, status: "error", message: errorMessage });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
    } finally { 
      setCreatingTrack(false); 
    }
  };

  const handleDecryptClick = async (track: MusicRoyaltyData) => {
    if (!isConnected) {
      setShowConnectPrompt(true);
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Connect wallet to decrypt" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    
    if (!isInitialized) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "FHEVM not initialized." 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    
    return await decryptData(track);
  };

  const decryptData = async (track: MusicRoyaltyData): Promise<number | null> => {
    if (!isConnected || !address) { 
      setTransactionStatus({ visible: true, status: "error", message: "Connect wallet first" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null; 
    }
    
    try {
      const contractRead = await getContractReadOnly();
      if (!contractRead) return null;
      
      const businessData = await contractRead.getBusinessData(track.id);
      if (businessData.isVerified) {
        const storedValue = Number(businessData.decryptedValue) || 0;
        
        setTransactionStatus({ 
          visible: true, 
          status: "success", 
          message: "Data already verified" 
        });
        setTimeout(() => {
          setTransactionStatus({ visible: false, status: "pending", message: "" });
        }, 2000);
        
        return storedValue;
      }
      
      const contractWrite = await getContractWithSigner();
      if (!contractWrite) return null;
      
      const encryptedValueHandle = await contractRead.getEncryptedValue(track.id);
      
      const result = await verifyDecryption(
        [encryptedValueHandle],
        contractAddress,
        (abiEncodedClearValues: string, decryptionProof: string) => 
          contractWrite.verifyDecryption(track.id, abiEncodedClearValues, decryptionProof)
      );
      
      setTransactionStatus({ visible: true, status: "pending", message: "Verifying decryption..." });
      
      const clearValue = result.decryptionResult.clearValues[encryptedValueHandle];
      
      await loadTracks();
      
      setTransactionStatus({ visible: true, status: "success", message: "Data decrypted!" });
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 2000);
      
      return Number(clearValue);
      
    } catch (e: any) { 
      if (e.message?.includes("Data already verified")) {
        setTransactionStatus({ 
          visible: true, 
          status: "success", 
          message: "Data already verified" 
        });
        setTimeout(() => {
          setTransactionStatus({ visible: false, status: "pending", message: "" });
        }, 2000);
        
        await loadTracks();
        return null;
      }
      
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Decryption failed: " + (e.message || "Unknown error") 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null; 
    }
  };

  const renderStats = () => {
    return (
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon">🎵</div>
          <div className="stat-content">
            <div className="stat-value">{royaltyStats.totalTracks}</div>
            <div className="stat-label">Total Tracks</div>
          </div>
        </div>
        
        <div className="stat-card">
          <div className="stat-icon">💰</div>
          <div className="stat-content">
            <div className="stat-value">{royaltyStats.totalRevenue}</div>
            <div className="stat-label">Total Revenue</div>
          </div>
        </div>
        
        <div className="stat-card">
          <div className="stat-icon">✅</div>
          <div className="stat-content">
            <div className="stat-value">{royaltyStats.verifiedTracks}</div>
            <div className="stat-label">Verified</div>
          </div>
        </div>
        
        <div className="stat-card">
          <div className="stat-icon">📊</div>
          <div className="stat-content">
            <div className="stat-value">{royaltyStats.averageRoyalty.toFixed(1)}</div>
            <div className="stat-label">Avg Royalty</div>
          </div>
        </div>
      </div>
    );
  };

  const renderChart = () => {
    const maxValue = Math.max(...chartData, 1);
    
    return (
      <div className="chart-container">
        <h3>Stream Distribution</h3>
        <div className="chart-bars">
          {chartData.map((value, index) => (
            <div key={index} className="chart-bar">
              <div 
                className="bar-fill" 
                style={{ height: `${(value / maxValue) * 100}%` }}
              ></div>
              <div className="bar-label">{index * 2}-{(index + 1) * 2}K</div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderLeaderboard = () => {
    const sortedTracks = [...tracks]
      .filter(t => t.isVerified)
      .sort((a, b) => b.decryptedValue - a.decryptedValue)
      .slice(0, 5);
    
    return (
      <div className="leaderboard-container">
        <h3>Top Royalty Earners</h3>
        <div className="leaderboard-list">
          {sortedTracks.map((track, index) => (
            <div key={track.id} className="leaderboard-item">
              <div className="rank">{index + 1}</div>
              <div className="track-info">
                <div className="track-name">{track.name}</div>
                <div className="track-creator">{track.creator.substring(0, 6)}...{track.creator.substring(38)}</div>
              </div>
              <div className="track-royalty">{track.decryptedValue}</div>
            </div>
          ))}
          {sortedTracks.length === 0 && (
            <div className="empty-leaderboard">No verified tracks yet</div>
          )}
        </div>
      </div>
    );
  };

  const handleCallIsAvailable = async () => {
    try {
      const contract = await getContractReadOnly();
      if (!contract) return;
      
      const result = await contract.isAvailable();
      if (result) {
        setTransactionStatus({ 
          visible: true, 
          status: "success", 
          message: "Contract is available!" 
        });
        setTimeout(() => {
          setTransactionStatus({ visible: false, status: "pending", message: "" });
        }, 2000);
      }
    } catch (e) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Contract call failed" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
    }
  };

  if (loading) return (
    <div className="loading-screen">
      <div className="vinyl-spinner"></div>
      <p>Loading Music Royalty Splitter...</p>
    </div>
  );

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="logo">
          <h1>MusicSplitFHE</h1>
          <div className="logo-subtitle">Private On-chain Music Royalty Splitter</div>
        </div>
        
        <div className="header-actions">
          <button 
            onClick={handleCallIsAvailable} 
            className="available-btn"
          >
            Check Contract
          </button>
          <button 
            onClick={handleCreateClick} 
            className={`create-btn ${!isConnected || !isInitialized ? 'disabled' : ''}`}
            title={!isConnected ? "Connect wallet to create" : !isInitialized ? "FHEVM initializing..." : ""}
          >
            + New Track
          </button>
          <div className="wallet-connect-wrapper">
            <ConnectButton accountStatus="address" chainStatus="icon" showBalance={false}/>
          </div>
        </div>
      </header>
      
      {!isConnected && (
        <div className="connection-banner">
          <div className="banner-content">
            <span className="banner-icon">🎵</span>
            <div className="banner-text">
              <strong>Connect Wallet</strong> to initialize FHE SDK
            </div>
            <button 
              className="banner-close" 
              onClick={() => setShowConnectPrompt(false)}
            >
              ×
            </button>
          </div>
        </div>
      )}
      
      {showConnectPrompt && (
        <div className="modal-overlay">
          <div className="connect-prompt-modal">
            <div className="modal-header">
              <h2>Connect Wallet</h2>
              <button onClick={() => setShowConnectPrompt(false)} className="close-modal">&times;</button>
            </div>
            
            <div className="modal-body">
              <div className="connect-icon">🎵</div>
              <h3>Wallet Required</h3>
              <p>Connect wallet to:</p>
              
              <div className="connect-steps">
                <div className="step">
                  <div className="step-number">1</div>
                  <div className="step-content">
                    <h4>Initialize FHE</h4>
                    <p>Initialize FHEVM SDK</p>
                  </div>
                </div>
                
                <div className="step">
                  <div className="step-number">2</div>
                  <div className="step-content">
                    <h4>Create Tracks</h4>
                    <p>Create new music tracks with FHE</p>
                  </div>
                </div>
                
                <div className="step">
                  <div className="step-number">3</div>
                  <div className="step-content">
                    <h4>Decrypt Data</h4>
                    <p>Decrypt royalty data</p>
                  </div>
                </div>
              </div>
              
              <div className="wallet-connect-center">
                <ConnectButton accountStatus="address" chainStatus="icon" showBalance={false}/>
              </div>
            </div>
            
            <div className="modal-footer">
              <button onClick={() => setShowConnectPrompt(false)} className="cancel-btn">Cancel</button>
            </div>
          </div>
        </div>
      )}
      
      <div className="main-content-container">
        <div className="stats-section">
          {renderStats()}
        </div>
        
        <div className="chart-leaderboard-section">
          {renderChart()}
          {renderLeaderboard()}
        </div>
        
        <div className="tracks-section">
          <div className="section-header">
            <h2>Music Tracks</h2>
            <div className="header-actions">
              <button 
                onClick={loadTracks} 
                className="refresh-btn" 
                disabled={isRefreshing}
              >
                {isRefreshing ? "Refreshing..." : "Refresh"}
              </button>
            </div>
          </div>
          
          {!isConnected && (
            <div className="view-only-notice">
              <div className="notice-icon">🎧</div>
              <div className="notice-content">
                <h4>View Only Mode</h4>
                <p>Connect wallet to:</p>
                <ul>
                  <li>• Create new tracks with FHE</li>
                  <li>• Decrypt royalty data</li>
                  <li>• Verify on-chain data</li>
                </ul>
              </div>
            </div>
          )}
          
          <div className="tracks-grid">
            {tracks.length === 0 ? (
              <div className="no-tracks">
                <p>No music tracks found</p>
                <button 
                  className={`create-btn ${!isConnected || !isInitialized ? 'disabled' : ''}`}
                  onClick={handleCreateClick}
                  title={!isConnected ? "Connect wallet to create" : !isInitialized ? "FHEVM initializing..." : ""}
                >
                  {!isConnected ? "Connect Wallet" : "Create First Track"}
                </button>
              </div>
            ) : tracks.map((track) => (
              <div 
                className={`track-card ${selectedTrack?.id === track.id ? "selected" : ""} ${track.isVerified ? "verified" : ""}`} 
                key={track.id}
                onClick={() => setSelectedTrack(track)}
                style={{ '--cover-color': track.coverColor } as React.CSSProperties}
              >
                <div className="track-cover" style={{ backgroundColor: track.coverColor }}>
                  <div className="cover-groove"></div>
                  <div className="cover-center"></div>
                </div>
                <div className="track-info">
                  <div className="track-title">{track.name}</div>
                  <div className="track-meta">
                    <span>Streams: {track.publicValue1}</span>
                    <span>Created: {new Date(track.timestamp * 1000).toLocaleDateString()}</span>
                  </div>
                  <div className="track-status">
                    Status: {track.isVerified ? "✅ Verified" : "🔒 Encrypted"}
                    {track.isVerified && (
                      <span className="royalty-amount">Royalty: {track.decryptedValue}</span>
                    )}
                  </div>
                  <div className="track-creator">Creator: {track.creator.substring(0, 6)}...{track.creator.substring(38)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      
      {showCreateModal && (
        <ModalCreateTrack 
          onSubmit={createTrack} 
          onClose={() => setShowCreateModal(false)} 
          creating={creatingTrack} 
          trackData={newTrackData} 
          setTrackData={setNewTrackData}
          isEncrypting={isEncrypting}
        />
      )}
      
      {selectedTrack && (
        <TrackDetailModal 
          track={selectedTrack} 
          onClose={() => { 
            setSelectedTrack(null);
          }} 
          decryptData={() => handleDecryptClick(selectedTrack)}
          isDecrypting={fheIsDecrypting} 
          isConnected={isConnected}
          isFhevmInitialized={isInitialized && !fhevmInitializing}
        />
      )}
      
      {transactionStatus.visible && (
        <div className="transaction-modal">
          <div className="transaction-content">
            <div className={`transaction-icon ${transactionStatus.status}`}>
              {transactionStatus.status === "pending" && <div className="vinyl-spinner"></div>}
              {transactionStatus.status === "success" && <div className="success-icon">✓</div>}
              {transactionStatus.status === "error" && <div className="error-icon">✗</div>}
            </div>
            <div className="transaction-message">{transactionStatus.message}</div>
          </div>
        </div>
      )}
    </div>
  );
};

const ModalCreateTrack: React.FC<{
  onSubmit: () => void; 
  onClose: () => void; 
  creating: boolean;
  trackData: any;
  setTrackData: (data: any) => void;
  isEncrypting: boolean;
}> = ({ onSubmit, onClose, creating, trackData, setTrackData, isEncrypting }) => {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    if (name === 'royalty') {
      const intValue = value.replace(/[^\d]/g, '');
      setTrackData({ ...trackData, [name]: intValue });
    } else {
      setTrackData({ ...trackData, [name]: value });
    }
  };

  return (
    <div className="modal-overlay">
      <div className="create-track-modal">
        <div className="modal-header">
          <h2>New Music Track</h2>
          <button onClick={onClose} className="close-modal">&times;</button>
        </div>
        
        <div className="modal-body">
          <div className="fhe-notice">
            <strong>FHE 🔐 Encryption</strong>
            <p>Royalty will be encrypted with FHE (Integer only)</p>
          </div>
          
          <div className="form-group">
            <label>Track Name *</label>
            <input 
              type="text" 
              name="name" 
              value={trackData.name} 
              onChange={handleChange} 
              placeholder="Enter track name..." 
            />
          </div>
          
          <div className="form-group">
            <label>Royalty Value (Integer) *</label>
            <input 
              type="number" 
              name="royalty" 
              value={trackData.royalty} 
              onChange={handleChange} 
              placeholder="Enter royalty..." 
              step="1"
              min="0"
            />
            <div className="data-type-label">FHE Encrypted Integer</div>
          </div>
          
          <div className="form-group">
            <label>Stream Count *</label>
            <input 
              type="number" 
              min="0" 
              name="streams" 
              value={trackData.streams} 
              onChange={handleChange} 
              placeholder="Enter stream count..." 
            />
            <div className="data-type-label">Public Data</div>
          </div>
          
          <div className="form-group">
            <label>Description</label>
            <textarea 
              name="description" 
              value={trackData.description} 
              onChange={handleChange} 
              placeholder="Enter description..." 
              rows={3}
            />
          </div>
        </div>
        
        <div className="modal-footer">
          <button onClick={onClose} className="cancel-btn">Cancel</button>
          <button 
            onClick={onSubmit} 
            disabled={creating || isEncrypting || !trackData.name || !trackData.royalty || !trackData.streams} 
            className="submit-btn"
          >
            {creating || isEncrypting ? "Encrypting..." : "Create Track"}
          </button>
        </div>
      </div>
    </div>
  );
};

const TrackDetailModal: React.FC<{
  track: MusicRoyaltyData;
  onClose: () => void;
  decryptData: () => Promise<number | null>;
  isDecrypting: boolean;
  isConnected: boolean;
  isFhevmInitialized: boolean;
}> = ({ track, onClose, decryptData, isDecrypting, isConnected, isFhevmInitialized }) => {
  const [localDecrypted, setLocalDecrypted] = useState<number | null>(null);

  const handleDecrypt = async () => {
    if (!isConnected) {
      return;
    }
    
    if (!isFhevmInitialized) {
      return;
    }
    
    if (track.isVerified) {
      setLocalDecrypted(track.decryptedValue);
      return;
    }
    
    const decrypted = await decryptData();
    if (decrypted !== null) {
      setLocalDecrypted(decrypted);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="track-detail-modal">
        <div className="modal-header">
          <h2>Track Details</h2>
          <button onClick={onClose} className="close-modal">&times;</button>
        </div>
        
        <div className="modal-body">
          <div className="track-cover-large" style={{ backgroundColor: track.coverColor }}>
            <div className="cover-groove-large"></div>
            <div className="cover-center-large"></div>
          </div>
          
          <div className="track-info-detailed">
            <div className="info-row">
              <span>Track Name:</span>
              <strong>{track.name}</strong>
            </div>
            <div className="info-row">
              <span>Creator:</span>
              <strong>{track.creator.substring(0, 6)}...{track.creator.substring(38)}</strong>
            </div>
            <div className="info-row">
              <span>Date Created:</span>
              <strong>{new Date(track.timestamp * 1000).toLocaleDateString()}</strong>
            </div>
            <div className="info-row">
              <span>Stream Count:</span>
              <strong>{track.publicValue1}</strong>
            </div>
            <div className="info-row">
              <span>Description:</span>
              <strong>{track.description}</strong>
            </div>
          </div>
          
          <div className="data-section">
            <h3>Royalty Data</h3>
            
            <div className="data-row">
              <div className="data-label">Royalty Value:</div>
              <div className="data-value">
                {track.isVerified ? 
                  `${track.decryptedValue} (Verified)` : 
                  localDecrypted !== null ? 
                  `${localDecrypted} (Decrypted)` : 
                  "🔒 FHE Encrypted"
                }
              </div>
              {!isConnected ? (
                <button 
                  className="decrypt-btn disabled"
                  title="Connect wallet to decrypt"
                >
                  🔐 Connect to Decrypt
                </button>
              ) : !isFhevmInitialized ? (
                <button 
                  className="decrypt-btn disabled"
                  title="FHEVM initializing..."
                >
                  ⏳ Initializing...
                </button>
              ) : (
                <button 
                  className={`decrypt-btn ${(track.isVerified || localDecrypted !== null) ? 'decrypted' : ''}`}
                  onClick={handleDecrypt} 
                  disabled={isDecrypting}
                >
                  {isDecrypting ? (
                    "🔓 Verifying..."
                  ) : track.isVerified ? (
                    "✅ Verified"
                  ) : localDecrypted !== null ? (
                    "🔄 Re-verify"
                  ) : (
                    "🔓 Verify Decryption"
                  )}
                </button>
              )}
            </div>
            
            <div className="fhe-info">
              <div className="fhe-icon">🔐</div>
              <div>
                <strong>FHE 🔐 Encryption</strong>
                <p>Data is encrypted on-chain. Click to decrypt and verify.</p>
                {!isConnected && (
                  <p className="fhe-warning">⚠️ Wallet connection required</p>
                )}
              </div>
            </div>
          </div>
        </div>
        
        <div className="modal-footer">
          <button onClick={onClose} className="close-btn">Close</button>
          {!track.isVerified && isConnected && isFhevmInitialized && (
            <button 
              onClick={handleDecrypt} 
              disabled={isDecrypting}
              className="verify-btn"
            >
              {isDecrypting ? "Verifying..." : "Verify on-chain"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default App;