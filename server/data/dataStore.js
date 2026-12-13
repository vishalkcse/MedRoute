const fs = require('fs');
const path = require('path');
const { HOSPITALS, AMBULANCES, createInitialUsers } = require('./seedData');

const STORE_FILE = path.join(__dirname, 'runtime-store.json');

let memoryStore = null;

async function initLocalStore() {
  if (fs.existsSync(STORE_FILE)) {
    try {
      const raw = fs.readFileSync(STORE_FILE, 'utf8');
      memoryStore = JSON.parse(raw);
      return memoryStore;
    } catch (err) {
      console.warn('Could not parse runtime-store.json, re-seeding:', err.message);
    }
  }

  const users = await createInitialUsers();
  memoryStore = {
    users,
    hospitals: HOSPITALS,
    ambulances: AMBULANCES,
    emergencies: []
  };
  persistStore();
  return memoryStore;
}

function persistStore() {
  if (!memoryStore) return;
  fs.writeFileSync(STORE_FILE, JSON.stringify(memoryStore, null, 2), 'utf8');
}

function getStore() {
  if (!memoryStore) {
    throw new Error('Local store has not been initialized yet');
  }
  return memoryStore;
}

module.exports = {
  initLocalStore,
  persistStore,
  getStore
};
