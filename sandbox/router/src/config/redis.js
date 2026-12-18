import Redis from "ioredis";

const redis = new Redis(process.env.REDIS_URL);

redis.on("connect", () => {
    console.log("Connected to Redis successfully");
});

redis.on('error', (err) => {
    console.error('Redis connection error:', err);
});

export async function refreshTTL(sandboxId) {
    await redis.expire(`sandbox:${sandboxId}`, 60 * 20); // Reset the expiration timer for the sandbox key in Redis to keep the sandbox active as long as there is activity.
}