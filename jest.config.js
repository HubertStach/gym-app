const expoPreset = require('jest-expo/jest-preset');

// Extend (not replace) jest-expo's list of node_modules that need transpiling.
const [nodeModules, ...restIgnore] = expoPreset.transformIgnorePatterns;
const ESM_PACKAGES = ['@shopify/flash-list'];

module.exports = {
  preset: 'jest-expo',
  transformIgnorePatterns: [
    nodeModules.replace('))', `|${ESM_PACKAGES.join('|')}))`),
    ...restIgnore,
  ],
  moduleNameMapper: {
    '^@/assets/(.*)$': '<rootDir>/assets/$1',
    '^@modules/(.*)$': '<rootDir>/modules/$1',
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  testTimeout: 15000, // coverage runs in parallel are slow; real hangs still fail
  globalSetup: '<rootDir>/src/test/globalSetup.js',
  setupFiles: ['<rootDir>/src/test/jestSetup.ts'],
};
