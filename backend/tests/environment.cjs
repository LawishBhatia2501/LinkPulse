/* eslint-disable @typescript-eslint/no-require-imports */
/* Keep MongoDB and BSON in Node's native realm. Jest's VM wraps built-in constructors,
   which can lose driver metadata during the MongoDB 8 handshake. */
const { TestEnvironment } = require('jest-environment-node')
const mongoose = require('mongoose')
module.exports = class MongoEnvironment extends TestEnvironment {
  async setup() {
    await super.setup()
    this.global.nativeMongoose = mongoose
    // BSON dates must use the same constructor as the analytics operators.
    this.global.Date = Date
  }
}
