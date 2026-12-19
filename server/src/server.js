require('dotenv').config();
const mongoose = require('mongoose');
const app = require('./app');
const connectDb = require('./config/db');
const { startEscalationScheduler } = require('./services/escalation');

const PORT = process.env.PORT || 5000;

async function main() {
  await connectDb(process.env.MONGO_URI);
  startEscalationScheduler(Number(process.env.ESCALATION_INTERVAL_MS) || 30000);

  const server = app.listen(PORT, () => console.log(`API listening on http://localhost:${PORT}`));

  const shutdown = async () => {
    server.close();
    await mongoose.disconnect();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('Failed to start:', err.message);
  process.exit(1);
});
