module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/*.test.js'],
  collectCoverageFrom: ['server/**/*.js'],
  coveragePathIgnorePatterns: ['/node_modules/'],
  verbose: true
};
