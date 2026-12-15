// server/db.js — MongoDB connection pooling with in-memory fallback for environments
// where MongoDB is unconfigured or unreachable.
import { MongoClient, ObjectId } from 'mongodb';

function getUri() {
  return process.env.MONGODB_URI || '';
}

const options = {
  connectTimeoutMS: 3000,
  serverSelectionTimeoutMS: 3000,
  maxPoolSize: 10,
};

let clientPromise = null;
let clientPromiseUri = null;
let loggedMockFallback = false;

// In-memory MongoDB-compatible mock store (used when MONGODB_URI is unset or unreachable).
const mockDatabases = new Map();

function cloneValue(val) {
  if (val === null || val === undefined || typeof val !== 'object') return val;
  if (val instanceof Date) return new Date(val.getTime());
  if (val instanceof ObjectId) return new ObjectId(val.toString());
  if (Array.isArray(val)) return val.map(cloneValue);
  const out = {};
  for (const [k, v] of Object.entries(val)) out[k] = cloneValue(v);
  return out;
}

function getByPath(obj, path) {
  const parts = String(path).split('.');
  let cur = obj;
  for (const p of parts) {
    if (cur === null || cur === undefined || typeof cur !== 'object') return undefined;
    cur = cur[p];
  }
  return cur;
}

function setByPath(obj, path, value) {
  const parts = String(path).split('.');
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const p = parts[i];
    if (!cur[p] || typeof cur[p] !== 'object') cur[p] = {};
    cur = cur[p];
  }
  cur[parts[parts.length - 1]] = value;
}

function valuesEqual(a, b) {
  if (a instanceof ObjectId && b instanceof ObjectId) return a.toString() === b.toString();
  if (a instanceof ObjectId) return a.toString() === String(b);
  if (b instanceof ObjectId) return String(a) === b.toString();
  return a === b;
}

function matchesFilter(doc, filter = {}) {
  for (const [key, expected] of Object.entries(filter)) {
    const actual = getByPath(doc, key);
    if (expected && typeof expected === 'object' && !Array.isArray(expected) && !(expected instanceof ObjectId)) {
      if ('$elemMatch' in expected) {
        if (!Array.isArray(actual)) return false;
        const sub = expected.$elemMatch;
        if (!actual.some((item) => item && typeof item === 'object' && matchesFilter(item, sub))) {
          return false;
        }
        continue;
      }
    }
    if (!valuesEqual(actual, expected)) return false;
  }
  return true;
}

function applyProjection(doc, projection) {
  if (!projection || typeof projection !== 'object') return cloneValue(doc);
  const entries = Object.entries(projection);
  const includes = entries.filter(([k, v]) => k !== '_id' && v);
  if (includes.length === 0) {
    const copy = cloneValue(doc);
    if (projection._id === 0) delete copy._id;
    return copy;
  }
  const out = {};
  if (projection._id !== 0 && doc._id !== undefined) out._id = cloneValue(doc._id);
  for (const [path, include] of includes) {
    if (!include) continue;
    const val = getByPath(doc, path);
    if (val !== undefined) setByPath(out, path, cloneValue(val));
  }
  return out;
}

function createMockCollection(name, store) {
  const getDocs = () => {
    if (!store.has(name)) store.set(name, []);
    return store.get(name);
  };

  return {
    async createIndex() {
      return `${name}_idx`;
    },
    async findOne(filter = {}, opts = {}) {
      const found = getDocs().find((d) => matchesFilter(d, filter));
      return found ? applyProjection(found, opts.projection) : null;
    },
    find(filter = {}, opts = {}) {
      let rows = getDocs()
        .filter((d) => matchesFilter(d, filter))
        .map((d) => applyProjection(d, opts.projection));
      let limitCount = null;
      const cursor = {
        sort(spec = {}) {
          const keys = Object.entries(spec);
          if (keys.length > 0) {
            rows = [...rows].sort((a, b) => {
              for (const [k, dir] of keys) {
                const av = k === '_id' ? getDocs().indexOf(a) : getByPath(a, k);
                const bv = k === '_id' ? getDocs().indexOf(b) : getByPath(b, k);
                if (av === bv) continue;
                return (av > bv ? 1 : -1) * (dir < 0 ? -1 : 1);
              }
              return 0;
            });
          }
          return cursor;
        },
        limit(n) {
          limitCount = Number(n);
          return cursor;
        },
        async toArray() {
          return limitCount !== null && Number.isFinite(limitCount) ? rows.slice(0, limitCount) : rows;
        },
      };
      return cursor;
    },
    async insertOne(doc) {
      const docs = getDocs();
      if (name === 'users' && doc.email && docs.some((d) => d.email === doc.email)) {
        const err = new Error('E11000 duplicate key error');
        err.code = 11000;
        throw err;
      }
      const copy = cloneValue(doc);
      if (copy._id === undefined) copy._id = new ObjectId();
      docs.push(copy);
      return { acknowledged: true, insertedId: copy._id };
    },
    async updateOne(filter = {}, update = {}, opts = {}) {
      const docs = getDocs();
      let target = docs.find((d) => matchesFilter(d, filter));
      if (!target) {
        if (!opts.upsert) return { matchedCount: 0, modifiedCount: 0 };
        target = cloneValue(filter);
        if (target._id === undefined) target._id = new ObjectId();
        docs.push(target);
      }
      if (update.$set && typeof update.$set === 'object') {
        for (const [k, v] of Object.entries(update.$set)) {
          setByPath(target, k, cloneValue(v));
        }
      }
      if (update.$inc && typeof update.$inc === 'object') {
        for (const [k, v] of Object.entries(update.$inc)) {
          const cur = Number(getByPath(target, k)) || 0;
          setByPath(target, k, cur + Number(v));
        }
      }
      return { acknowledged: true, matchedCount: 1, modifiedCount: 1 };
    },
    async deleteOne(filter = {}) {
      const docs = getDocs();
      const idx = docs.findIndex((d) => matchesFilter(d, filter));
      if (idx === -1) return { deletedCount: 0 };
      docs.splice(idx, 1);
      return { deletedCount: 1 };
    },
  };
}

function getMockDb(dbName) {
  if (!mockDatabases.has(dbName)) mockDatabases.set(dbName, new Map());
  const store = mockDatabases.get(dbName);
  return {
    collection(name) {
      return createMockCollection(name, store);
    },
  };
}

function getClientPromise() {
  const uri = getUri();
  if (!uri) return null;
  if (clientPromise && clientPromiseUri === uri) return clientPromise;

  clientPromise = null;
  if (process.env.NODE_ENV === 'development' || !process.env.VERCEL) {
    if (!global._mongoClientPromise || global._mongoClientPromiseUri !== uri) {
      const client = new MongoClient(uri, options);
      global._mongoClientPromise = client.connect();
      global._mongoClientPromiseUri = uri;
    }
    clientPromise = global._mongoClientPromise;
  } else {
    clientPromise = new MongoClient(uri, options).connect();
  }
  clientPromiseUri = uri;
  return clientPromise;
}

/**
 * Returns the connected MongoClient instance and 'streamly' database reference,
 * falling back to an in-memory mock database if MONGODB_URI is unset or unreachable.
 */
export async function connectToDatabase(dbName = 'streamly') {
  const uri = getUri();
  if (!uri) {
    if (!loggedMockFallback) {
      loggedMockFallback = true;
      console.warn('[Streamly][db] MONGODB_URI not set — using in-memory mock database');
    }
    return { client: null, db: getMockDb(dbName) };
  }
  try {
    const connectedClient = await getClientPromise();
    return { client: connectedClient, db: connectedClient.db(dbName) };
  } catch (err) {
    clientPromise = null;
    if (global._mongoClientPromise) {
      global._mongoClientPromise = null;
      global._mongoClientPromiseUri = null;
    }
    if (!loggedMockFallback) {
      loggedMockFallback = true;
      console.warn('[Streamly][db] MongoDB connection failed — using in-memory mock database:', err?.message || err);
    }
    return { client: null, db: getMockDb(dbName) };
  }
}

export default getClientPromise;
