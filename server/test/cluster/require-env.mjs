const required = [
  'TEST_MONGODB_URI',
  'TEST_REDIS_URL',
  'TEST_CLUSTER_ISOLATED',
];
const missing = required.filter((name) => !process.env[name]);
if (missing.length > 0 || process.env.TEST_CLUSTER_ISOLATED !== '1') {
  process.stderr.write(
    `Cluster test needs a dedicated MongoDB replica set and Redis. Set ${required.join(', ')} (TEST_CLUSTER_ISOLATED=1).\n`,
  );
  process.exitCode = 1;
}
