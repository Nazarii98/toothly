const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
// The 3D teeth model is bundled as a file, like an image.
config.resolver.assetExts.push("glb");

module.exports = config;
