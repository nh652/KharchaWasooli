const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Bundler ko .wasm files read karna sikhaya ja raha hai
config.resolver.assetExts.push('wasm');

module.exports = config;