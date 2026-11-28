const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// Drizzle migrations (.sql) are bundled as source.
config.resolver.sourceExts.push('sql');

module.exports = config;
