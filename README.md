# Private On-chain Music Royalty Splitter

MusicSplitFhe harnesses **Zama's Fully Homomorphic Encryption technology** to facilitate the anonymous computation and allocation of music royalties. This innovative tool empowers creators by ensuring that their revenue-sharing agreements remain confidential, while still enabling transparent and automated distributions.

## The Problem: Protecting Music Creators' Interests

In the current music industry, royalty distribution can often be fraught with transparency issues and potential exploitation. Music creators struggle with ensuring that their agreements are adhered to without exposing sensitive revenue-sharing details. The lack of privacy can lead to disputes and mistrust among collaborators, ultimately hindering their economic potential.

## The FHE Solution: Secure and Transparent Royalty Distribution

The challenge of maintaining confidentiality in music royalty distribution is adeptly addressed by leveraging **Zama's Fully Homomorphic Encryption (FHE)**. Using the advanced open-source libraries provided by Zama, such as **Concrete** and the **zama-fhe SDK**, MusicSplitFhe allows for the secure storage and calculation of royalty splits without ever exposing the underlying data. This means that artists and collaborators can compute their earnings with full privacy, ensuring a trustworthy environment for all parties involved.

## Core Features 🌟

- **Encrypted Royalty Percentage Storage**: Securely store and manage royalty percentages without revealing the specifics to the public.
- **FHE Income Settlement**: Automatically calculate and distribute royalties using encrypted data, ensuring accurate and fair payouts.
- **Privacy-Preserving Withdrawal Contracts**: Enable musicians to withdraw their earnings without exposing sensitive information.
- **Cross-Platform Royalty Aggregation**: Integrate with various platforms to seamlessly aggregate and distribute royalties.

## Technology Stack 🛠️

- **Zama's FHE SDK**: The core technology enabling confidential computation.
- **Solidity**: Smart contract language used for the deployment of the MusicSplitFhe contracts.
- **Node.js**: JavaScript runtime for server-side logic and handling requests.
- **Hardhat/Foundry**: Tools for compiling, testing, and deploying the smart contracts.

## Project Structure 📂

Here's a high-level overview of the directory structure for MusicSplitFhe:
/MusicSplitFhe
├── contracts
│   └── MusicSplitFhe.sol
├── scripts
│   └── deploy.js
├── test
│   └── MusicSplitFheTest.js
├── package.json
└── README.md

## Installation Guide 🛠️

1. Ensure you have **Node.js** installed on your machine.
2. Download the project files directly. Do not use `git clone`.
3. Open your terminal and navigate to the project directory.
4. Run the following command to install the necessary dependencies, including the Zama FHE libraries:bash
    npm install

## Build & Run Guide 🚀

After setting up the project, you can compile, test, and deploy it. Use the following commands:

1. **Compile the contracts**:bash
    npx hardhat compile

2. **Run the tests** to ensure everything is functioning as expected:bash
    npx hardhat test

3. **Deploy the contract** to your desired Ethereum network:bash
    npx hardhat run scripts/deploy.js --network <network_name>

## Example Usage 🎶

Here’s a sample code snippet demonstrating how to invoke a royalty calculation using the MusicSplitFhe contract:solidity
pragma solidity ^0.8.0;

import "./MusicSplitFhe.sol";

contract ExampleUsage {
    MusicSplitFhe musicSplitter;

    constructor(address _musicSplitterAddress) {
        musicSplitter = MusicSplitFhe(_musicSplitterAddress);
    }

    function calculateRoyalties(uint256 totalRevenue) public view returns (uint256[] memory) {
        // Assume an array of royalty percentages for simplicity
        uint256[] memory percentages = [60, 30, 10]; // Example splits
        return musicSplitter.calculateRoyaltySplits(totalRevenue, percentages);
    }
}

## Acknowledgements 🙏

This project is **Powered by Zama**. We would like to extend our gratitude to the Zama team for their pioneering work in **Fully Homomorphic Encryption** and their commitment to providing robust open-source tools that make confidential blockchain applications a reality. Your innovative solutions have enabled us to build this project with privacy and security at its core.

---

Through MusicSplitFhe, we aim to reshape the landscape of music royalties, putting power back into the hands of creators and ensuring that their talents are rightfully rewarded—all while maintaining privacy and security with the help of Zama's cutting-edge technology.