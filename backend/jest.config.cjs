module.exports = {
  preset: 'ts-jest',
  testEnvironment: '<rootDir>/tests/environment.cjs',
  moduleNameMapper: { '^mongoose$': '<rootDir>/tests/mongoose.cjs' },
  testTimeout: 25000,
  setupFiles: ['<rootDir>/tests/config.ts'],
}
