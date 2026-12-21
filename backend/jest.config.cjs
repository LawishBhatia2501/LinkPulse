module.exports = {
  preset: 'ts-jest',
  roots: ['<rootDir>/tests'],
  testEnvironment: '<rootDir>/tests/environment.cjs',
  moduleNameMapper: { '^mongoose$': '<rootDir>/tests/mongoose.cjs' },
  testTimeout: 25000,
  setupFiles: ['<rootDir>/tests/config.ts'],
}
