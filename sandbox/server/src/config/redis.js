import Redis from "ioredis";
import { deletePod } from "../kubernetes/pod.js";
import { deleteService } from "../kubernetes/service.js";

const redis = new Redis(process.env.REDIS_URL);
const subscriber = new Redis(process.env.REDIS_URL);

export async function createSandboxKey(sandboxId) {
    await redis.set(`sandbox:${sandboxId}`, JSON.stringify({ 
        status: "active",
    }), "EX", 60 * 20); // Key expires in 20 minutes
}

subscriber.config("SET", "notify-keyspace-events", "Ex");

subscriber.subscribe("__keyevent@0__:expired")

subscriber.on("message", async (channel, key) => {
  if (!key.startsWith("sandbox:")) return;

  const sandboxId = key.split(":")[1];

  const results = await Promise.allSettled([
    deletePod(sandboxId),
    deleteService(sandboxId),
  ]);

  for (const result of results) {
    if (result.status === "rejected") {
      if (result.reason?.code === 404) {
        console.log("Resource already deleted.");
      } else {
        console.error("Cleanup failed:", result.reason);
      }
    }
  }
});

export default { subscriber };

