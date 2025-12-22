pragma solidity ^0.8.24;

import { FHE, euint32, externalEuint32 } from "@fhevm/solidity/lib/FHE.sol";
import { ZamaEthereumConfig } from "@fhevm/solidity/config/ZamaConfig.sol";

contract MusicSplitFhe is ZamaEthereumConfig {
    
    struct RoyaltyData {
        string trackId;                 
        euint32 encryptedSplit;         
        uint256 publicValue1;           
        uint256 publicValue2;           
        string description;             
        address creator;                
        uint256 timestamp;              
        uint32 decryptedSplit;          
        bool isVerified;                
    }
    

    mapping(string => RoyaltyData) public royaltyData;
    
    string[] public trackIds;
    
    event RoyaltyDataCreated(string indexed trackId, address indexed creator);
    event DecryptionVerified(string indexed trackId, uint32 decryptedSplit);
    
    constructor() ZamaEthereumConfig() {
    }
    
    function createRoyaltyData(
        string calldata trackId,
        string calldata name,
        externalEuint32 encryptedSplit,
        bytes calldata inputProof,
        uint256 publicValue1,
        uint256 publicValue2,
        string calldata description
    ) external {
        require(bytes(royaltyData[trackId].trackId).length == 0, "Royalty data already exists");
        
        require(FHE.isInitialized(FHE.fromExternal(encryptedSplit, inputProof)), "Invalid encrypted input");
        
        royaltyData[trackId] = RoyaltyData({
            trackId: trackId,
            encryptedSplit: FHE.fromExternal(encryptedSplit, inputProof),
            publicValue1: publicValue1,
            publicValue2: publicValue2,
            description: description,
            creator: msg.sender,
            timestamp: block.timestamp,
            decryptedSplit: 0,
            isVerified: false
        });
        
        FHE.allowThis(royaltyData[trackId].encryptedSplit);
        
        FHE.makePubliclyDecryptable(royaltyData[trackId].encryptedSplit);
        
        trackIds.push(trackId);
        
        emit RoyaltyDataCreated(trackId, msg.sender);
    }
    
    function verifyDecryption(
        string calldata trackId, 
        bytes memory abiEncodedClearValue,
        bytes memory decryptionProof
    ) external {
        require(bytes(royaltyData[trackId].trackId).length > 0, "Royalty data does not exist");
        require(!royaltyData[trackId].isVerified, "Data already verified");
        
        bytes32[] memory cts = new bytes32[](1);
        cts[0] = FHE.toBytes32(royaltyData[trackId].encryptedSplit);
        
        FHE.checkSignatures(cts, abiEncodedClearValue, decryptionProof);
        
        uint32 decodedValue = abi.decode(abiEncodedClearValue, (uint32));
        
        royaltyData[trackId].decryptedSplit = decodedValue;
        royaltyData[trackId].isVerified = true;
        
        emit DecryptionVerified(trackId, decodedValue);
    }
    
    function getEncryptedSplit(string calldata trackId) external view returns (euint32) {
        require(bytes(royaltyData[trackId].trackId).length > 0, "Royalty data does not exist");
        return royaltyData[trackId].encryptedSplit;
    }
    
    function getRoyaltyData(string calldata trackId) external view returns (
        string memory name,
        uint256 publicValue1,
        uint256 publicValue2,
        string memory description,
        address creator,
        uint256 timestamp,
        bool isVerified,
        uint32 decryptedSplit
    ) {
        require(bytes(royaltyData[trackId].trackId).length > 0, "Royalty data does not exist");
        RoyaltyData storage data = royaltyData[trackId];
        
        return (
            data.trackId,
            data.publicValue1,
            data.publicValue2,
            data.description,
            data.creator,
            data.timestamp,
            data.isVerified,
            data.decryptedSplit
        );
    }
    
    function getAllTrackIds() external view returns (string[] memory) {
        return trackIds;
    }
    
    function isAvailable() public pure returns (bool) {
        return true;
    }
}